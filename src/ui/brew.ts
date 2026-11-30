/** Accessible physical controls for the PR03 one-order practice bench. */
import {
  PRACTICE_BOTTLE_ID, PRACTICE_MAX_USES, PRACTICE_ORDER,
  bottleBrew, cancelReset, confirmReset, pourMeasure, pourWholePremix,
  preparedTicks, requestReset, selectIngredient, selectTool, selectUses,
  serveBrew, skipReaction,
} from "../app/brew-session.ts";
import type { BrewSession } from "../app/brew-session.ts";
import type { Result } from "../domain/exact.ts";

const BASE = import.meta.env.BASE_URL;
type Update = (value: BrewSession) => void;
type Action = (current: BrewSession) => Result<BrewSession>;

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", value?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}
function button(value: string, className = "", id?: string): HTMLButtonElement {
  const element = node("button", className, value);
  element.type = "button";
  if (id) element.dataset.brewId = id;
  return element;
}
function image(name: string, className = ""): HTMLImageElement {
  const element = node("img", className);
  element.src = BASE + "art/" + name + ".svg";
  element.alt = "";
  element.draggable = false;
  return element;
}
function paragraph(label: string, value: string, className = ""): HTMLElement {
  const element = node("p", className);
  element.append(node("strong", "", label), document.createTextNode(" " + value));
  return element;
}
function note(message: string, className = ""): HTMLElement {
  return node("p", className, message);
}

function glass(amount: number): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "brewing-glass");
  svg.setAttribute("viewBox", "0 0 125 182");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Measuring glass with marks every 1 mL from 0 to 10 mL. Prepared: " + amount + " mL.");
  const fill = amount * 13;
  const marks = Array.from({ length: 11 }, (_, n) => {
    const y = 158 - n * 13;
    const prominent = n % 2 === 0;
    const line = '<line x1="43" y1="' + y + '" x2="' + (prominent ? 66 : 58) +
      '" y2="' + y + '" stroke="#382d27" stroke-width="' + (prominent ? 2 : 1.1) + '"/>';
    return line + (prominent ?
      '<text x="28" y="' + (y + 4) + '" font-family="system-ui" font-size="12" text-anchor="end" fill="#281e1a">' +
      n + '</text>' : "");
  }).join("");
  svg.innerHTML =
    '<defs><linearGradient id="brewing-glass-shine" x1="0" x2="1">' +
    '<stop stop-color="#fff7d9" stop-opacity=".85"/><stop offset=".52" stop-color="#d1f2e5" stop-opacity=".24"/>' +
    '<stop offset="1" stop-color="#fff7d9" stop-opacity=".4"/></linearGradient></defs>' +
    '<path d="M41 20h54v140c0 9-7 15-15 15H55c-8 0-14-6-14-15Z" fill="url(#brewing-glass-shine)" stroke="#53422f" stroke-width="3"/>' +
    '<rect x="44" y="' + (158 - fill) + '" width="48" height="' + fill + '" rx="3" fill="#a05a9b" opacity=".76"/>' +
    '<path d="M41 20h54" fill="none" stroke="#e9b86d" stroke-width="5" stroke-linecap="round"/>' +
    marks +
    '<text x="68" y="14" font-size="11" text-anchor="middle" font-weight="bold" fill="#281e1a">mL</text>';
  return svg;
}

const INGREDIENTS = [
  { id: "elephant-breath", title: "Elephant's Breath", symbol: "☁", className: "violet" },
  { id: "echo-jelly", title: "Echo Jelly", symbol: "◈", className: "mint" },
] as const;

function outcomeText(session: BrewSession): string {
  const verdict = session.verdict;
  if (!verdict) return "";
  switch (verdict.reason) {
    case "success":
      return "The customer can hear the biscuits crumbling! Perfect potion and exact 10 mL order.";
    case "wrong-volume":
      return "Keen Hearing worked, but the order requested " + verdict.expectedTotalTicks +
        " mL. You bottled " + verdict.actualTotalTicks + " mL.";
    case "alternate-effect":
      return "Oops! The customer has twisty, dancing ears. This was a different known potion.";
    case "wrong-recipe":
      return "A familiar effect, but not the exact recipe on the order slip.";
    case "wrong-dimension":
      return "The cauldron and the request use incompatible units.";
    case "unknown-effect":
      return "Harmless emerald freckles! The mixture does not match a known potion.";
  }
}

export function buildBrewScene(getSession: () => BrewSession, update: Update): HTMLElement {
  const scene = node("section", "scene brew-scene");
  scene.setAttribute("aria-label", "Physical brewing workbench");
  const stage = node("div", "brew-stage");
  const feedback = node("p", "brew-feedback", "Choose a jar, prepare an exact measure, then pour into the cauldron.");
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");
  feedback.dataset.testid = "brew-feedback";
  const dialog = node("dialog", "recipe-dialog");
  dialog.setAttribute("aria-labelledby", "book-title");
  dialog.append(
    node("p", "book-kicker", "Pip’s handwritten pages"),
    node("h2", "", "The peculiar recipe book"),
    node("h3", "", "Keen Hearing"),
    paragraph("Ingredients", "Elephant's Breath : Echo Jelly"),
    paragraph("Ratio", "2 parts : 3 parts"),
    paragraph("Order", "10 mL total · one complete bottle"),
    note("The parts are shown, not the amounts. You decide what goes in the cauldron."),
  );
  dialog.querySelector("h2")!.id = "book-title";
  const closeBook = button("Close the book", "wood-button book-close", "close-book");
  dialog.append(closeBook);
  closeBook.addEventListener("click", () => dialog.close());
  let bookTrigger: HTMLButtonElement | null = null;
  dialog.addEventListener("close", () => bookTrigger?.focus({ preventScroll: true }));
  scene.append(stage, feedback, dialog);

  function run(action: Action, confirmation: string, focusId: string): void {
    const result = action(getSession());
    if (!result.ok) {
      feedback.textContent = result.error.message;
    } else {
      update(result.value);
      feedback.textContent = confirmation;
    }
    repaint(focusId);
  }
  function attach(element: HTMLButtonElement, action: Action, text: string, id: string): HTMLButtonElement {
    element.addEventListener("click", () => run(action, text, id));
    return element;
  }

  function repaint(focusId?: string): void {
    const session = getSession();
    const board = node("div", "brew-board");
    const left = node("div", "brew-zone brew-jars");
    left.append(node("h2", "zone-heading", "The ingredient shelf"));
    const jars = node("div", "jar-row");
    for (const ingredient of INGREDIENTS) {
      const stock = session.workbench.stock.find((item) => item.ingredientId === ingredient.id)?.availableTicks ?? 0;
      const jar = button("", "ingredient-jar " + ingredient.className, "jar-" + ingredient.id);
      jar.setAttribute("aria-pressed", String(session.selectedIngredientId === ingredient.id));
      jar.disabled = session.phase !== "measuring" || session.resetPending;
      jar.append(
        node("span", "jar-neck"),
        node("span", "jar-body", ingredient.symbol),
        node("span", "jar-name", ingredient.title),
        node("span", "jar-amount", stock + " mL left"),
      );
      attach(jar, (current) => selectIngredient(current, ingredient.id),
        ingredient.title + " selected. Choose a measuring tool.", "jar-" + ingredient.id);
      jars.append(jar);
    }
    left.append(jars, note("Choose a jar · all ingredients are measured in mL.", "zone-help"));

    const middle = node("div", "brew-zone brew-middle");
    const prep = node("div", "prep-bench");
    prep.append(node("h2", "zone-heading", "Measuring glass"));
    const measuring = node("div", "glass-and-tools");
    const graduated = node("div", "graduated");
    graduated.append(glass(preparedTicks(session)));
    const amount = node("p", "prepared-amount", preparedTicks(session) + " mL ready");
    amount.dataset.testid = "prepared-amount";
    graduated.append(amount);
    const tools = node("div", "measuring-tools");
    const jarName = INGREDIENTS.find((item) => item.id === session.selectedIngredientId)?.title ?? "Select a jar";
    tools.append(node("p", "current-jar", jarName));
    const choices = node("div", "tool-choices");
    for (const spec of session.workbench.tools) {
      const selected = session.selectedToolId === spec.id;
      const buttonText = spec.id === "dropper" ? "Dropper · 1 mL" : "Scoop · 2 mL";
      const select = button(buttonText, "wood-button tool-button", "tool-" + spec.id);
      select.setAttribute("aria-pressed", String(selected));
      select.disabled = !session.selectedIngredientId || session.phase !== "measuring" || session.resetPending;
      attach(select, (current) => selectTool(current, spec.id),
        buttonText + " prepared.", "tool-" + spec.id);
      choices.append(select);
    }
    tools.append(choices);
    const count = node("div", "tool-count");
    const minus = button("−", "wood-button count-button", "minus");
    minus.setAttribute("aria-label", "One fewer complete tool measure");
    minus.disabled = session.toolUses <= 1 || !session.selectedToolId || session.resetPending;
    attach(minus, (current) => selectUses(current, current.toolUses - 1),
      "One fewer measure selected.", "minus");
    const countText = node("output", "count-output", session.toolUses + " ×");
    countText.setAttribute("aria-label", session.toolUses + " complete measures");
    const plus = button("+", "wood-button count-button", "plus");
    plus.setAttribute("aria-label", "One more complete tool measure");
    plus.disabled = session.toolUses >= PRACTICE_MAX_USES || !session.selectedToolId || session.resetPending;
    attach(plus, (current) => selectUses(current, current.toolUses + 1),
      "One more measure selected.", "plus");
    count.append(minus, countText, plus);
    const pour = button("Pour " + preparedTicks(session) + " mL", "commit-button pour-button", "pour");
    pour.disabled = preparedTicks(session) === 0 || session.phase !== "measuring" || session.resetPending;
    attach(pour, (current) => pourMeasure(current),
      "Exact measure poured into the cauldron.", "jar-" + session.selectedIngredientId);
    tools.append(count, pour);
    measuring.append(graduated, tools);
    prep.append(measuring);
    const kettle = node("div", "kettle-bench");
    kettle.append(node("h2", "zone-heading", "The cauldron"));
    const kettleDrawing = node("div", "kettle-drawing");
    kettleDrawing.append(image("cauldron", "kettle-art"));
    const total = node("div", "kettle-total", session.workbench.mixture.totalTicks + " mL");
    total.dataset.testid = "cauldron-total";
    kettleDrawing.append(total);
    kettle.append(kettleDrawing);
    const actual = node("div", "actual-amounts");
    for (const ingredient of INGREDIENTS) {
      const ticks = session.workbench.mixture.components.find(
        (item) => item.ingredientId === ingredient.id)?.ticks ?? 0;
      const line = note(ingredient.title + ": " + ticks + " mL", "actual-line");
      line.dataset.testid = "actual-" + ingredient.id;
      actual.append(line);
    }
    kettle.append(actual);
    const seal = button("Seal in bottle", "commit-button seal-button", "seal");
    seal.disabled = session.phase !== "measuring" || session.resetPending ||
      session.workbench.mixture.totalTicks === 0;
    attach(seal, bottleBrew, "Bottled exactly " + session.workbench.mixture.totalTicks + " mL.",
      "serve");
    kettle.append(seal);
    middle.append(prep, kettle);

    const right = node("aside", "brew-zone brew-right");
    const orderSlip = node("div", "order-slip");
    orderSlip.append(
      node("p", "order-kicker", "ORDER No. 001 · PRACTICE"),
      node("h2", "order-title", "Keen Hearing"),
      note("Elephant's Breath : Echo Jelly", "order-ingredients"),
      note("2 : 3", "order-ratio"),
      note(PRACTICE_ORDER.requestedTotalTicks + " mL total", "order-volume"),
    );
    if (session.phase !== "resolved") right.append(orderSlip);
    if (session.phase === "resolved") right.classList.add("brew-right-resolved");
    const extras = node("div", "brew-extras");
    const book = button("Open recipe book", "wood-button book-button", "book");
    book.addEventListener("click", () => {
      bookTrigger = book;
      dialog.showModal();
    });
    extras.append(book);
    const sample = session.workbench.bottles.find((item) => item.id === PRACTICE_BOTTLE_ID);
    const sampleButton = button(
      sample?.available ? "Pour whole sample · 4 mL" : "Sample bottle empty",
      "wood-button sample-button", "premix",
    );
    sampleButton.disabled = !sample?.available || session.phase !== "measuring" || session.resetPending;
    sampleButton.setAttribute("aria-label", "Pour entire 4 millilitre premixed sample, 1 to 1 ratio");
    attach(sampleButton, (current) => pourWholePremix(current, PRACTICE_BOTTLE_ID),
      "All four millilitres transferred from the premixed sample.", "premix");
    extras.append(sampleButton);
    if (session.phase === "measuring") {
      right.append(extras);
      right.append(image("pip-lectern", "brew-pip-art"));
    }

    if (session.phase === "bottled") {
      const wrap = node("div", "brew-serving");
      wrap.append(node("p", "bottle-caption",
        "Bottle sealed · " + (session.bottled?.totalTicks ?? 0) + " mL. Ready for the customer?"));
      const serving = button("Serve this bottle", "commit-button serve-button", "serve");
      attach(serving, serveBrew, "The sealed bottle was served once.", "reset");
      wrap.append(serving);
      right.append(wrap);
    } else if (session.phase === "resolved") {
      const reaction = node("div", "brew-reaction");
      reaction.dataset.testid = "outcome";
      reaction.dataset.reason = session.verdict?.reason ?? "unknown-effect";
      reaction.classList.toggle("reaction-still", session.reactionSkipped);
      reaction.append(node("p", "reaction-heading", session.verdict?.orderAccepted ? "A splendid result!" : "A curious consequence!"));
      reaction.append(node("p", "reaction-order", "Practice order · Keen Hearing · 10 mL"));
      reaction.append(node("p", "reaction-description", outcomeText(session)));
      const skip = button(session.reactionSkipped ? "Reaction settled" : "Skip reaction",
        "wood-button skip-button", "skip");
      skip.disabled = session.reactionSkipped;
      attach(skip, skipReaction, "Reaction settled; the outcome is unchanged.", "skip");
      reaction.append(skip);
      right.append(reaction);
    } else {
      right.append(note("Select a jar, measure, then seal and serve.", "brew-prompt"));
    }

    const foot = node("div", "brew-actions");
    const reset = button(session.phase === "resolved" ? "Brew again" : "Empty / start again",
      "wood-button reset-button", "reset");
    attach(reset, requestReset, "Reset requested. Choose Confirm or Keep brewing.", "reset");
    foot.append(reset, node("p", "phase-caption", session.phase === "measuring" ?
      "Measuring · nothing has been served" : session.phase === "bottled" ?
      "Bottle sealed · waiting to be served" : "Resolved · served once"));
    if (session.resetPending) {
      const shade = node("div", "reset-cover");
      shade.setAttribute("role", "alertdialog");
      shade.setAttribute("aria-label", "Confirm starting a fresh practice brew");
      shade.setAttribute("aria-modal", "true");
      shade.append(node("p", "reset-question", "Discard this practice brew and refill the jars?"));
      const keep = button("Keep brewing", "wood-button", "keep");
      const clear = button("Confirm fresh brew", "commit-button", "confirm");
      attach(keep, cancelReset, "Your current brew is unchanged.", "reset");
      attach(clear, confirmReset, "Fresh practice brew; the jars have been refilled.", "jar-elephant-breath");
      shade.append(keep, clear);
      // Alertdialog-style keyboard trap: Escape cancels, Tab wraps, and focus
      // returns to the reset control after a cancellation.
      shade.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          run(cancelReset, "Reset cancelled; the brew is unchanged.", "reset");
        } else if (event.key === "Tab") {
          event.preventDefault();
          const previous = document.activeElement === keep;
          (event.shiftKey ? (previous ? clear : keep) : (previous ? clear : keep))
            .focus({ preventScroll: true });
        }
      });
      board.append(shade);
    }
    board.append(left, middle, right);
    stage.replaceChildren(board, foot);
    if (session.resetPending) {
      stage.querySelector<HTMLButtonElement>('[data-brew-id="keep"]')
        ?.focus({ preventScroll: true });
    } else if (focusId) {
      const target = stage.querySelector<HTMLElement>('[data-brew-id="' + focusId + '"]');
      if (target && !(target instanceof HTMLButtonElement && target.disabled)) {
        target.focus({ preventScroll: true });
      }
    }
  }
  repaint();
  return scene;
}
