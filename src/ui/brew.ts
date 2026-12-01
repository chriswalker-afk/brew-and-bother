/** Accessible physical controls for the PR03 one-order practice bench. */
import {
  PRACTICE_BOTTLE_ID, PRACTICE_MAX_USES,
  bottleBrew, cancelReset, confirmReset, pourMeasure, pourWholePremix,
  pourSelectedPremix, selectPremixBottle,
  preparedTicks, requestReset, selectIngredient, selectTool, selectUses,
  serveBrew, skipReaction,
} from "../app/brew-session.ts";
import type { BrewSession } from "../app/brew-session.ts";
import type { Result } from "../domain/exact.ts";
import { ACADEMY_C, ACADEMY_D, academyRankOf, getAcademyEncounter, ratioLabel, ratioNumbers, INGREDIENT_NAMES } from "../data/academy.ts";
import { cancelPipSolution, confirmPipSolution, visibleAdditions, visiblePremixCombination, visibleMixedPlan, nextPipHint, pipHint,
  requestPipSolution, visibleSolution, nextAcademyEncounter } from "../app/academy.ts";
import { academyRankHref, lessonHref } from "../app/preview.ts";
import { knownPracticeRecipe, publicIngredient, PUBLIC_LIBRARY } from "../data/recipe-library.ts";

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

function glass(amount: number, maxTicks = 10): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "brewing-glass");
  svg.setAttribute("viewBox", "0 0 125 182");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Measuring glass with marks every 1 mL from 0 to " + maxTicks +
    " mL. Prepared: " + amount + " mL.");
  // PR03's 10 mL glass geometry remains unchanged for original practice.
  // PR06's 3 mL scoop can prepare 15 mL, so rescale real 1 mL marks
  // rather than allowing the coloured fill to overshoot a 10 mL glass.
  const step = 130 / maxTicks;
  const fill = amount * step;
  const marks = Array.from({ length: maxTicks + 1 }, (_, n) => {
    const y = 158 - n * step;
    const prominent = n % (maxTicks === 20 ? 4 : maxTicks === 15 ? 3 : 2) === 0;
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
  { id: ACADEMY_C, title: "Starfall Syrup", symbol: "✧", className: "starfall" },
  { id: ACADEMY_D, title: "Moondew Nectar", symbol: "☾", className: "moondew" },
  { id: "cloud-fluff", title: "Cloud Fluff", symbol: "☁", className: "cloud" },
  { id: "bottled-sneeze", title: "Bottled Sneeze", symbol: "↝", className: "sneeze" },
] as const;

function outcomeText(session: BrewSession): string {
  const verdict = session.verdict;
  if (!verdict) return "";
  if (session.config.mode === "academy") {
    switch (verdict.reason) {
      case "success": return session.config.title + " brewed correctly, at exactly " +
        verdict.expectedTotalTicks + " mL. The customer cheers!";
      case "wrong-volume": return "The " + session.config.title +
        " effect worked, but the order requested " + verdict.expectedTotalTicks +
        " mL. You bottled " + verdict.actualTotalTicks + " mL.";
      case "alternate-effect": return "The customer's ears are doing cartwheels! This is another known potion.";
      case "unknown-effect": return "An entirely new shower of harmless star-shaped freckles! This is not a known recipe.";
      case "wrong-recipe": return "A familiar effect, but this is not the requested recipe.";
      case "wrong-dimension": return "These units do not match the order.";
    }
  }
  if(session.config.encounterId.startsWith("practice-")){
    const effect=PUBLIC_LIBRARY.recipes.find(r=>r.effectId===verdict.effectId);
    switch(verdict.reason){
      case "success":return (effect?.description??session.config.title)+" Perfect potion and exact "+verdict.expectedTotalTicks+" mL order.";
      case "wrong-volume":return (effect?.label??session.config.title)+" worked, but the order requested "+verdict.expectedTotalTicks+" mL. You bottled "+verdict.actualTotalTicks+" mL.";
      case "alternate-effect":return (effect?.description??"A different known effect!")+" This was not the requested potion.";
      case "unknown-effect":return "Harmless emerald freckles! The mixture does not match a known potion.";
      case "wrong-recipe":return "A familiar effect, but not the requested recipe.";
      case "wrong-dimension":return "The cauldron and the request use incompatible units.";
    }
  }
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
  const isExtendedPractice=getSession().config.encounterId.startsWith("practice-");
  if(isExtendedPractice)scene.classList.add("brew-library-practice");
  if(isExtendedPractice&&getSession().config.catalogue.ingredients.length===4)scene.classList.add("brew-library-four");
  if (getSession().config.catalogue.ingredients.length === 3) scene.classList.add("brew-three");
  const isApprentice = getSession().config.encounterId.startsWith("apprentice-");
  const isPremix = Boolean(getSession().config.premixOnly);
  const isMixed = Boolean(getSession().config.mixedSources);
  const hasRack = isPremix || isMixed;
  const showAllParts = isMixed || (isPremix && getSession().config.catalogue.ingredients.length===3);
  let shelf: "bottles"|"raw" = getSession().selectedIngredientId ? "raw" : "bottles";
  const isSeniorPremix = isPremix && getSession().config.catalogue.ingredients.length===3;
  const isSeniorWorker = getSession().config.encounterId.startsWith("senior-worker-");
  const isSenior = getSession().config.encounterId.startsWith("senior-") && !isSeniorWorker && !isPremix;
  const isWorker = Boolean(getSession().config.startingMixture);
  if (isApprentice || isSenior || isWorker) scene.classList.add("brew-apprentice");
  if (isSenior || isWorker) scene.classList.add("brew-senior");
  if (isWorker) scene.classList.add("brew-worker");
  if (isSeniorWorker) scene.classList.add("brew-senior-worker");
  if (hasRack) scene.classList.add("brew-potionologist");
  if (isMixed) scene.classList.add("brew-master");
  if (isSeniorPremix) scene.classList.add("brew-senior-potionologist");
  scene.setAttribute("aria-label", "Physical brewing workbench");
  const stage = node("div", "brew-stage");
  // Retain the same decoded SVG image through all measure and serve redraws.
  // Recreating an img on each click can briefly blank the cauldron.
  const cauldronArt = image("cauldron", "kettle-art");
  // Preserve the original bottle SVG across all ingredient selection,
  // measuring and serving redraws (no brief blank during new image decode).
  const starfallArt = getSession().config.catalogue.ingredients.some((item) =>
    item.id === ACADEMY_C) ? image("starfall-jar", "starfall-art") : null;
  const pairArt = isApprentice || isSenior || isWorker || isMixed ?
    image("pair-dispenser", "tool-illustration") : null;
  const threeScoopArt = isApprentice || isSenior || isWorker || isMixed ?
    image("three-ml-scoop", "tool-illustration") : null;
  const pressArt = isSenior || isWorker || isMixed ?
    image("starfall-press", "tool-illustration") : null;
  const moonSpoonArt = isMixed ? image("moondew-spoon","tool-illustration") : null;
  const feedback = node("p", "brew-feedback", isMixed ? "Use both shelves: inspect sealed bottles and prepare whole raw measures." : isPremix ?
    isSeniorPremix ? "Inspect all three named amounts, including zero. Select and pour entire sealed bottles only." :
    "Six corked bottles: inspect both ingredients, select one, then pour the entire bottle. Nothing may be split." :
    isWorker ?
    "The cauldron already holds a potion. Add measured ingredients only; no removal." :
    "Choose a jar, prepare an exact measure, then pour into the cauldron.");
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");
  feedback.dataset.testid = "brew-feedback";
  const current = getSession();
  const academySpec = current.config.mode === "academy" ?
    getAcademyEncounter(current.config.encounterId) : undefined;
  const practiceSpec=current.config.mode==="practice"?knownPracticeRecipe(current.config.order.recipeId):undefined;
  const labelOrder = academySpec ? ratioLabel(academySpec) : practiceSpec?.parts.map(p=>publicIngredient(p.ingredientId)?.label??p.ingredientId).join(" : ")??"Elephant's Breath : Echo Jelly";
  const ratioOrder = academySpec ? ratioNumbers(academySpec) : practiceSpec?.parts.map(p=>p.parts).join(" : ")??"2 : 3";
  const dialog = node("dialog", "recipe-dialog");
  dialog.setAttribute("aria-labelledby", "book-title");
  dialog.append(
    node("p", "book-kicker", "Pip’s handwritten pages"),
    node("h2", "", "The peculiar recipe book"),
    node("h3", "", current.config.title),
    paragraph("Ingredients", labelOrder),
    paragraph("Ratio", ratioOrder.split(" : ").join(" parts : ") + " parts"),
    paragraph("Order", current.config.order.requestedTotalTicks + " mL total · " +
      (isMixed ? "whole sealed bottles + permitted raw measures" : isPremix ? "combine only whole sealed premixes" : "one complete bottle")),
    ...(current.config.startingMixture ? [
      paragraph("Already in cauldron", current.config.startingMixture.components.map((part) =>
        (INGREDIENT_NAMES[part.ingredientId as keyof typeof INGREDIENT_NAMES] ?? part.ingredientId) +
        " " + part.ticks + " mL").join(" · ") + " · add only"),
    ] : []),
    note(academySpec ? academySpec.prompt :
      "The parts are shown, not the amounts. You decide what goes in the cauldron."),
  );
  dialog.querySelector("h2")!.id = "book-title";
  const closeBook = button("Close the book", "wood-button book-close", "close-book");
  if(practiceSpec){
    const browse=node("a","wood-button book-browse","Browse known practice recipes");
    browse.href="#book";
    dialog.append(browse);
  }
  dialog.append(closeBook);
  closeBook.addEventListener("click", () => dialog.close());
  let bookTrigger: HTMLButtonElement | null = null;
  dialog.addEventListener("close", () => bookTrigger?.focus({ preventScroll: true }));
  const pipDialog = node("dialog", "pip-dialog");
  pipDialog.setAttribute("aria-labelledby", "pip-title");
  pipDialog.addEventListener("close", () =>
    stage.querySelector<HTMLButtonElement>('[data-brew-id="pip"]')?.focus({ preventScroll: true }));
  scene.append(stage, feedback, dialog, pipDialog);

  function run(action: Action, confirmation: string, focusId: string): void {
    const wasResolved = getSession().phase === "resolved";
    const result = action(getSession());
    if (!result.ok) {
      feedback.textContent = result.error.message;
    } else {
      update(result.value);
      if(isMixed && action===confirmReset)shelf="bottles";
      feedback.textContent = confirmation;
    }
    repaint(focusId);
    if (result.ok && action === pourSelectedPremix &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // The domain transfer has already committed atomically. This temporary,
      // pointer-transparent illustration is never a second transfer or gate.
      const drawing = stage.querySelector<HTMLElement>(".kettle-drawing");
      if (drawing) {
        const motion = node("div", "premix-pour-motion");
        motion.dataset.testid = "premix-pour-motion";
        motion.setAttribute("aria-hidden", "true");
        motion.append(image("premix-bottle-open", "premix-pour-vial"),
          node("span", "premix-pour-stream"));
        motion.addEventListener("animationend", (event) => {
          if (event.target === motion) motion.remove();
        });
        drawing.append(motion);
      }
    }
    // On a tall, scrollable portrait workbench, serving happens down at
    // the cauldron while its reaction lives above the ingredient shelf.
    // Bring only a *new* Academy result into sight and announce it, without
    // moving the user on reset cancellation, measurement or animation skip.
    if (!wasResolved && result.ok && result.value.phase === "resolved" &&
        result.value.config.mode === "academy" && window.innerWidth < 600) {
      const outcome = stage.querySelector<HTMLElement>('[data-testid="outcome"]');
      outcome?.focus({ preventScroll: true });
      outcome?.scrollIntoView({ block: "center", behavior: "auto" });
    }
  }
  function attach(element: HTMLButtonElement, action: Action, text: string, id: string): HTMLButtonElement {
    element.addEventListener("click", () => run(action, text, id));
    return element;
  }

  function renderPip(): void {
    const session = getSession();
    const spec = getAcademyEncounter(session.config.encounterId);
    if (!spec || session.config.mode !== "academy") return;
    const heading = node("h2", "", "Pip's pocket guide");
    heading.id = "pip-title";
    const content: Node[] = [
      node("p", "pip-kicker", spec.kind === "tutorial" ? "The first cauldron lesson" : "An optional helping hand"),
      heading,
      node("p", "pip-steps", spec.starterLevel === 0 ?
        "Independent work · help on request" :
        "Fading guidance · starting stage " + spec.starterLevel + " of 4"),
    ];
    const close = button("Close Pip's guide", "wood-button", "pip-close");
    close.addEventListener("click", () => pipDialog.close());
    function applyHelp(action: Action, message: string): void {
      const result = action(getSession());
      if (!result.ok) feedback.textContent = result.error.message;
      else {
        update(result.value);
        feedback.textContent = message;
      }
      repaint();
      renderPip();
      pipDialog.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    }
    if (session.solutionPending) {
      content.push(
        node("p", "pip-lesson", "Reveal this order's exact ingredient amounts? This is an assisted solution and cannot earn independent mastery."),
      );
      const buttons = node("div", "pip-buttons");
      const cancel = button("Keep solving", "wood-button", "pip-cancel");
      cancel.addEventListener("click", () =>
        applyHelp(cancelPipSolution, "Solution reveal cancelled; no extra help used."));
      const confirm = button("Reveal amounts · assisted", "commit-button", "pip-confirm");
      confirm.addEventListener("click", () =>
        applyHelp(confirmPipSolution, "Exact solution revealed. This attempt is now assisted."));
      buttons.append(cancel, confirm);
      content.push(buttons);
    } else if (session.solutionRevealed) {
      const answer = visibleSolution(session);
      const note = node("div", "pip-answer");
      note.dataset.testid = "academy-solution";
      note.append(node("strong", "", "Assisted solution — revealed by your request"));
      for (const row of answer?.components ?? []) {
        const label = INGREDIENT_NAMES[row.ingredientId as keyof typeof INGREDIENT_NAMES] ?? row.ingredientId;
        note.append(node("p", "", label + ": " + row.ticks + " mL"));
      }
      const premixAnswer=visiblePremixCombination(session);
      if(premixAnswer){
        const names=premixAnswer.map(id=>
          academySpec?.premixBottles?.find(x=>x.id===id)?.label ?? id);
        note.append(node("strong","",isSeniorPremix ? "One legal complete-bottle set from a fresh rack: "+names.join(" + ")+". Other sets may work." : "One legal complete-bottle pair: "+
          names.join(" + ")+". Other pairs may also work."));
      }
      const mixedAnswer=visibleMixedPlan(session);
      if(mixedAnswer){
        const names=mixedAnswer.bottles.map(id=>academySpec?.premixBottles?.find(b=>b.id===id)?.label??id);
        note.append(node("strong","","One legal plan from a fresh rack:"),node("p","","Whole bottles: "+names.join(" + ")));
        for(const step of mixedAnswer.raw){
          const ingredient=INGREDIENT_NAMES[step.ingredientId as keyof typeof INGREDIENT_NAMES]??step.ingredientId;
          const tool=session.config.tools.find(t=>t.id===step.toolId);
          note.append(node("p","","Raw "+ingredient+": "+step.quantityTicks+" mL ("+
            (tool?step.quantityTicks/tool.incrementTicks+" × "+tool.incrementTicks+" mL":"whole measures")+")"));
        }
        note.append(node("p","","Other legal mixed-source plans may work. Do not add this on top of your current brew."));
      }
      const needed = visibleAdditions(session);
      if (needed) {
        note.append(node("strong", "", "Add to the starting cauldron (do not remove):"));
        for (const part of needed.components) {
          const label = INGREDIENT_NAMES[part.ingredientId as keyof typeof INGREDIENT_NAMES] ?? part.ingredientId;
          note.append(node("p", "", "Add " + label + ": " + part.ticks + " mL"));
        }
      }
      content.push(note, node("p", "pip-assisted", "This attempt can be completed, but independent mastery requires a fresh unaided attempt."));
    } else {
      const text = session.hintStep > 0 ?
        pipHint(spec, session.hintStep) : spec.starterLine;
      content.push(node("p", "pip-lesson", text));
      if (session.hintStep > 0) {
        content.push(node("p", "pip-assisted", "A hint has been requested: this attempt is assisted."));
      } else {
        content.push(node("p", "pip-help-level",
          "Optional help is progressive. Opening Pip's guide does not mark your attempt assisted."));
      }
      const controls = node("div", "pip-buttons");
      if (session.hintStep < 4) {
        const next = button("Ask for hint " + (session.hintStep + 1) + " of 4",
          "wood-button", "pip-next");
        next.addEventListener("click", () =>
          applyHelp(nextPipHint, "Pip's next hint shown. This attempt is assisted."));
        controls.append(next);
      } else {
        const request = button("Request exact solution · assisted",
          "commit-button", "pip-request");
        request.addEventListener("click", () =>
          applyHelp(requestPipSolution, "Confirm whether to reveal the exact solution."));
        controls.append(request);
      }
      content.push(controls);
    }
    content.push(close);
    pipDialog.replaceChildren(...content);
  }

  function repaint(focusId?: string): void {
    const session = getSession();
    const board = node("div", "brew-board");
    const ingredients = INGREDIENTS.filter((ingredient) =>
      session.config.catalogue.ingredients.some((record) => record.id === ingredient.id));
    const left = node("div", "brew-zone brew-jars");
    const showRack=isPremix||(isMixed&&shelf==="bottles");
    scene.classList.toggle("master-raw-shelf",isMixed&&!showRack);
    if(isMixed){
      const tabs=node("nav","master-shelves");
      tabs.setAttribute("aria-label","Choose physical source shelf");
      for(const [kind,label] of [["bottles","Sealed rack"],["raw","Raw jars"]] as const){
        const tab=button(label,"wood-button master-shelf","shelf-"+kind);
        tab.setAttribute("aria-pressed",String(shelf===kind));
        tab.disabled=session.resetPending;
        tab.addEventListener("click",()=>{
          shelf=kind;
          repaint("shelf-"+kind);
        });
        tabs.append(tab);
      }
      left.append(tabs);
    }
    if(showRack){
      const heading=node("h2","zone-heading","The sealed bottle rack");
      heading.dataset.brewId="rack-heading";
      heading.tabIndex=-1;
      left.append(heading);
      const rack=node("div","premix-rack");
      rack.setAttribute("aria-label",isMixed?"Four individually labelled sealed potion bottles":"Six individually labelled sealed potion bottles");
      for(const source of session.workbench.bottles){
        const label=academySpec?.premixBottles?.find(x=>x.id===source.id)?.label ?? source.id;
        const bottle=button("","premix-bottle","bottle-"+source.id);
        bottle.dataset.testid="premix-bottle-"+source.id;
        const chosen=session.selectedBottleId===source.id;
        bottle.setAttribute("aria-pressed",String(chosen));
        bottle.disabled=!source.available || session.phase!=="measuring" || session.resetPending;
        if(!source.available)bottle.classList.add("premix-consumed");
        const listed=showAllParts?ingredients.map(ingredient=>({ingredientId:ingredient.id,ticks:source.mixture.components.find(c=>c.ingredientId===ingredient.id)?.ticks??0})):source.mixture.components;
        const sourceText=listed.map(part=>
          (INGREDIENT_NAMES[part.ingredientId as keyof typeof INGREDIENT_NAMES] ?? part.ingredientId)+
          " "+part.ticks+" mL"+(part.ticks===0?" (absent)":"")).join(", ");
        const shortText=listed.map(part=>
          (part.ingredientId==="elephant-breath"?"E":part.ingredientId==="echo-jelly"?"J":part.ingredientId===ACADEMY_C?"S":"M")+part.ticks).join(" · ");
        bottle.setAttribute("aria-label",label+" sealed bottle, "+source.mixture.totalTicks+
          " millilitres: "+sourceText+(source.available?". Select to inspect.":". Already poured."));
        const originalArt=image("premix-bottle","premix-bottle-art");
        const quantity=node("span","premix-bottle-quantity",showAllParts?undefined:source.mixture.totalTicks+" mL · "+shortText);
        if(showAllParts)quantity.append(node("span","premix-bottle-total",source.mixture.totalTicks+" mL"),node("span","premix-bottle-parts",shortText));
        bottle.append(originalArt,
          node("span","premix-bottle-name",label),
          quantity,
          node("span","premix-bottle-status",source.available?(chosen?"Selected":"Sealed"):"Poured"));
        attach(bottle,current=>selectPremixBottle(current,source.id),
          isMixed ? label+" selected · "+source.mixture.totalTicks+" mL. Inspect the full label before pouring." : label+" selected: "+sourceText+". Pour the complete "+source.mixture.totalTicks+" mL when ready.",
          "bottle-"+source.id);
        rack.append(bottle);
      }
      left.append(rack,note(isMixed?ingredients.map(i=>(i.id==="elephant-breath"?"E":i.id==="echo-jelly"?"J":i.id===ACADEMY_C?"S":"M")+" = "+i.title).join(" · "):isSeniorPremix?"E = Elephant’s Breath · J = Echo Jelly · S = Starfall Syrup":"E = Elephant’s Breath · J = Echo Jelly",
        "premix-rack-help"));
    }else{
    left.append(node("h2", "zone-heading", isMixed?"The raw ingredient shelf":"The ingredient shelf"));
    const jars = node("div", "jar-row");
    for (const ingredient of ingredients) {
      const stock = session.workbench.stock.find((item) => item.ingredientId === ingredient.id)?.availableTicks ?? 0;
      const jar = button("", "ingredient-jar " + ingredient.className, "jar-" + ingredient.id);
      jar.setAttribute("aria-pressed", String(session.selectedIngredientId === ingredient.id));
      jar.disabled = session.phase !== "measuring" || session.resetPending;
      const jarBody = node("span", "jar-body", ingredient.symbol);
      if(isExtendedPractice){
        const source=publicIngredient(ingredient.id);
        if(source){jarBody.classList.add("library-jar-body");jarBody.replaceChildren(image(source.illustration,"library-jar-art"));}
      }else if (ingredient.id === ACADEMY_C && starfallArt) {
        jarBody.replaceChildren(starfallArt);
      }
      jar.append(
        node("span", "jar-neck"),
        jarBody,
        node("span", "jar-name", ingredient.title),
        node("span", "jar-amount", stock + " mL left"+(isMixed?" · "+session.workbench.tools.filter(t=>t.allowedIngredientIds.includes(ingredient.id)).map(t=>t.incrementTicks+" mL").join(" / ")+" tool":"")),
      );
      attach(jar, (current) => selectIngredient(current, ingredient.id),
        ingredient.title + " selected. Choose a measuring tool.", "jar-" + ingredient.id);
      jars.append(jar);
    }
    left.append(jars, note(isMixed ? "Whole permitted measures only. Raw stock is limited." : isWorker ?
      "The cauldron is already part-filled. Only ADD whole permitted measures; the old liquid stays." :
      isSenior ?
      "Elephant pairs = 2 mL; Echo scoops = 3 mL; Starfall press = 4 mL. Tools vary by scroll." :
      isApprentice ?
      "Sealed Elephant pairs = 2 × 1 mL. Echo scoops = 3 mL; some scrolls allow 2 mL too." :
      "Choose a jar · all ingredients are measured in mL.", "zone-help"));

    }
    const middle = node("div", "brew-zone brew-middle");
    const prep = node("div", "prep-bench");
    prep.append(node("h2", "zone-heading", showRack ? "Whole-bottle pouring" : "Measuring glass"));
    if(showRack){
      const selected=session.workbench.bottles.find(x=>x.id===session.selectedBottleId);
      const label=selected?academySpec?.premixBottles?.find(x=>x.id===selected.id)?.label??selected.id:null;
      const station=node("div","premix-station");
      station.dataset.testid="premix-inspector";
      station.append(image("premix-bottle","premix-selected-art"));
      const ticket=node("div","premix-inspection-ticket");
      ticket.append(node("strong","premix-inspection-heading",
        label?"Selected · "+label:"Select one corked bottle"));
      if(selected){
        ticket.append(node("p","premix-inspection-total",selected.mixture.totalTicks+" mL · sealed"));
        const inspected=showAllParts?ingredients.map(ingredient=>({ingredientId:ingredient.id,ticks:selected.mixture.components.find(c=>c.ingredientId===ingredient.id)?.ticks??0})):selected.mixture.components;
        for(const part of inspected){
          const name=INGREDIENT_NAMES[part.ingredientId as keyof typeof INGREDIENT_NAMES]??part.ingredientId;
          ticket.append(node("p","premix-inspection-component",name+" · "+part.ticks+" mL"+(part.ticks===0?" (absent)":"")));
        }
      }else{
        ticket.append(node("p","premix-inspection-hint",
          "Read the labels on the rack. A bottle pours in full."));
      }
      const whole=button(selected?"Pour entire "+selected.mixture.totalTicks+" mL bottle":
        "Select a whole bottle", "commit-button premix-pour","pour-premix");
      whole.disabled=!selected || !selected.available ||
        session.phase!=="measuring" || session.resetPending;
      attach(whole,pourSelectedPremix,"Entire sealed bottle poured; inspect another bottle or seal the potion.",
        "rack-heading");
      station.append(ticket,whole);
      prep.append(station);
    }else{
    const measuring = node("div", "glass-and-tools");
    const graduated = node("div", "graduated");
    const glassMax = Math.max(10, ...session.workbench.tools.map((tool) =>
      tool.incrementTicks * PRACTICE_MAX_USES));
    graduated.append(glass(preparedTicks(session), glassMax));
    const amount = node("p", "prepared-amount", preparedTicks(session) + " mL ready");
    amount.dataset.testid = "prepared-amount";
    graduated.append(amount);
    const tools = node("div", "measuring-tools");
    const jarName = INGREDIENTS.find((item) => item.id === session.selectedIngredientId)?.title ?? "Select a jar";
    tools.append(node("p", "current-jar", jarName));
    const choices = node("div", "tool-choices");
    // Show only the physically legal tools for the selected ingredient.
    // Before a jar is selected, preview the two primary equipment objects;
    // mixed two/three-mL Echo choices appear upon selecting Echo Jelly.
    const visibleTools = session.selectedIngredientId ?
      session.workbench.tools.filter((tool) =>
        tool.allowedIngredientIds.length === 0 ||
        tool.allowedIngredientIds.includes(session.selectedIngredientId!)) :
      isMixed ? [] : session.workbench.tools.slice(0, 2);
    for (const spec of visibleTools) {
      const selected = session.selectedToolId === spec.id;
      const buttonText = spec.id === "pair" ? "Paired ampoules · 2 × 1 mL" :
        spec.id === "press4" ? "Starfall press · 4 mL" :
        spec.id === "star-spoon" ? "Starfall spoon · 2 mL" :
        spec.id === "moon-spoon" ? "Moondew spoon · 2 mL" :
        spec.id === "dropper" ? "Dropper · " + spec.incrementTicks + " mL" :
        "Scoop · " + spec.incrementTicks + " mL";
      const select = button(buttonText, "wood-button tool-button", "tool-" + spec.id);
      if (spec.id === "pair" && pairArt) {
        select.replaceChildren(pairArt, node("span", "tool-label", buttonText));
      } else if (spec.id === "scoop3" && threeScoopArt) {
        select.replaceChildren(threeScoopArt, node("span", "tool-label", buttonText));
      } else if (spec.id === "press4" && pressArt) {
        select.replaceChildren(pressArt, node("span", "tool-label", buttonText));
      } else if(spec.id==="moon-spoon"&&moonSpoonArt){
        select.replaceChildren(moonSpoonArt,node("span","tool-label",buttonText));
      }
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
    }
    const kettle = node("div", "kettle-bench");
    kettle.append(node("h2", "zone-heading", "The cauldron"));
    const kettleDrawing = node("div", "kettle-drawing");
    kettleDrawing.append(cauldronArt);
    if (session.config.startingMixture) {
      const initial = session.config.startingMixture;
      const label = node("p", "seed-label", "Already mixed · " + initial.totalTicks + " mL");
      label.dataset.testid = "starting-mixture";
      label.setAttribute("aria-label", "Potion already in cauldron before any additions: " +
        initial.components.map((part) =>
          (INGREDIENT_NAMES[part.ingredientId as keyof typeof INGREDIENT_NAMES] ?? part.ingredientId) +
          " " + part.ticks + " millilitres").join(", ") + ". Add only.");
      kettleDrawing.append(label);
    }
    const total = node("div", "kettle-total", session.workbench.mixture.totalTicks + " mL");
    total.dataset.testid = "cauldron-total";
    kettleDrawing.append(total);
    kettle.append(kettleDrawing);
    const actual = node("div", "actual-amounts");
    for (const ingredient of ingredients) {
      const ticks = session.workbench.mixture.components.find(
        (item) => item.ingredientId === ingredient.id)?.ticks ?? 0;
      const line = note(ingredient.title + ": " + ticks + " mL", "actual-line");
      line.dataset.testid = "actual-" + ingredient.id;
      actual.append(line);
    }
    kettle.append(actual);
    const seal = button("Seal in bottle", "commit-button seal-button", "seal");
    seal.disabled = session.phase !== "measuring" || session.resetPending ||
      session.workbench.mixture.totalTicks === 0 ||
      Boolean(session.config.startingMixture &&
        session.workbench.mixture.totalTicks === session.config.startingMixture.totalTicks);
    attach(seal, bottleBrew, "Bottled exactly " + session.workbench.mixture.totalTicks + " mL.",
      "serve");
    kettle.append(seal);
    middle.append(prep, kettle);

    const right = node("aside", "brew-zone brew-right");
    const orderSlip = node("div", "order-slip");
    orderSlip.append(
      node("p", "order-kicker", academySpec ?
        "ALCHEMY ACADEMY · " + (academySpec.kind === "tutorial" ? "TUTORIAL" : "SCROLL " + academySpec.index) :
        "ORDER No. 001 · PRACTICE"),
      node("h2", "order-title", session.config.title),
      note(labelOrder, "order-ingredients"),
      note(ratioOrder, "order-ratio"),
      note(session.config.order.requestedTotalTicks + " mL total", "order-volume"),
      ...(isMixed ? [note("Whole bottles + raw measures", "order-starting")] : isPremix ? [note("Transfer whole premixes only", "order-starting")] : []),
      ...(session.config.startingMixture ? [
        note("Cauldron pre-filled · add only", "order-starting"),
      ] : []),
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
    if (academySpec) {
      const ask = button("Ask Pip · " + (session.assisted ? "assisted" : "optional"),
        "wood-button pip-button", "pip");
      ask.addEventListener("click", () => {
        renderPip();
        pipDialog.showModal();
        pipDialog.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
      });
      extras.append(ask);
    } else if(session.workbench.bottles.some(b=>b.id===PRACTICE_BOTTLE_ID)) {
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
    }
    if (session.phase === "measuring") {
      right.append(extras);
      if (academySpec) {
        right.append(note(academySpec.starterLevel > 0 ?
          "Pip guide: stage " + academySpec.starterLevel + " of 4 · fades across lessons" :
          "Independent lesson · Pip available on request", "academy-pip-preview"));
      } else {
        right.append(image("pip-lectern", "brew-pip-art"));
      }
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
      reaction.tabIndex = -1;
      reaction.setAttribute("role", "status");
      reaction.setAttribute("aria-live", "polite");
      reaction.dataset.reason = session.verdict?.reason ?? "unknown-effect";
      reaction.classList.toggle("reaction-still", session.reactionSkipped);
      reaction.append(node("p", "reaction-heading", session.verdict?.orderAccepted ? "A splendid result!" : "A curious consequence!"));
      reaction.append(node("p", "reaction-order", (academySpec ?
        "Academy scroll · " : "Practice order · ") + session.config.title +
        " · " + session.config.order.requestedTotalTicks + " mL"));
      if (academySpec && session.verdict?.orderAccepted) {
        reaction.append(node("p", "reaction-heading", academySpec.kind === "tutorial" ?
          "Tutorial complete" : session.assisted ? "Assisted completion" : "Independent mastery!"));
      }
      if(session.config.mode==="practice"){
        const actual=PUBLIC_LIBRARY.recipes.find(r=>r.effectId===session.verdict?.effectId);
        const illustration=image(actual?.illustration??"effect-unknown","library-reaction-art");
        illustration.alt=actual?actual.label+": "+actual.description:"Unknown potion: harmless green freckles.";
        illustration.dataset.testid="practice-effect-art";
        reaction.classList.add("library-reaction");
        reaction.dataset.effect=session.verdict?.effectId??"unknown";
        reaction.append(illustration);
      }
      reaction.append(node("p", "reaction-description", outcomeText(session)));
      const skip = button(session.reactionSkipped ? "Reaction settled" : "Skip reaction",
        "wood-button skip-button", "skip");
      skip.disabled = session.reactionSkipped;
      attach(skip, skipReaction, "Reaction settled; the outcome is unchanged.", "skip");
      reaction.append(skip);
      right.append(reaction);
    }

    const foot = node("div", "brew-actions");
    const reset = button(session.phase === "resolved" ? (academySpec ? "Retry this scroll" : "Brew again") :
      "Empty / start again", "wood-button reset-button", "reset");
    attach(reset, requestReset, "Reset requested. Choose Confirm or Keep brewing.", "reset");
    foot.append(reset);
    if (academySpec && session.phase === "resolved") {
      const next = nextAcademyEncounter(academySpec.id);
      const link = node("a", "academy-return", next ?
        "Next scroll · " + next.index : "Back to Academy");
      link.href = next ? lessonHref(next.id) : academyRankHref(academyRankOf(academySpec));
      foot.append(link);
    }
    foot.append(node("p", "phase-caption",
      (academySpec && session.assisted ? "Assisted attempt · " : "") +
      (session.phase === "measuring" ?
        "Measuring · nothing has been served" : session.phase === "bottled" ?
        "Bottle sealed · waiting to be served" : "Resolved · served once")));
    if (session.resetPending) {
      const shade = node("div", "reset-cover");
      shade.setAttribute("role", "alertdialog");
      shade.setAttribute("aria-label", academySpec ?
        "Confirm restarting Academy scroll" : "Confirm starting a fresh practice brew");
      shade.setAttribute("aria-modal", "true");
      shade.append(node("p", "reset-question", academySpec ?
        isMixed ? "Discard this attempt and restore all four sealed bottles and raw stock?" : isPremix ? "Discard this attempt and restore all six sealed premix bottles?" :
        "Discard this Academy attempt and refill the jars? A fresh attempt begins." :
        "Discard this practice brew and refill the jars?"));
      const keep = button("Keep brewing", "wood-button", "keep");
      const clear = button(academySpec ? "Restart this scroll" : "Confirm fresh brew",
        "commit-button", "confirm");
      attach(keep, cancelReset, "Your current brew is unchanged.", "reset");
      attach(clear, confirmReset,
        isMixed ? "All four sealed bottles and raw stock restored." : isPremix ? "Six sealed bottles restored; a fresh attempt begins." :
          "Fresh practice brew; the jars have been refilled.",
        hasRack ? "rack-heading" : "jar-"+(session.config.catalogue.ingredients[0]?.id??"elephant-breath"));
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
