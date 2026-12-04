import "./discovery.css";
import { buildGeneratedTrial } from "./generated-ui.ts";
import { advanceJournal, currentTest, newJournal, restoreJournal, unseenCount, visibleJournal, JOURNAL_VERSION } from "../app/discovery.ts";
import type { DiscoveryJournal, Observation, VisibleRecipe } from "../app/discovery.ts";
import { LIBRARY_INGREDIENTS } from "../data/recipe-library.ts";
import nightArt from "../../assets/reserved-recipes/effect-night-vision.svg?url";
import memoryArt from "../../assets/reserved-recipes/effect-great-memory.svg?url";
import rainArt from "../../assets/reserved-recipes/effect-rainmaker.svg?url";
import luckArt from "../../assets/reserved-recipes/effect-luck.svg?url";

const KEY="brew-and-bother.discovery-preview.v1";
const reservedArt:Readonly<Record<string,string>>=Object.freeze({"effect-night-vision":nightArt,"effect-great-memory":memoryArt,"effect-rainmaker":rainArt,"effect-luck":luckArt});
const levelNames={clue:"Known ratio · effect unobserved",observed:"Observed effect",independent:"Independently brewed"};
function element<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",value?:string):HTMLElementTagNameMap[K]{
  const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;
}
function art(asset:string,cls="",alt=""):HTMLImageElement{
  const img=element("img",cls);img.src=reservedArt[asset]??import.meta.env.BASE_URL+"art/"+asset+".svg";img.alt=alt;img.draggable=false;return img;
}
function ingredientName(id:string):string{return LIBRARY_INGREDIENTS.find(i=>i.id===id)?.label??"Unknown ingredient";}
function button(label:string,id:string,action:()=>void,disabled=false):HTMLButtonElement{
  const b=element("button","discovery-button",label);b.type="button";b.dataset.testid=id;b.disabled=disabled;b.addEventListener("click",action);return b;
}
function load():{state:DiscoveryJournal;events:readonly unknown[];error:string}{
  try{
    const raw=sessionStorage.getItem(KEY);
    if(raw===null)return {state:newJournal(),events:[],error:""};
    const parsed:unknown=JSON.parse(raw);const restored=restoreJournal(parsed);
    if(!restored.ok||typeof parsed!=="object"||parsed===null||!("events" in parsed)||!Array.isArray(parsed.events))throw Error("Invalid journal");
    return {state:restored.value,events:parsed.events,error:""};
  }catch{
    return {state:newJournal(),events:[],error:"This tab’s journal is unavailable or invalid. Experiment commits are paused to protect daily test credit. Academy and practice are unaffected."};
  }
}
function components(o:Observation):string{
  return o.mixture.components.map(c=>ingredientName(c.ingredientId)+" "+c.ticks+" mL").join(" · ");
}
function resultName(o:Observation,pages:readonly VisibleRecipe[]):string{
  return pages.find(r=>r.id===o.recipeId)?.label??"Unidentified mixture";
}
function verdictText(o:Observation):string{
  if(o.method==="test")return "Pip’s daily test · no customer order credit";
  if(o.verdict?.orderAccepted)return "Order accepted · correct recipe and exact volume";
  if(o.verdict?.reason==="wrong-volume")return "Effect identified, but the serving volume was incorrect ("+o.verdict.actualTotalTicks+" of "+o.verdict.expectedTotalTicks+" mL).";
  if(o.verdict?.reason==="alternate-effect")return "A different effect appeared. The requested order was not accepted.";
  return "The requested order was not accepted.";
}
function observationCard(o:Observation,pages:readonly VisibleRecipe[],label:string):HTMLElement{
  const card=element("article","discovery-result");
  const found=pages.find(r=>r.id===o.recipeId);
  card.append(element("p","discovery-kicker",label),element("h3","",resultName(o,pages)),
    art(found?.illustration??"effect-unknown","discovery-result-art",found?.description??"A benign green magical reaction."),
    element("p","",found?.description??"A harmless green puff. No recipe was identified."),
    element("p","discovery-verdict",verdictText(o)),element("p","discovery-composition",components(o)+" · "+o.mixture.totalTicks+" mL total"));
  return card;
}
export function buildDiscoveryScene():HTMLElement{
  const scene=element("section","scene discovery-scene");scene.setAttribute("aria-label","Discovery workshop preview");
  const loaded=load();let state=loaded.state,events=loaded.events,error=loaded.error;
  let tab:"bench"|"journal"="bench",selected=LIBRARY_INGREDIENTS[0]!.id,tool:"dropper"|"scoop"="dropper",pageId="hearing",notice="";
  const head=element("header","discovery-mast");
  const heading=element("h2","discovery-heading","Pip’s Discovery Workshop");heading.tabIndex=-1;
  const headerText=element("div","discovery-title");
  headerText.append(element("p","discovery-kicker","EXPERIMENTAL WING · PREVIEW"),heading);
  const badges=element("div","discovery-badges");
  head.append(art("discovery-journal","discovery-cover"),headerText,badges);
  const nav=element("nav","discovery-tabs");nav.setAttribute("aria-label","Workshop sections");
  const content=element("div","discovery-content");
  const status=element("p","discovery-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.dataset.testid="discovery-status";
  scene.append(head,nav,status,content);
  function command(type:string,extra:Record<string,unknown>={}):boolean{
    if(error)return false;
    const event={type,revision:state.revision,...extra};
    const next=advanceJournal(state,event);
    if(!next.ok){notice=next.error.message;render();return false;}
    const pending=[...events,event];
    try{
      sessionStorage.setItem(KEY,JSON.stringify({version:JOURNAL_VERSION,events:pending}));
    }catch{
      error="This tab cannot safely record an experiment. Changes are paused; practice remains available.";
      render();return false;
    }
    events=pending;state=next.value;notice="";render();return true;
  }
  function confirm(label:string,message:string,type:string,extra:Record<string,unknown>={}):void{
    const trigger=document.activeElement;
    const dialog=element("dialog","discovery-dialog");
    const title=element("h3","",label);title.id="discovery-confirm-title";
    dialog.setAttribute("aria-labelledby",title.id);
    dialog.append(title,element("p","",message));
    const controls=element("div","discovery-actions");
    const cancel=button("Cancel","discovery-cancel",()=>dialog.close());
    const accept=button(label,"discovery-confirm",()=>{
      dialog.close();const committed=command(type,{confirmed:true,...extra});if(committed)scene.querySelector<HTMLElement>('[data-testid="discovery-status"]')?.focus({preventScroll:true});
    });
    controls.append(cancel,accept);dialog.append(controls);scene.append(dialog);
    dialog.addEventListener("close",()=>{dialog.remove();if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
    dialog.showModal();cancel.focus();
  }
  function bench(pages:readonly VisibleRecipe[]):HTMLElement{
    const grid=element("div","discovery-bench");
    const shelf=element("section","discovery-shelf");shelf.setAttribute("aria-label","Ingredient shelf");
    shelf.append(element("h3","","Ingredient shelf"),element("p","discovery-small","Fictional liquid essences · mL"));
    const jars=element("div","discovery-jars");
    for(const ingredient of LIBRARY_INGREDIENTS){
      const available=state.workbench.stock.find(s=>s.ingredientId===ingredient.id)?.availableTicks??0;
      const b=button("","ingredient-"+ingredient.id,()=>{selected=ingredient.id;render();},state.phase!=="measuring"||!!error);
      b.classList.add("discovery-jar");b.setAttribute("aria-pressed",String(selected===ingredient.id));
      b.setAttribute("aria-label",ingredient.label+", "+available+" mL available");
      b.append(art(ingredient.illustration),element("span","discovery-jar-name",ingredient.label),element("span","discovery-small",available+" mL"));
      jars.append(b);
    }
    shelf.append(jars);
    const measure=element("div","discovery-measure");
    const toolButtons=element("div","discovery-actions");
    const one=button("1 mL dropper","discovery-dropper",()=>{tool="dropper";render();},state.phase!=="measuring"||!!error);
    const two=button("2 mL scoop","discovery-scoop",()=>{tool="scoop";render();},state.phase!=="measuring"||!!error);
    one.setAttribute("aria-pressed",String(tool==="dropper"));two.setAttribute("aria-pressed",String(tool==="scoop"));
    toolButtons.append(one,two);
    const ticks=tool==="dropper"?1:2;
    const prepared=element("p","discovery-prepared","Selected: "+ingredientName(selected)+" · "+ticks+" mL");
    prepared.dataset.testid="discovery-measure";
    measure.append(element("h3","","Measuring glass"),toolButtons,prepared,
      button("Pour "+ticks+" mL","discovery-pour",()=>command("pour",{ingredientId:selected,toolId:tool,ticks}),state.phase!=="measuring"||!!error));
    shelf.append(measure);
    const work=element("section","discovery-work");work.setAttribute("aria-label","Cauldron and order");
    const order=pages.find(p=>p.id===state.orderId)!;
    const slip=element("div","discovery-slip");slip.append(element("p","discovery-kicker","AUTHORED TRIAL ORDER"));
    const orderLabel=element("label","","Choose a known recipe");orderLabel.htmlFor="discovery-order";
    const chooser=element("select","discovery-select");chooser.id="discovery-order";chooser.dataset.testid="discovery-order";
    for(const p of pages){const option=element("option","",p.label+" · "+p.requestedTotal+" mL");option.value=p.id;chooser.append(option);}
    chooser.value=order.id;chooser.disabled=state.phase!=="measuring"||state.workbench.mixture.totalTicks!==0||!!error;
    chooser.addEventListener("change",()=>command("order",{recipeId:chooser.value}));
    slip.append(orderLabel,chooser,element("p","discovery-small","Read the journal for the ratio. Serving requires "+order.requestedTotal+" mL exactly."));
    work.append(slip);
    const cauldron=element("div","discovery-cauldron");
    const total=state.workbench.mixture.totalTicks;
    const count=element("p","discovery-total",total+" mL / 30 mL");count.dataset.testid="discovery-total";
    const gauge=element("meter","discovery-gauge");gauge.max=30;gauge.value=total;gauge.setAttribute("aria-label","Cauldron volume, "+total+" of 30 mL");
    const picture=art(state.phase==="bottled"?"bottling":"cauldron","discovery-cauldron-art");
    const mix=element("ul","discovery-mixture");mix.setAttribute("aria-label","Actual mixture");
    for(const part of state.workbench.mixture.components)mix.append(element("li","",ingredientName(part.ingredientId)+" · "+part.ticks+" mL"));
    if(total===0)mix.append(element("li","","Empty cauldron"));
    cauldron.append(picture,element("h3","",state.phase==="bottled"?"Sealed bottle":state.phase==="resolved"?"Committed brew":"Cauldron"),count,gauge,mix);work.append(cauldron);
    const actions=element("div","discovery-actions discovery-commit");
    actions.append(button("Bottle brew","discovery-bottle",()=>command("bottle"),state.phase!=="measuring"||total===0||!!error),
      button("Ask Pip to test","discovery-test",()=>confirm("Commit Pip’s test","This uses today’s one free test and consumes the sealed brew. The effect is only identified after confirmation.","test"),state.phase!=="bottled"||state.testRecord!==null||!!error),
      button("Serve trial order","discovery-serve",()=>confirm("Serve this bottle","The customer will try the committed mixture. A different or unidentified effect may occur; only the exact requested recipe and volume earns order credit.","serve"),state.phase!=="bottled"||!!error),
      button("New empty brew","discovery-new",()=>confirm("Start a new brew","Clear this bench and refill its preview stock. Previously committed journal entries and Pip’s daily test are retained.","new-batch"),total===0&&state.phase==="measuring"||!!error));
    work.append(actions);
    const latest=state.records.at(-1);
    if(state.phase==="resolved"&&latest){const card=observationCard(latest,pages,"LATEST COMMITTED BREW");card.dataset.testid="discovery-reaction";work.append(card);}
    const used=currentTest(state);
    if(used&&latest!==used||used&&state.phase!=="resolved"){
      const note=element("p","discovery-test-note","Pip’s saved result today: "+resultName(used,pages)+" · "+used.mixture.totalTicks+" mL.");note.dataset.testid="discovery-saved-test";work.append(note);
    }
    work.append(button("Begin next preview day","discovery-next-day",()=>confirm("Begin next preview day","Close this trial day and reset only Pip’s daily test allowance. All observations remain in the journal.","next-day"),
      !state.records.some(o=>o.day===state.day)||(state.phase!=="resolved"&&total!==0)||!!error));
    grid.append(shelf,work);return grid;
  }
  function journal(pages:readonly VisibleRecipe[]):HTMLElement{
    const book=element("div","discovery-book");
    const left=element("section","discovery-leaf");left.setAttribute("aria-label","Known recipe folios");
    left.append(element("p","discovery-kicker","SEALED FIELD JOURNAL"),element("h3","","Recipe discoveries"),
      element("p","discovery-small",pages.length+" known ratios · "+unseenCount(state)+" unidentified recipes"));
    const label=element("label","","Choose a known page");label.htmlFor="discovery-page";
    const chooser=element("select","discovery-select");chooser.id="discovery-page";chooser.dataset.testid="discovery-page";
    for(const p of pages){const option=element("option","",p.label);option.value=p.id;chooser.append(option);}
    const recipe=pages.find(r=>r.id===pageId)??pages[0]!;pageId=recipe.id;chooser.value=recipe.id;
    chooser.addEventListener("change",()=>{pageId=chooser.value;render();});
    const level=element("p","discovery-level",levelNames[recipe.level]);level.dataset.testid="discovery-level";
    const ratio=element("p","discovery-ratio",recipe.parts.map(p=>p.parts).join(" : "));ratio.dataset.testid="discovery-ratio";
    const parts=element("ol","discovery-parts");
    for(const p of recipe.parts){const li=element("li","");const i=LIBRARY_INGREDIENTS.find(i=>i.id===p.ingredientId)!;li.append(art(i.illustration),element("span","",i.label),element("strong","",p.parts+" "+(p.parts===1?"part":"parts")));parts.append(li);}
    left.append(label,chooser,level,element("h3","discovery-folio-title",recipe.label),ratio,parts);
    if(recipe.illustration&&recipe.description){const img=art(recipe.illustration,"discovery-folio-art",recipe.description);img.dataset.testid="discovery-folio-art";left.append(img,element("p","",recipe.description));}
    else left.append(element("p","discovery-sealed","◈ Effect illustration sealed until an actual observation."));
    const right=element("section","discovery-leaf");right.setAttribute("aria-label","Experiment history");
    right.append(element("p","discovery-kicker","PIP’S OBSERVATIONS"),element("h3","","Experiment history"));
    if(!state.noteRead)right.append(button("Read courier’s sealed note","discovery-clue",()=>{if(command("note",{noteId:"courier-letter"})){pageId="night-vision";render();}},!!error));
    else right.append(element("p","discovery-small","Courier’s trusted ratio clue recorded."));
    const today=currentTest(state);
    if(today)right.append(observationCard(today,pages,"TODAY’S FREE TEST · USED"));
    else right.append(element("p","discovery-sealed","Pip’s free test is available today."));
    if(!state.records.length)right.append(element("p","","No experiments recorded yet."));
    else {
      const entries=element("ol","discovery-records");
      for(const o of [...state.records].reverse()){const li=element("li","");li.append(element("strong","","Day "+o.day+" · "+(o.method==="test"?"Pip tested":"Customer served")+" · "+resultName(o,pages)),element("p","discovery-composition",components(o)+" · "+o.mixture.totalTicks+" mL"),element("p","discovery-verdict",verdictText(o)));entries.append(li);}
      right.append(entries);
    }
    book.append(left,right);return book;
  }
  function render():void{
    const focused=document.activeElement instanceof HTMLElement?document.activeElement.dataset.testid:undefined;
    const pages=visibleJournal(state);
    badges.replaceChildren(element("strong","","Preview day "+state.day),element("span","",state.testRecord===null?"Pip test available":"Pip test used today"));
    badges.dataset.testid="discovery-day";
    const b=button("Workbench","discovery-bench-tab",()=>{tab="bench";render();});
    const j=button("Discovery journal","discovery-journal-tab",()=>{tab="journal";render();});
    b.setAttribute("aria-pressed",String(tab==="bench"));j.setAttribute("aria-pressed",String(tab==="journal"));const generated=element("a","discovery-button","Generated trials");generated.href="#generated";generated.dataset.testid="generated-entry";
    nav.replaceChildren(b,j,generated);
    status.textContent=error||notice||"Preview only · fixed orders, one daily test, no full campaign. Journal retained within this browser tab.";status.tabIndex=-1;
    content.replaceChildren(tab==="bench"?bench(pages):journal(pages));
    if(focused){const target=Array.from(scene.querySelectorAll<HTMLElement>("[data-testid]")).find(el=>el.dataset.testid===focused);if(target&&!(target instanceof HTMLButtonElement&&target.disabled))target.focus({preventScroll:true});else status.focus({preventScroll:true});}
  }
  render();return scene;
}

/** The generated preview reads a validated historical source snapshot, never mutates it. */
export function buildGeneratedScene():HTMLElement{
  const source=load();return buildGeneratedTrial(source.events,source.error,art);
}

/** Independent campaign; never loads or modifies either standalone preview. */
export function buildCampaignScene():HTMLElement{return buildGeneratedTrial([],"",art,true);}
