import "./ui/styles.css";
import { renderShell } from "./ui/shell.ts";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("Missing application root");
renderShell(app);
