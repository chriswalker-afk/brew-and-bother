/** Diegetic, keyboard/touch-accessible Academy entry and lesson selection. */
import { academyRecord } from "../app/academy.ts";
import type { AcademyProgress } from "../app/academy.ts";
import { ACADEMY_ENCOUNTERS } from "../data/academy.ts";
import { lessonHref } from "../app/preview.ts";

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, value?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  if (value !== undefined) e.textContent = value;
  return e;
}
function image(name: string, cls: string): HTMLImageElement {
  const img = element("img", cls);
  img.src = import.meta.env.BASE_URL + "art/" + name + ".svg";
  img.alt = "";
  img.draggable = false;
  return img;
}
export function buildAcademyScene(progress: AcademyProgress): HTMLElement {
  const scene = element("section", "scene academy-scene");
  scene.setAttribute("aria-label", "Alchemy Academy Junior Crafter challenge selector");
  const board = element("div", "academy-board");
  const intro = element("aside", "academy-intro");
  intro.append(
    element("p", "academy-stamp", "BREW & BOTHER • THE ACADEMY"),
    element("h2", "academy-heading", "Junior Crafter"),
    element("p", "academy-copy", "One guided tutorial. Six proper potion orders. All lessons are open, so choose your own starting point."),
    image("pip-lectern", "academy-pip"),
  );
  const mastered = progress.records.filter((record) => record.independentlyMastered).length;
  const completed = progress.records.filter((record) => record.successfulServes > 0).length;
  const count = element("p", "academy-count", mastered + " of 6 independent badges · " + completed + " of 7 tasks completed");
  count.dataset.testid = "academy-progress";
  intro.append(count);
  const section = element("div", "academy-entries");
  const legend = element("div", "academy-list-title");
  legend.append(
    element("h3", "", "Choose your recipe scroll"),
    element("p", "", "A completed scroll may be replayed freely"),
  );
  section.append(legend);
  const list = element("div", "academy-grid");
  for (const spec of ACADEMY_ENCOUNTERS) {
    const status = academyRecord(progress, spec.id)!;
    const anchor = element("a", "academy-card");
    anchor.href = lessonHref(spec.id);
    anchor.dataset.academyId = spec.id;
    if (status.independentlyMastered) anchor.classList.add("academy-mastered");
    const seal = element("span", "academy-seal", spec.kind === "tutorial" ? "✧" : String(spec.index));
    const details = element("span", "academy-card-copy");
    const heading = element("strong", "academy-card-title", spec.kind === "tutorial" ? "Pip's tutorial" : spec.title);
    const subtitle = element("span", "academy-card-subtitle", spec.kind === "tutorial" ?
      "Watch the demonstration" : "Lesson " + spec.index + " · two-part ratio");
    const accomplishment = status.independentlyMastered ? "Independent mastery" :
      status.successfulServes > 0 ? (spec.kind === "tutorial" ? "Tutorial complete" : "Assisted completion") :
      status.attempts > 0 ? "Try again" : "Ready to brew";
    const badge = element("span", "academy-card-status", accomplishment);
    details.append(heading, subtitle, badge);
    anchor.append(seal, details);
    list.append(anchor);
  }
  section.append(list,
    element("p", "academy-disclaimer", "All seven scrolls use real equipment. No timers, accounts or campaign stock."));
  board.append(intro, section);
  scene.append(board);
  return scene;
}
