/** PR15: separate, fixed-queue generated trial preview. */
import "./generated.css";
import { LIBRARY_INGREDIENTS } from "../data/recipe-library.ts";
import { profile, MAX_VOLUME } from "../app/generator.ts";
import type { ShelfPreset } from "../app/generator.ts";
import { acceptedCount, advanceGenerated, currentGeneratedOrder, currentGeneratedTest, restoreGenerated, startGeneratedPreview, visibleGeneratedRecipes, GENERATED_VERSION } from "../app/generated-session.ts";
import type { GeneratedObservation, GeneratedSession } from "../app/generated-session.ts";
import type { VisibleRecipe } from "../app/discovery.ts";
import { isRecord } from "../domain/exact.ts";

const KEY="brew-and-bother.generated-preview.v1";
type Art=(asset:string,cls?:string,alt?:string)=>HTMLImageElement;
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",value?:string):HTMLElementTagNameMap[K]{
  const node=document.createElement(tag);node.className=cls;if(value!==undefined)node.textContent=value;return node;
}
function btn(label:string,id:string,action:()=>void,disabled=false):HTMLButtonElement{
  const b=el("button","discovery-button",label);b.type="button";b.dataset.testid=id;b.disabled=disabled;b.addEventListener("click",action);return b;
}
function name(id:string):string{return LIBRARY_INGREDIENTS.find(i=>i.id===id)?.label??"Unknown ingredient";}
function verdict(o:GeneratedObservation):string{
  if(o.method==="test")return "Pip’s test recorded · no order credit";
  if(o.verdict?.orderAccepted)return "Order accepted · exact ratio and volume";
  if(o.verdict?.reason==="wrong-volume")return "Correct effect, wrong serving volume ("+o.verdict.actualTotalTicks+" of "+o.verdict.expectedTotalTicks+" mL).";
  if(o.verdict?.reason==="alternate-effect")return "A different effect appeared · no order credit";
  return "Unidentified effect · no order credit";
}
function composition(o:GeneratedObservation):string{
  return o.mixture.components.map(c=>name(c.ingredientId)+" "+c.ticks+" mL").join(" · ")+" · "+o.mixture.totalTicks+" mL total";
}
function recipeName(id:string|null,pages:readonly VisibleRecipe[]):string{
  return pages.find(p=>p.id===id)?.label??"Unidentified mixture";
}
function option(value:string,label:string):HTMLOptionElement{const o=el("option","",label);o.value=value;return o;}
function labelled(text:string,input:HTMLInputElement|HTMLSelectElement):HTMLLabelElement{
  const l=el("label","generated-field");l.append(el("span","",text),input);return l;
}
function toolName(id:string):string{return id==="dropper"?"Dropper":id==="scoop"?"Scoop":"Press";}
export function buildGeneratedTrial(sourceEvents:readonly unknown[],sourceError:string,art:Art):HTMLElement{
  const scene=el("section","scene discovery-scene generated-scene");scene.setAttribute("aria-label","Generated customer trial preview");
  let state:GeneratedSession|null=null,events:readonly unknown[]=[],blocked=sourceError,notice="";
  let seed="1",day=1,preset:ShelfPreset="standard",tab:"bench"|"queue"|"journal"="bench";
  let ingredient=LIBRARY_INGREDIENTS[0]!.id,tool="",showRatio=false,folio="";
  if(!blocked){
    try{
      const raw=sessionStorage.getItem(KEY);
      if(raw!==null){
        const saved:unknown=JSON.parse(raw);
        const restored=restoreGenerated(saved,sourceEvents);
        if(!restored.ok||!isRecord(saved)||!Array.isArray(saved.events))throw Error("Invalid trial journal");
        state=restored.value;events=saved.events;tool=state.workbench.tools[0]!.id;
      }
    }catch{blocked="This tab’s generated trial journal is unavailable or invalid. No trial was reset and no credit can be committed. Academy and authored practice are unaffected.";}
  }
  const mast=el("header","discovery-mast generated-mast"),heading=el("h2","discovery-heading","Generated Customer Trials");
  heading.tabIndex=-1;
  const words=el("div","discovery-title");words.append(el("p","discovery-kicker","PR15 · ONE-DAY PREVIEW"),heading);
  const badges=el("div","discovery-badges");badges.dataset.testid="generated-progress";
  mast.append(art("discovery-journal","discovery-cover"),words,badges);
  const nav=el("nav","discovery-tabs");nav.setAttribute("aria-label","Generated trial sections");
  const status=el("p","discovery-status");status.dataset.testid="generated-status";status.tabIndex=-1;status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const content=el("div","generated-content");content.setAttribute("aria-label","Trial work area");
  scene.append(mast,nav,status,content);
  function write(next:GeneratedSession,history:readonly unknown[]):boolean{
    try{sessionStorage.setItem(KEY,JSON.stringify({version:GENERATED_VERSION,config:next.config,events:history}));}
    catch{blocked="Trial storage is unavailable. Commits are paused so stock and credit cannot be duplicated.";render();return false;}
    state=next;events=history;return true;
  }
  function command(type:string,extra:Record<string,unknown>={}):boolean{
    if(!state||blocked)return false;
    const event={type,revision:state.revision,...extra},next=advanceGenerated(state,event);
    if(!next.ok){notice=next.error.message;render();return false;}
    if(!write(next.value,[...events,event]))return false;
    notice="";
    if(type==="next"||type==="skip"){showRatio=false;content.scrollTop=0;}
    render();return true;
  }
  function confirm(label:string,message:string,type:string):void{
    const trigger=document.activeElement,dialog=el("dialog","discovery-dialog");
    const title=el("h3","",label);title.id="generated-confirm-title";dialog.setAttribute("aria-labelledby",title.id);
    dialog.append(title,el("p","",message));
    const controls=el("div","discovery-actions"),cancel=btn("Cancel","generated-cancel",()=>dialog.close());
    controls.append(cancel,btn(label,"generated-confirm",()=>{dialog.close();if(command(type,{confirmed:true}))status.focus({preventScroll:true});},!!blocked));
    dialog.append(controls);scene.append(dialog);
    dialog.addEventListener("close",()=>{dialog.remove();if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
    dialog.showModal();cancel.focus();
  }
  function setup():HTMLElement{
    const panel=el("section","discovery-leaf generated-setup");
    panel.append(el("p","discovery-kicker","PIP’S CUSTOMER LEDGER"),el("h3","","Prepare a fixed trial queue"),
      el("p","","Choose a seed and future day. Requests use only ratios known or clued in the discovery journal. This is a standalone trial, not a campaign save."));
    const seedField=el("input","discovery-select");seedField.type="number";seedField.min="0";seedField.max="4294967295";seedField.step="1";seedField.value=seed;seedField.dataset.testid="generated-seed";
    seedField.addEventListener("input",()=>{seed=seedField.value;});seedField.disabled=!!blocked;
    const dayField=el("select","discovery-select");dayField.dataset.testid="generated-day";
    for(let d=1;d<=12;d++)dayField.append(option(String(d),"Day "+d+" · "+profile(d).count+" / "+profile(d).quota));
    dayField.value=String(day);dayField.disabled=!!blocked;dayField.addEventListener("change",()=>{day=Number(dayField.value);});
    const shelf=el("select","discovery-select");shelf.dataset.testid="generated-preset";
    shelf.append(option("standard","Standard shelf"),option("limited","Limited · fallback"),option("empty","Empty · feasibility"));
    shelf.value=preset;shelf.disabled=!!blocked;shelf.addEventListener("change",()=>{preset=shelf.value as ShelfPreset;});
    const fields=el("div","generated-setup-fields");fields.append(labelled("Seed (whole number)",seedField),labelled("Day (requests / quota)",dayField),labelled("Stock preset",shelf));
    panel.append(fields,el("p","discovery-small","Queue, stock, attempts and Pip test stay fixed in this tab after reload. No rerolls or next-day progression."),
      btn("Generate fixed queue","generated-start",()=>{
        if(blocked)return;
        const n=seed.trim()===""?NaN:Number(seed);
        const result=startGeneratedPreview({seed:n,day,preset,sourceRevision:sourceEvents.length},sourceEvents);
        if(!result.ok){notice=result.error.message;render();status.focus({preventScroll:true});return;}
        if(write(result.value,[])){tool=result.value.workbench.tools[0]!.id;notice="Fixed queue prepared.";render();status.focus({preventScroll:true});}
      },!!blocked));
    return panel;
  }
  function resultCard(o:GeneratedObservation,pages:readonly VisibleRecipe[]):HTMLElement{
    const found=pages.find(p=>p.id===o.recipeId),card=el("article","discovery-result");card.dataset.testid="generated-result";
    card.append(el("p","discovery-kicker",o.method==="test"?"PIP’S COMMITTED TEST":"CUSTOMER REACTION"),el("h3","",recipeName(o.recipeId,pages)),
      art(found?.illustration??"effect-unknown","discovery-result-art",found?.description??"A benign green reaction."),
      el("p","",found?.description??"A harmless green puff. No recipe was identified."),el("p","discovery-verdict",verdict(o)),el("p","discovery-composition",composition(o)));
    return card;
  }
  function bench(s:GeneratedSession,pages:readonly VisibleRecipe[]):HTMLElement{
    const order=currentGeneratedOrder(s);
    if(!order){
      const finished=el("section","discovery-leaf generated-finish");finished.dataset.testid="generated-finished";
      finished.append(el("p","discovery-kicker","FIXED QUEUE COMPLETE"),el("h3","",acceptedCount(s)>=s.generated.quota?"Trial quota reached":"Trial quota not reached"),
        el("p","",acceptedCount(s)+" accepted of "+s.generated.quota+" required. "+s.skipped.length+" passed requests. No campaign progression or rewards are applied."),
        btn("Review queue","generated-review",()=>{tab="queue";content.scrollTop=0;render();}));return finished;
    }
    const grid=el("div","generated-bench"),recipe=pages.find(p=>p.id===order.recipeId)!;
    const request=el("section","discovery-slip generated-request");request.setAttribute("aria-label","Current customer request");
    request.dataset.testid="generated-request";
    request.append(el("p","discovery-kicker",(s.index+1)+" / "+s.generated.orders.length+" · "+(order.route==="quota"?"QUOTA ROUTE":"SURPLUS REQUEST")),
      el("h3","",order.patron),el("p","generated-dialogue","“"+order.request+"”"));
    const target=el("strong","generated-target",recipe.label+" · "+order.requestedTotalTicks+" mL");target.dataset.testid="generated-target";
    request.append(target,el("p","discovery-small","Known/clued ratio · exact total required"),
      btn(showRatio?"Close ratio folio":"Consult known ratio","generated-ratio-toggle",()=>{showRatio=!showRatio;render();}));
    if(showRatio){
      const ratio=el("div","generated-ratio-note");ratio.dataset.testid="generated-ratio";
      ratio.append(el("strong","",recipe.parts.map(p=>p.parts).join(" : ")),el("p","discovery-small",recipe.parts.map(p=>name(p.ingredientId)).join(" : ")));request.append(ratio);
    }
    const shelf=el("section","discovery-shelf generated-shelf");shelf.setAttribute("aria-label","Finite ingredient shelf");
    shelf.append(el("h3","","Ingredient shelf"),el("p","discovery-small","Stock lasts for the whole trial. Discarding does not refill jars."));
    const jars=el("div","discovery-jars");
    for(const i of LIBRARY_INGREDIENTS){
      const available=s.workbench.stock.find(x=>x.ingredientId===i.id)!.availableTicks;
      const b=btn("","generated-ingredient-"+i.id,()=>{ingredient=i.id;render();},s.phase!=="measuring"||available===0||!!blocked);
      b.classList.add("discovery-jar");b.setAttribute("aria-pressed",String(ingredient===i.id));b.setAttribute("aria-label",i.label+", "+available+" mL remaining");
      const amount=el("span","discovery-small",available+" mL"+(available===0?" · empty":""));amount.dataset.testid="generated-stock-"+i.id;
      b.append(art(i.illustration),el("span","discovery-jar-name",i.label),amount);jars.append(b);
    }
    shelf.append(jars);
    const measure=el("div","discovery-measure"),tools=el("div","discovery-actions");
    measure.append(el("h3","","Whole measures"));
    for(const t of s.workbench.tools){
      const b=btn(t.incrementTicks+" mL "+toolName(t.id),"generated-tool-"+t.id,()=>{tool=t.id;render();},s.phase!=="measuring"||!!blocked);
      b.setAttribute("aria-pressed",String(tool===t.id));tools.append(b);
    }
    const selected=s.workbench.tools.find(t=>t.id===tool)??s.workbench.tools[0]!,stock=s.workbench.stock.find(x=>x.ingredientId===ingredient)!.availableTicks;
    const permitted=selected.allowedIngredientIds.length===0||selected.allowedIngredientIds.includes(ingredient);
    const legal=permitted&&stock>=selected.incrementTicks&&s.workbench.mixture.totalTicks+selected.incrementTicks<=MAX_VOLUME;
    measure.append(tools,el("p","discovery-prepared",name(ingredient)+" · "+selected.incrementTicks+" mL"),
      btn("Pour "+selected.incrementTicks+" mL","generated-pour",()=>command("pour",{ingredientId:ingredient,toolId:selected.id,ticks:selected.incrementTicks}),s.phase!=="measuring"||!legal||!!blocked));
    shelf.append(measure);
    const work=el("section","discovery-work generated-work");work.setAttribute("aria-label","Cauldron and serving");
    const cauldron=el("div","discovery-cauldron");
    const total=s.workbench.mixture.totalTicks,count=el("p","discovery-total",total+" mL / 30 mL");count.dataset.testid="generated-total";
    const gauge=el("meter","discovery-gauge");gauge.max=MAX_VOLUME;gauge.value=total;gauge.setAttribute("aria-label","Cauldron volume, "+total+" of 30 mL");
    const mix=el("ul","discovery-mixture");mix.setAttribute("aria-label","Actual mixture");
    for(const part of s.workbench.mixture.components)mix.append(el("li","",name(part.ingredientId)+" · "+part.ticks+" mL"));
    if(total===0)mix.append(el("li","","Empty cauldron"));
    cauldron.append(art(s.phase==="bottled"?"bottling":"cauldron","discovery-cauldron-art"),el("h3","",s.phase==="bottled"?"Sealed bottle":s.phase==="resolved"?"Committed brew":"Cauldron"),count,gauge,mix);work.append(cauldron);
    const last=s.records.at(-1),served=s.phase==="resolved"&&last?.orderId===order.id&&last.method==="serve";
    const controls=el("div","discovery-actions discovery-commit");
    controls.append(btn("Bottle brew","generated-bottle",()=>command("bottle"),s.phase!=="measuring"||total===0||!!blocked),
      btn("Ask Pip to test","generated-test",()=>confirm("Commit Pip’s test","Use the single free test for this fixed trial. The bottle and its stock are consumed; no order credit is awarded.","test"),s.phase!=="bottled"||s.testRecord!==null||!!blocked),
      btn("Serve customer","generated-serve",()=>confirm("Serve this bottle","This commits the actual mixture to the current request. Correct effect and exact volume are both required.","serve"),s.phase!=="bottled"||!!blocked),
      btn("Discard / clear","generated-discard",()=>confirm("Clear this brew","The cauldron is emptied. Ingredients are not returned to the shelf, and Pip’s test remains used if already committed.","discard"),total===0||served||!!blocked));
    work.append(controls);
    if(s.phase==="resolved"&&last?.orderId===order.id)work.append(resultCard(last,pages));
    const tested=currentGeneratedTest(s);
    if(tested){const saved=el("p","discovery-test-note","Pip’s saved test: "+recipeName(tested.recipeId,pages)+" · "+tested.mixture.totalTicks+" mL. Test used.");saved.dataset.testid="generated-saved-test";work.append(saved);}
    work.append(served?btn("Call next customer","generated-next",()=>command("next",{confirmed:true}),!!blocked):
      btn("Pass this request","generated-skip",()=>confirm("Pass this request","No credit will be earned for this request. Passing does not reduce the fixed trial quota.","skip"),s.phase!=="measuring"||total!==0||!!blocked));
    grid.append(request,shelf,work);return grid;
  }
  function queue(s:GeneratedSession,pages:readonly VisibleRecipe[]):HTMLElement{
    const leaf=el("section","discovery-leaf generated-queue");leaf.append(el("h3","","Customer ledger"),el("p","","Seed "+s.config.seed+" · day "+s.config.day+" · "+s.generated.orders.length+" fixed requests · quota "+s.generated.quota));
    const list=el("ol","generated-order-list");list.dataset.testid="generated-queue";
    for(const [i,order] of s.generated.orders.entries()){
      const served=s.records.find(o=>o.orderId===order.id&&o.method==="serve");
      const statusText=served?(served.verdict?.orderAccepted?"Accepted":"Not accepted"):s.skipped.includes(order.id)?"Passed":i===s.index?"Current":"Waiting";
      const row=el("li","generated-order-row");
      row.append(el("strong","",order.patron),el("span","",recipeName(order.recipeId,pages)+" · "+order.requestedTotalTicks+" mL"),
        el("span","discovery-small",(order.route==="quota"?"Quota route":"Surplus")+" · known/clued"),el("span","generated-order-status",statusText));list.append(row);
    }
    leaf.append(list,el("p","discovery-small","The quota route was validated against cumulative stock at generation. Surplus orders are optional; mistakes or extra experiments may exhaust the shelf."));return leaf;
  }
  function journal(s:GeneratedSession,pages:readonly VisibleRecipe[]):HTMLElement{
    const grid=el("div","discovery-book"),left=el("section","discovery-leaf"),right=el("section","discovery-leaf");
    left.append(el("h3","","Trial ratio folios"),el("p","discovery-small","Knowledge snapshot at generation, plus actual observations in this isolated trial."));
    const select=el("select","discovery-select");select.dataset.testid="generated-folio";
    for(const page of pages)select.append(option(page.id,page.label));
    const chosen=pages.find(p=>p.id===folio)??pages[0]!;folio=chosen.id;select.value=folio;select.addEventListener("change",()=>{folio=select.value;render();});
    left.append(labelled("Known/clued or observed recipe",select),el("h3","",chosen.label),el("p","discovery-ratio",chosen.parts.map(p=>p.parts).join(" : ")));
    const parts=el("ol","discovery-parts");
    for(const part of chosen.parts){const i=LIBRARY_INGREDIENTS.find(x=>x.id===part.ingredientId)!;const row=el("li");row.append(art(i.illustration),el("span","",i.label),el("strong","",part.parts+" "+(part.parts===1?"part":"parts")));parts.append(row);}
    left.append(parts);
    if(chosen.illustration&&chosen.description)left.append(art(chosen.illustration,"discovery-folio-art",chosen.description),el("p","",chosen.description));
    else left.append(el("p","discovery-sealed","Effect illustration sealed until observed."));
    right.append(el("h3","","Committed observations"));
    if(!s.records.length)right.append(el("p","","Nothing recorded yet."));
    else{const list=el("ol","discovery-records");for(const o of s.records){const row=el("li");row.append(el("strong","",recipeName(o.recipeId,pages)),el("p","",verdict(o)),el("p","",composition(o)));list.append(row);}right.append(list);}
    grid.append(left,right);return grid;
  }
  function render():void{
    const focused=document.activeElement instanceof HTMLElement?document.activeElement.dataset.testid:undefined;
    if(state){
      badges.replaceChildren(el("strong","","Day profile "+state.config.day+" · "+acceptedCount(state)+"/"+state.generated.quota+" accepted"),el("span","",state.testRecord===null?"Pip test available":"Pip test used"));
      const buttons=(["bench","queue","journal"] as const).map((key,i)=>{const b=btn(["Workbench","Queue","Journal"][i]!,"generated-tab-"+key,()=>{tab=key;content.scrollTop=0;render();});b.setAttribute("aria-pressed",String(key===tab));return b;});
      nav.replaceChildren(...buttons);nav.hidden=false;
      const pages=visibleGeneratedRecipes(state);
      content.replaceChildren(tab==="bench"?bench(state,pages):tab==="queue"?queue(state,pages):journal(state,pages));
    }else{badges.replaceChildren(el("strong","","No trial started"));nav.hidden=true;content.replaceChildren(setup());}
    status.replaceChildren(el("span","generated-notice",blocked||notice||(state?(state.generated.fallback?"Validated authored fallback · ":"Seeded fixed queue · ")+"Finite stock · no campaign.":"Select a day profile and generate once.")));
    if(state&&tab==="bench"){
      const order=currentGeneratedOrder(state);
      if(order){const live=el("strong","generated-live","Brew "+state.workbench.mixture.totalTicks+" mL · request "+order.requestedTotalTicks+" mL");live.dataset.testid="generated-live-volume";status.append(live);}
    }
    if(focused){const target=Array.from(scene.querySelectorAll<HTMLElement>("[data-testid]")).find(node=>node.dataset.testid===focused);if(target&&!(target instanceof HTMLButtonElement&&target.disabled))target.focus({preventScroll:true});else status.focus({preventScroll:true});}
  }
  render();return scene;
}
