import { preview, sceneFromHash, sceneHref } from "../app/preview.ts";
import type { Scene } from "../app/preview.ts";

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

function futureSign(label: string, extra: string): HTMLElement {
  const sign = document.createElement("div");
  sign.className = "future-sign " + extra;
  sign.append(text("strong", "", label), text("span", "", "Coming later"));
  return sign;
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
  scene.append(facade, futureSign("Alchemy Academy", "academy-sign"), futureSign("Recipe book", "recipe-sign"));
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
  wall.append(prop("shelves", "Ingredient shelves", "shelves"), prop("window", "Customer window", "window"), prop("pip-lectern", "Pip & recipe book", "pip"));
  const counter = document.createElement("div");
  counter.className = "counter";
  counter.append(prop("measuring", "Measuring station", "measuring"), prop("cauldron", "Cauldron", "cauldron"), prop("bottling", "Bottles & bell", "bottling"));
  scene.append(wall, counter);
  return scene;
}

/** Real hash navigation for the two preview scenes; no gameplay controls or saves. */
export function renderShell(root: HTMLElement): void {
  function render(restoreFocus: boolean): void {
    const scene = sceneFromHash(window.location.hash);
    const panel = document.createElement("article");
    panel.className = "preview preview-" + scene;
    panel.setAttribute("aria-labelledby", "game-title");
    const header = document.createElement("header");
    header.className = "topline";
    header.append(text("p", "status", preview.status));
    if (scene === "shop") {
      header.append(title(), link("storefront", "← Back outside", "scene-link exit-link"));
    } else {
      header.append(text("p", "tagline", preview.tagline));
    }
    const footer = text("p", "message", preview.message);
    panel.append(header, scene === "shop" ? shop() : storefront(), footer);
    root.replaceChildren(panel);
    if (restoreFocus) {
      root.querySelector<HTMLAnchorElement>(".scene-link")?.focus({ preventScroll: true });
    }
  }
  render(false);
  window.addEventListener("hashchange", () => render(true));
}
