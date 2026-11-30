import { preview } from "../app/preview.ts";

function text<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  value: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

/** PR00 is deliberately not interactive; no fake menus or gameplay. */
export function renderShell(root: HTMLElement): void {
  const panel = document.createElement("article");
  panel.className = "preview";
  panel.setAttribute("aria-labelledby", "game-title");
  const icon = document.createElement("img");
  icon.className = "emblem";
  icon.alt = "";
  icon.width = 64;
  icon.height = 64;
  icon.src = import.meta.env.BASE_URL + "favicon.svg";
  const heading = text("h1", "title", preview.title);
  heading.id = "game-title";
  panel.append(
    text("p", "status", preview.status),
    icon,
    heading,
    text("p", "subtitle", preview.subtitle),
    text("p", "tagline", preview.tagline),
    text("p", "message", preview.message),
    text("p", "next", preview.next),
  );
  root.replaceChildren(panel);
}
