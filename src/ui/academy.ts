/** Diegetic, keyboard/touch-accessible Academy entry and lesson selection. */
import { academyRecord } from "../app/academy.ts";
import type { AcademyProgress } from "../app/academy.ts";
import { academyRankEncounters } from "../data/academy.ts";
import type { AcademyRank } from "../data/academy.ts";
import { academyRankHref, lessonHref } from "../app/preview.ts";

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
export function buildAcademyScene(progress: AcademyProgress, rank: AcademyRank = "junior"): HTMLElement {
  const scene = element("section", "scene academy-scene");
  scene.classList.add("academy-rank-" + rank);
  scene.setAttribute("aria-label", rank === "junior" ?
    "Alchemy Academy Junior Crafter challenge selector" :
    rank === "crafter" ? "Alchemy Academy Crafter challenge selector" :
    rank === "apprentice" ? "Alchemy Academy Apprentice challenge selector" :
    rank === "senior-apprentice" ? "Alchemy Academy Senior Apprentice challenge selector" :
    rank === "potion-worker" ? "Alchemy Academy Potion Worker challenge selector" :
    rank === "senior-potion-worker" ? "Alchemy Academy Senior Potion Worker challenge selector" :
    rank === "master-alchemist" ? "Alchemy Academy Master Alchemist challenge selector" :
    rank === "senior-potionologist" ? "Alchemy Academy Senior Potionologist challenge selector" :
    "Alchemy Academy Potionologist challenge selector");
  const encounters = academyRankEncounters(rank);
  const board = element("div", "academy-board");
  const intro = element("aside", "academy-intro");
  intro.append(
    element("p", "academy-stamp", "BREW & BOTHER • THE ACADEMY"),
    element("h2", "academy-heading", rank === "junior" ? "Junior Crafter" : rank === "crafter" ? "Crafter" :
      rank === "apprentice" ? "Apprentice" : rank === "senior-apprentice" ? "Senior Apprentice" :
      rank === "potion-worker" ? "Potion Worker" :
      rank === "senior-potion-worker" ? "Senior Potion Worker" : rank === "master-alchemist" ? "Master Alchemist" : rank === "senior-potionologist" ? "Senior Potionologist" : "Potionologist"),
  );
  const ranks = element("nav", "academy-rank-switch");
  ranks.setAttribute("aria-label", "Alchemy Academy rank");
  for (const [id, label] of [["junior", "Junior · 2 parts"], ["crafter", "Crafter · 3 parts"], ["apprentice", "Apprentice · pairs & scoops"], ["senior-apprentice", "Senior · 3 parts"], ["potion-worker", "Worker · add only"],
    ["senior-potion-worker", "Senior Worker · 3 parts"],
    ["potionologist", "Potionologist · premix bottles"], ["senior-potionologist", "Senior Potionologist · 3 parts"], ["master-alchemist","Master Alchemist · mixed sources"]] as const) {
    const tab = element("a", "academy-rank-link", label);
    tab.href = academyRankHref(id);
    tab.setAttribute("aria-label", label); // Stable accessible name when compact visual abbreviations show.
    if (id === "senior-apprentice") tab.setAttribute("aria-label", "Senior Apprentice · 3 restricted parts");
    if (id === "potion-worker") tab.setAttribute("aria-label", "Potion Worker · additive adjustments");
    if (id === "senior-potion-worker") tab.setAttribute("aria-label", "Senior Potion Worker · three-part adjustments");
    if (id === "potionologist") tab.setAttribute("aria-label", "Potionologist · whole-bottle premixes");
    if (id === "senior-potionologist") tab.setAttribute("aria-label", "Senior Potionologist · three-part premixes");
    const compactNames:Record<typeof id,string>={
      junior:"Junior",crafter:"Crafter",apprentice:"Appr.",
      "senior-apprentice":"Sr Appr.","potion-worker":"Worker",
      "senior-potion-worker":"Sr Worker",potionologist:"Bottles","senior-potionologist":"Sr Bottles","master-alchemist":"Master",
    };
    tab.replaceChildren(element("span","rank-long",label),element("span","rank-short",compactNames[id]));
    if (rank === id) {
      tab.classList.add("academy-rank-active");
      tab.setAttribute("aria-current", "page");
    }
    ranks.append(tab);
  }
  intro.append(
    ranks,
    element("p", "academy-copy", rank === "junior" ?
      "One guided tutorial. Six proper potion orders. All lessons are open, so choose your own starting point." :
      rank === "crafter" ?
        "Three real ingredients, seven new scrolls and a third mysterious jar. Choose your next three-part challenge." :
      rank === "apprentice" ?
        "Sealed pairs and exact 3 mL scoops. Seven open scrolls where equipment limits which amounts you can make." :
      rank === "senior-apprentice" ?
        "Three tools: 2 mL paired ampoules, 3 mL scoops and 4 mL Starfall presses. Find exact shares." :
      rank === "potion-worker" ?
        "A potion is already in the cauldron. Adjust it by adding, never removing, until the exact ratio and final volume agree." :
      rank === "senior-potion-worker" ?
        "Three ingredients, one conserved cauldron. Use only whole permitted measures to reach a new exact ratio and total." :
        rank === "master-alchemist" ? "Combine sealed bottles and exact raw measures. Seven scrolls, up to four ingredients and limited stock." :
        rank === "senior-potionologist" ? "Three named ingredients, six sealed sources. Some bottles lack a component; choose complete bottles to match all three exact amounts." :
        "Inspect each corked premix label, then pour ONLY complete sealed bottles to match the customer's exact mixture."),
    image("pip-lectern", "academy-pip"),
  );
  const rankIds = new Set(encounters.map((spec) => spec.id));
  const mastered = progress.records.filter((record) =>
    rankIds.has(record.id) && record.independentlyMastered).length;
  const completed = progress.records.filter((record) =>
    rankIds.has(record.id) && record.successfulServes > 0).length;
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
  for (const spec of encounters) {
    const status = academyRecord(progress, spec.id)!;
    const anchor = element("a", "academy-card");
    anchor.href = lessonHref(spec.id);
    anchor.dataset.academyId = spec.id;
    if (status.independentlyMastered) anchor.classList.add("academy-mastered");
    const seal = element("span", "academy-seal", spec.kind === "tutorial" ? (rank === "master-alchemist" ? "✵" : rank === "senior-potionologist" ? "✷" : rank === "potionologist" ? "✺" : rank === "senior-potion-worker" ? "✷" : rank === "potion-worker" ? "✦" : rank === "senior-apprentice" ? "⚗" : rank === "apprentice" ? "⚒" : rank === "crafter" ? "✶" : "✧") : String(spec.index));
    const details = element("span", "academy-card-copy");
    const heading = element("strong", "academy-card-title", spec.kind === "tutorial" ?
      (rank === "master-alchemist" ? "Pip's mixed workshop" : rank === "senior-potionologist" ? "Pip's three-part bottle lesson" : rank === "potionologist" ? "Pip's sealed-bottle lesson" : rank === "senior-potion-worker" ? "Pip's three-part rescue" : rank === "potion-worker" ? "Pip's adjustment lesson" : rank === "senior-apprentice" ? "Pip's press lesson" : rank === "apprentice" ? "Pip's pair lesson" : "Pip's tutorial") : spec.title);
    const subtitle = element("span", "academy-card-subtitle", spec.kind === "tutorial" ?
      "Watch the demonstration" : "Lesson " + spec.index + (rank === "master-alchemist" ? " · mixed-source puzzle" : rank === "senior-potionologist" ? " · three-part premixes" : rank === "potionologist" ? " · whole-bottle puzzle" : rank === "senior-potion-worker" ? " · three-part adjustment" : rank === "potion-worker" ? " · add-only adjustment" : rank === "senior-apprentice" ? " · three restricted tools" : rank === "apprentice" ? " · restricted tools" : rank === "crafter" ? " · three-part ratio" : " · two-part ratio"));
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
