import "./brewing.css";
import "./academy.css";
import "./recipe-book.css";
import { preview, sceneFromHash, sceneHref, academyEncounterFromHash, academyRankFromHash, academyRankHref, practiceRecipeFromHash, practiceRecipeHref } from "../app/preview.ts";
import { getAcademyEncounter, academyRankOf } from "../data/academy.ts";
import { academyBrewConfig, newAcademyProgress, recordAcademyResult } from "../app/academy.ts";
import type { AcademyProgress } from "../app/academy.ts";
import { startConfiguredBrew } from "../app/brew-session.ts";
import { buildAcademyScene } from "./academy.ts";
import type { Scene } from "../app/preview.ts";
import { startRecipePractice } from "../app/brew-session.ts";
import { buildRecipeBookScene } from "./recipe-book.ts";
import type { BrewSession } from "../app/brew-session.ts";
import { buildBrewScene } from "./brew.ts";

function text<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, value: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}
function art(name: string, className = ""): HTMLImageElement {
  const img = document.createElement("img");
  img.className = className;
  img.alt = "";
  img.draggable = false;
  img.src = import.meta.env.BASE_URL + "art/" + name + ".svg";
  return img;
}
function link(scene: Scene, label: string, className: string): HTMLAnchorElement {
  const anchor = text("a", className, label);
  anchor.href = sceneHref(scene);
  return anchor;
}
function title(): HTMLHeadingElement {
  const heading = text("h1", "title", preview.title);
  heading.id = "game-title";
  return heading;
}
function storefront(): HTMLElement {
  const scene = document.createElement("section");
  scene.className = "scene storefront";
  scene.setAttribute("aria-label", "Illustrated storefront");
  const facade = document.createElement("div");
  facade.className = "facade";
  facade.append(art("market", "market-art"), art("facade", "facade-art"));
  const plaque = document.createElement("div");
  plaque.className = "shop-sign";
  plaque.append(title(), text("p", "subtitle", preview.subtitle));
  facade.append(plaque, link("shop", "Peek inside the shop", "scene-link door-link"));
  const academySign = link("academy", "", "future-sign academy-sign academy-sign-link");
  academySign.setAttribute("aria-label", "Alchemy Academy — Junior Crafter, Crafter, Apprentice, Senior Apprentice, Potion Worker, Senior Potion Worker, Potionologist, Senior Potionologist and Master Alchemist; 63 scrolls");
  academySign.append(text("strong", "", "Alchemy Academy"), text("span", "", "9 ranks · 63 scrolls"));
  const recipeSign=link("book","","future-sign recipe-sign academy-sign-link");
  recipeSign.setAttribute("aria-label","Recipe book — known practice recipes");
  recipeSign.append(text("strong","","Recipe book"),text("span","","Six illustrated recipes"));
  scene.append(facade, academySign, recipeSign);
  return scene;
}
function prop(asset: string, label: string, className: string): HTMLElement {
  const figure = document.createElement("figure");
  figure.className = "prop " + className;
  figure.append(art(asset), text("figcaption", "prop-label", label));
  return figure;
}
function shop(): HTMLElement {
  const scene = document.createElement("section");
  scene.className = "scene shop";
  scene.setAttribute("aria-label", "Illustrated shop interior");
  const wall = document.createElement("div");
  wall.className = "wall";
  const bookEntry=link("book","","prop-entry recipe-entry pip");
  bookEntry.setAttribute("aria-label","Pip’s lectern — open the recipe book");
  bookEntry.append(prop("pip-lectern","Pip & recipe book",""));
  wall.append(prop("shelves", "Ingredient shelves", "shelves"), prop("window", "Customer window", "window"),bookEntry);
  const counter = document.createElement("div");
  counter.className = "counter";
  const cauldronEntry = link("brew", "", "prop-entry");
  cauldronEntry.setAttribute("aria-label", "Cauldron — start a practice brew");
  cauldronEntry.append(prop("cauldron", "Cauldron", "cauldron"));
  const discoveryEntry=link("discovery","","prop-entry discovery-entry");
  discoveryEntry.setAttribute("aria-label","Measuring station — discovery workshop");
  discoveryEntry.append(prop("measuring","Measuring station","measuring"));
  const campaignEntry=link("campaign","","prop-entry campaign-entry");
  campaignEntry.setAttribute("aria-label","Bottles & bell — Open for Business campaign");
  campaignEntry.append(prop("bottling","Bottles & bell","bottling"));
  counter.append(discoveryEntry, cauldronEntry, campaignEntry);
  scene.append(wall, counter);
  return scene;
}

/** Navigation remembers an unfinished in-memory practice brew (no save system). */
export function renderShell(root: HTMLElement): void {
  const practiceSessions=new Map<string,BrewSession>();
  let previousHash=window.location.hash;
  let bookOrigin="#storefront";
  function practiceSession(id:string):BrewSession{
    const old=practiceSessions.get(id);if(old)return old;
    const fresh=startRecipePractice(id);practiceSessions.set(id,fresh);return fresh;
  }
  let academyProgress: AcademyProgress = newAcademyProgress();
  const academySessions = new Map<string, BrewSession>();
  let lastAcademyId: string | null = null;
  function currentAcademySession(id: string): BrewSession {
    const existing = academySessions.get(id);
    if (existing) return existing;
    const spec = getAcademyEncounter(id);
    if (!spec) throw new Error("Unrecognised Academy scroll.");
    const created = startConfiguredBrew(academyBrewConfig(spec));
    academySessions.set(id, created);
    return created;
  }
  function updateAcademySession(id: string, next: BrewSession): void {
    const previous = currentAcademySession(id);
    if (previous.phase !== "resolved" && next.phase === "resolved") {
      const scored = recordAcademyResult(academyProgress, next);
      if (!scored.ok) throw new Error(scored.error.message);
      academyProgress = scored.value;
    }
    academySessions.set(id, next);
  }
  function render(restoreFocus: boolean): void {
    const hash=window.location.hash;
    const scene = sceneFromHash(hash);
    const prior=sceneFromHash(previousHash);
    if(scene==="book"&&prior!=="book")bookOrigin=prior==="shop"?"#shop":prior==="brew"?previousHash:"#storefront";
    const panel = document.createElement("article");
    panel.className = "preview preview-" + scene;
    panel.setAttribute("aria-labelledby", "game-title");
    const header = document.createElement("header");
    header.className = "topline";
    header.append(text("p", "status", preview.status));
    if(scene==="campaign"){
      header.append(title(),link("shop","← Shop interior","scene-link exit-link"));
    }else if(scene==="generated"){
      header.append(title(),link("discovery","← Discovery workshop","scene-link exit-link"));
    }else if(scene==="discovery"){
      header.append(title(),link("shop","← Shop interior","scene-link exit-link"));
    }else if (scene === "shop") {
      header.append(title(), link("storefront", "← Back outside", "scene-link exit-link"));
    } else if (scene === "brew") {
      header.append(title(), practiceRecipeFromHash(hash)==="hearing"?link("shop", "← Shop interior", "scene-link exit-link"):link("book","← Recipe book","scene-link exit-link"));
    } else if(scene==="book"){
      const back=link("storefront",bookOrigin==="#shop"?"← Shop interior":sceneFromHash(bookOrigin)==="brew"?"← Return to brew":"← Back outside","scene-link exit-link");
      back.href=bookOrigin;header.append(title(),back);
    } else if (scene === "academy") {
      header.append(title(), link("storefront", "← Outside the Academy", "scene-link exit-link"));
    } else if (scene === "lesson") {
      const id = academyEncounterFromHash(window.location.hash);
      const lesson = id && getAcademyEncounter(id);
      const returnLink = link("academy", "← Academy scrolls", "scene-link exit-link");
      if (lesson) returnLink.href = academyRankHref(academyRankOf(lesson));
      header.append(title(), returnLink);
    } else {
      header.append(text("p", "tagline", preview.tagline));
    }
    if(scene==="discovery"||scene==="generated"||scene==="campaign"){
      const loading=text("p","message","Opening Pip’s journal…");panel.append(header,loading);
      void import("./discovery-ui.ts").then(module=>{
        if(window.location.hash!==hash||!root.contains(panel))return;
        loading.replaceWith(scene==="campaign"?module.buildCampaignScene():scene==="generated"?module.buildGeneratedScene():module.buildDiscoveryScene());
        if(restoreFocus)panel.querySelector<HTMLElement>(prior==="generated"&&scene==="discovery"?'[data-testid="generated-entry"]':".discovery-heading")?.focus({preventScroll:true});
      }).catch(()=>{loading.textContent=scene==="campaign"?"The campaign could not open. Return to the shop and try again.":"The discovery workshop could not open. Return to the shop and try again.";});
    }else if (scene === "brew") {
      const id=practiceRecipeFromHash(hash)??"hearing";
      const bench = buildBrewScene(() => practiceSession(id), (next) => { practiceSessions.set(id,next); });
      panel.append(header, bench);
    }else if(scene==="book"){
      const active=practiceRecipeFromHash(bookOrigin);
      panel.append(header,buildRecipeBookScene(active??undefined,id=>practiceRecipeHref(id)));
    } else if (scene === "academy") {
      panel.append(header, buildAcademyScene(academyProgress, academyRankFromHash(window.location.hash)));
    } else if (scene === "lesson") {
      const id = academyEncounterFromHash(window.location.hash);
      if (!id) throw new Error("Invalid Academy lesson route.");
      lastAcademyId = id;
      const bench = buildBrewScene(() => currentAcademySession(id),
        (next) => updateAcademySession(id, next));
      panel.append(header, bench);
    } else {
      panel.append(header, scene === "shop" ? shop() : storefront(),
        text("p", "message", preview.message));
    }
    root.replaceChildren(panel);
    if (restoreFocus) {
      const target = prior==="campaign"&&scene==="shop"?root.querySelector<HTMLElement>(".campaign-entry"):
        prior==="discovery"&&scene==="shop"?root.querySelector<HTMLElement>(".discovery-entry"):
        prior==="book"&&scene==="brew"&&hash===bookOrigin ? root.querySelector<HTMLElement>('[data-brew-id="book"]') :
        prior==="book"&&scene==="shop" ? root.querySelector<HTMLElement>(".recipe-entry") :
        prior==="book"&&scene==="storefront" ? root.querySelector<HTMLElement>(".recipe-sign") :
        scene==="book" ? root.querySelector<HTMLElement>(".recipe-book-heading") : scene === "academy" ?
        (lastAcademyId ? root.querySelector<HTMLAnchorElement>(
          '.academy-card[data-academy-id="' + lastAcademyId + '"]') : null) ??
          root.querySelector<HTMLAnchorElement>(".academy-card") :
        root.querySelector<HTMLAnchorElement>(".scene-link");
      target?.focus({ preventScroll: true });
    }
    previousHash=hash;
  }
  render(false);
  window.addEventListener("hashchange", () => render(true));
}
