/** Shared fixed-queue workbench: isolated PR15 preview or PR16 campaign. */
import "./generated.css";
import { LIBRARY_INGREDIENTS } from "../data/recipe-library.ts";
import { profile, MAX_VOLUME } from "../app/generator.ts";
import type { ShelfPreset } from "../app/generator.ts";
import { acceptedCount, advanceGenerated, currentGeneratedOrder, currentGeneratedTest, restoreGenerated, startGeneratedPreview, visibleGeneratedRecipes, GENERATED_VERSION } from "../app/generated-session.ts";
import type { GeneratedObservation, GeneratedSession } from "../app/generated-session.ts";
import type { VisibleRecipe } from "../app/discovery.ts";
import { isRecord } from "../domain/exact.ts";
import { CAMPAIGN_VERSION, advanceCampaign, campaignClues, earnedDays, newCampaign, restoreCampaign } from "../app/campaign.ts";
import type { Campaign } from "../app/campaign.ts";

const KEY="brew-and-bother.generated-preview.v1";
export const CAMPAIGN_KEY="brew-and-bother.campaign-tab.v1";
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
export function buildGeneratedTrial(sourceEvents:readonly unknown[],sourceError:string,art:Art,campaignMode=false):HTMLElement{
  const scene=el("section","scene discovery-scene generated-scene");scene.setAttribute("aria-label",campaignMode?"Twelve-day potion shop campaign":"Generated customer trial preview");
  if(campaignMode)scene.classList.add("campaign-scene");
  let state:GeneratedSession|null=null,events:readonly unknown[]=[],blocked=sourceError,notice="";
  let campaign:Campaign|null=null;
  let seed="1",day=1,preset:ShelfPreset="standard",tab:"bench"|"queue"|"journal"|"season"="bench";
  let ingredient=LIBRARY_INGREDIENTS[0]!.id,tool="",showRatio=false,folio="";
  if(!blocked){
    try{
      const raw=sessionStorage.getItem(campaignMode?CAMPAIGN_KEY:KEY);
      if(raw!==null&&campaignMode){
        const saved:unknown=JSON.parse(raw),restored=restoreCampaign(saved);
        if(!restored.ok||!isRecord(saved)||!Array.isArray(saved.events))throw Error("Invalid campaign journal");
        campaign=restored.value;state=campaign.trial;events=saved.events;seed=String(campaign.seed);tool=state.workbench.tools[0]!.id;
      }else if(raw!==null){
        const saved:unknown=JSON.parse(raw);
        const restored=restoreGenerated(saved,sourceEvents);
        if(!restored.ok||!isRecord(saved)||!Array.isArray(saved.events))throw Error("Invalid trial journal");
        state=restored.value;events=saved.events;tool=state.workbench.tools[0]!.id;
      }
    }catch{blocked=campaignMode?"This tab’s campaign journal is unavailable or invalid. No season was reset and commits are paused. Academy and previews are unaffected.":"This tab’s generated trial journal is unavailable or invalid. No trial was reset and no credit can be committed. Academy and authored practice are unaffected.";}
  }
  const mast=el("header","discovery-mast generated-mast"),heading=el("h2","discovery-heading",campaignMode?"Open for Business":"Generated Customer Trials");
  heading.tabIndex=-1;
  const words=el("div","discovery-title");words.append(el("p","discovery-kicker",campaignMode?"PR16 · FIRST SEASON":"PR15 · ONE-DAY PREVIEW"),heading);
  const badges=el("div","discovery-badges");badges.dataset.testid="generated-progress";
  mast.append(art("discovery-journal","discovery-cover"),words,badges);
  const nav=el("nav","discovery-tabs");nav.setAttribute("aria-label",campaignMode?"Campaign sections":"Generated trial sections");
  const status=el("p","discovery-status");status.dataset.testid="generated-status";status.tabIndex=-1;status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const content=el("div","generated-content");content.setAttribute("aria-label",campaignMode?"Campaign work area":"Trial work area");
  scene.append(mast,nav,status,content);
  function write(next:GeneratedSession,history:readonly unknown[]):boolean{
    try{sessionStorage.setItem(KEY,JSON.stringify({version:GENERATED_VERSION,config:next.config,events:history}));}
    catch{blocked="Trial storage is unavailable. Commits are paused so stock and credit cannot be duplicated.";render();return false;}
    state=next;events=history;return true;
  }
  function writeCampaign(next:Campaign,history:readonly unknown[]):boolean{
    try{sessionStorage.setItem(CAMPAIGN_KEY,JSON.stringify({version:CAMPAIGN_VERSION,seed:next.seed,events:history}));}
    catch{blocked="Campaign storage is unavailable. Commits are paused; no stock, discovery or credit was changed.";render();return false;}
    campaign=next;state=next.trial;events=history;return true;
  }
  function resetView():void{
    tab="bench";showRatio=false;folio="";content.scrollTop=0;
    tool=state?.workbench.tools[0]?.id??"";ingredient=LIBRARY_INGREDIENTS[0]!.id;
  }
  function campaignCommand(type:string):boolean{
    if(!campaign||blocked)return false;
    const event={type,revision:campaign.revision,confirmed:true},next=advanceCampaign(campaign,event);
    if(!next.ok){notice=next.error.message;render();return false;}
    if(!writeCampaign(next.value,[...events,event]))return false;
    notice="";resetView();render();status.focus({preventScroll:true});return true;
  }
  function beginCampaign():boolean{
    if(blocked)return false;
    const result=newCampaign(seed.trim()===""?NaN:Number(seed));
    if(!result.ok){notice=result.error.message;render();status.focus({preventScroll:true});return false;}
    if(!writeCampaign(result.value,[]))return false;
    notice="";resetView();render();status.focus({preventScroll:true});return true;
  }
  function command(type:string,extra:Record<string,unknown>={}):boolean{
    if(!state||blocked)return false;
    const event={type,revision:state.revision,...extra};
    if(campaignMode){
      if(!campaign)return false;
      const wrapped={type:"brew",revision:campaign.revision,action:event},next=advanceCampaign(campaign,wrapped);
      if(!next.ok){notice=next.error.message;render();return false;}
      if(!writeCampaign(next.value,[...events,wrapped]))return false;
    }else{
      const next=advanceGenerated(state,event);
      if(!next.ok){notice=next.error.message;render();return false;}
      if(!write(next.value,[...events,event]))return false;
    }
    notice="";
    if(type==="next"||type==="skip"){showRatio=false;content.scrollTop=0;}
    render();return true;
  }
  function confirmAction(label:string,message:string,action:()=>boolean):void{
    const trigger=document.activeElement,dialog=el("dialog","discovery-dialog");
    const title=el("h3","",label);title.id="generated-confirm-title";dialog.setAttribute("aria-labelledby",title.id);
    dialog.append(title,el("p","",message));
    const controls=el("div","discovery-actions"),cancel=btn("Cancel","generated-cancel",()=>dialog.close());
    controls.append(cancel,btn(label,"generated-confirm",()=>{dialog.close();if(action())status.focus({preventScroll:true});},!!blocked));
    dialog.append(controls);scene.append(dialog);
    dialog.addEventListener("close",()=>{dialog.remove();if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
    dialog.showModal();cancel.focus();
  }
  function confirm(label:string,message:string,type:string):void{
    confirmAction(label,message,()=>command(type,{confirmed:true}));
  }
  function seasonConfirm(label:string,message:string,type:string):void{
    confirmAction(label,message,()=>campaignCommand(type));
  }
  function canClose(s:GeneratedSession):boolean{
    return s.phase==="finished"||(acceptedCount(s)>=s.generated.quota&&s.workbench.mixture.totalTicks===0);
  }
  function closeButton(s:GeneratedSession):HTMLButtonElement{
    return btn("Close shop","campaign-close",()=>seasonConfirm("Close shop",s.phase==="finished"?
      "Record the completed queue and see the closing report.":"Your quota is reached. Close now and leave the remaining requests unserved?","close"),!!blocked||!canClose(s));
  }
  function seedControl():HTMLLabelElement{
    const field=el("input","discovery-select");field.type="number";field.min="0";field.max="4294967295";field.step="1";field.value=seed;field.dataset.testid="campaign-seed";
    field.disabled=!!blocked;field.addEventListener("input",()=>{seed=field.value;});return labelled("Season seed (whole number)",field);
  }
  function campaignSetup():HTMLElement{
    const panel=el("section","discovery-leaf generated-setup campaign-leaf campaign-setup");
    panel.append(el("p","discovery-kicker","YOUR FIRST SEASON"),el("h3","","Open your potion shop"),
      el("p","","Twelve days of exact brewing: meet quotas, discover effects and unlock harder requests. No timer or money pressure."),
      seedControl(),el("p","discovery-small","Reload safely in this tab. Closing it may lose progress. Persistent saves come later."),
      btn("Start season","campaign-start",beginCampaign,!!blocked));return panel;
  }
  function seasonProgress(c:Campaign):HTMLElement{
    const track=el("ol","campaign-track");track.setAttribute("aria-label","Twelve-day progress");track.dataset.testid="campaign-rewards";
    for(let d=1;d<=12;d++){
      const done=c.reports.some(r=>r.day===d&&r.success),current=d===c.trial.config.day&&c.phase!=="complete";
      const cell=el("li",done?"earned":current?"current":"",String(d)+(done?" ✓":""));cell.setAttribute("aria-label","Day "+d+(done?", earned seal":current?", current":", locked"));track.append(cell);
    }
    return track;
  }
  function briefing(c:Campaign,pages:readonly VisibleRecipe[]):HTMLElement{
    const s=c.trial,day=s.config.day,panel=el("section","discovery-leaf generated-setup campaign-leaf");panel.dataset.testid="campaign-briefing";
    panel.append(el("p","discovery-kicker","MORNING BRIEFING · ATTEMPT "+c.attempt),el("h3","","Day "+day+" of 12"),
      seasonProgress(c),el("p","","Serve "+s.generated.quota+" of "+s.generated.orders.length+" fixed requests using exact ratios and volumes."),
      el("p","discovery-small",day>=7?"Measuring tools: whole 2 mL and 3 mL measures.":"Measuring tools: whole 1 mL and 2 mL measures."),
      el("p","discovery-small",c.attempt===1?"The shelf is stocked for the day. Pip can test one optional brew.":"The original shelf and queue are restored. Learned recipes and any used Pip test are retained."));
    const clues=campaignClues(day);
    if(clues.length){
      const note=el("div","campaign-note");note.dataset.testid="campaign-clues";
      note.append(el("strong","","Trusted recipe notes"));
      for(const id of clues){const page=pages.find(p=>p.id===id);if(page)note.append(el("p","",page.label+" · "+page.parts.map(p=>p.parts).join(" : ")+" · "+page.parts.map(p=>name(p.ingredientId)).join(" : ")));}
      panel.append(note);
    }
    if(c.attempt>1){const prior=c.reports.at(-1);if(prior)panel.append(el("p","campaign-note","Previous attempt: "+prior.accepted+" / "+prior.quota+" accepted. No seal earned."));}
    panel.append(btn("Open shop","campaign-open",()=>campaignCommand("open"),!!blocked));
    return panel;
  }
  function closing(c:Campaign,pages:readonly VisibleRecipe[]):HTMLElement{
    const r=c.reports.at(-1)!,panel=el("section","discovery-leaf generated-setup campaign-leaf campaign-closing");panel.dataset.testid="campaign-closing";
    panel.append(el("p","discovery-kicker","CLOSING REPORT · DAY "+r.day+" · ATTEMPT "+r.attempt),
      el("h3","",r.success?"Daily quota achieved!":"Daily quota not reached"),seasonProgress(c));
    const details=el("div","campaign-summary-details"),actions=el("div","campaign-summary-actions");
    details.append(el("strong","campaign-credit",r.accepted+" / "+r.quota+" accepted"),
      el("p","",r.incorrect+" incorrect · "+r.passed+" passed · "+r.unserved+" unserved"),
      el("p","",r.tested?"Pip’s daily test used (no order credit).":"Pip’s daily test unused."),
      el("p","",r.discoveries.length?"Observed or mastered on this day: "+r.discoveries.map(id=>recipeName(id,pages)).join(", "):"No new observations today."));
    if(r.success)actions.append(el("p","campaign-note","Day seal earned. "+earnedDays(c)+" of 12 seals collected."),
      btn(r.day===12?"Finish season":"Prepare next day","campaign-advance",()=>seasonConfirm(r.day===12?"Finish season":"Prepare next day",r.day===12?"Record the final season summary.":"Restock the shelf, retain discoveries and prepare a new fixed queue. Pip’s daily test renews.","advance"),!!blocked));
    else actions.append(el("p","campaign-note","Replay restores the original shelf and queue. Learned recipes and any used Pip test stay recorded."),
      btn("Replay this day","campaign-retry",()=>seasonConfirm("Replay this day","Restore the original queue and shelf; keep your discoveries and any used Pip test. The failed attempt remains in the ledger.","retry"),!!blocked));
    panel.append(details,actions);return panel;
  }
  function seasonOverview(c:Campaign,complete=false):HTMLElement{
    const panel=el("section","discovery-leaf generated-setup campaign-leaf");panel.dataset.testid=complete?"campaign-complete":"campaign-overview";
    panel.append(el("p","discovery-kicker",complete?"SEASON COMPLETE":"SEASON LEDGER"),
      el("h3","",complete?"Twelve days of peculiar potions!":"Your season"),seasonProgress(c),
      el("strong","campaign-credit",earnedDays(c)+" / 12 day seals"),
      el("p","",c.reports.filter(r=>r.success).reduce((n,r)=>n+r.accepted,0)+" accepted orders on successful days · "+c.reports.filter(r=>!r.success).length+" failed attempt(s)."));
    const history=el("ol","generated-order-list");history.dataset.testid="campaign-history";
    for(const r of c.reports){const row=el("li","generated-order-row");row.append(el("strong","","Day "+r.day+" · attempt "+r.attempt),el("span","",r.accepted+" / "+r.quota+" · "+(r.success?"Seal earned":"Retry needed")));history.append(row);}
    panel.append(history);
    if(complete)panel.append(el("p","campaign-note","First season complete. Your Academy progress and standalone previews are separate."));
    else if(c.phase==="active")panel.append(closeButton(c.trial));
    panel.append(seedControl(),btn("Start a new season","campaign-replace",()=>confirmAction("Replace this season","This replaces the current tab’s campaign, including its discoveries, day seals and reports. Academy and previews remain unchanged.",beginCampaign),!!blocked));
    return panel;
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
      if(campaignMode){const panel=el("section","discovery-leaf generated-finish");panel.dataset.testid="generated-finished";panel.append(el("h3","","Customer queue complete"),el("p","",acceptedCount(s)+" accepted of "+s.generated.quota+" required."),closeButton(s));return panel;}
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
    if(campaignMode)request.append(closeButton(s));
    const shelf=el("section","discovery-shelf generated-shelf");shelf.setAttribute("aria-label","Finite ingredient shelf");
    shelf.append(el("h3","","Ingredient shelf"),el("p","discovery-small",campaignMode?"Stock lasts all day. Discarding does not refill jars.":"Stock lasts for the whole trial. Discarding does not refill jars."));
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
      btn("Ask Pip to test","generated-test",()=>confirm("Commit Pip’s test",campaignMode?"Use today’s single free test. The bottle and its stock are consumed; no order credit is awarded.":"Use the single free test for this fixed trial. The bottle and its stock are consumed; no order credit is awarded.","test"),s.phase!=="bottled"||s.testRecord!==null||!!blocked),
      btn("Serve customer","generated-serve",()=>confirm("Serve this bottle","This commits the actual mixture to the current request. Correct effect and exact volume are both required.","serve"),s.phase!=="bottled"||!!blocked),
      btn("Discard / clear","generated-discard",()=>confirm("Clear this brew","The cauldron is emptied. Ingredients are not returned to the shelf, and Pip’s test remains used if already committed.","discard"),total===0||served||!!blocked));
    work.append(controls);
    if(s.phase==="resolved"&&last?.orderId===order.id)work.append(resultCard(last,pages));
    const tested=currentGeneratedTest(s);
    if(tested){const saved=el("p","discovery-test-note","Pip’s saved test: "+recipeName(tested.recipeId,pages)+" · "+tested.mixture.totalTicks+" mL. Test used.");saved.dataset.testid="generated-saved-test";work.append(saved);}
    work.append(served?btn("Call next customer","generated-next",()=>command("next",{confirmed:true}),!!blocked):
      btn("Pass this request","generated-skip",()=>confirm("Pass this request",campaignMode?"No credit will be earned. Passing does not reduce today’s fixed quota.":"No credit will be earned for this request. Passing does not reduce the fixed trial quota.","skip"),s.phase!=="measuring"||total!==0||!!blocked));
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
    left.append(el("h3","",campaignMode?"Campaign recipe journal":"Trial ratio folios"),el("p","discovery-small",campaignMode?"Trusted recipe notes and actual discoveries carried through this season.":"Knowledge snapshot at generation, plus actual observations in this isolated trial."));
    const select=el("select","discovery-select");select.dataset.testid="generated-folio";
    for(const page of pages)select.append(option(page.id,page.label));
    const chosen=pages.find(p=>p.id===folio)??pages[0]!;folio=chosen.id;select.value=folio;select.addEventListener("change",()=>{folio=select.value;render();});
    left.append(labelled("Known/clued or observed recipe",select),el("h3","",chosen.label),el("p","discovery-ratio",chosen.parts.map(p=>p.parts).join(" : ")));
    const parts=el("ol","discovery-parts");
    for(const part of chosen.parts){const i=LIBRARY_INGREDIENTS.find(x=>x.id===part.ingredientId)!;const row=el("li");row.append(art(i.illustration),el("span","",i.label),el("strong","",part.parts+" "+(part.parts===1?"part":"parts")));parts.append(row);}
    left.append(parts);
    if(chosen.illustration&&chosen.description)left.append(art(chosen.illustration,"discovery-folio-art",chosen.description),el("p","",chosen.description));
    else left.append(el("p","discovery-sealed","Effect illustration sealed until observed."));
    right.append(el("h3","",campaignMode?"Season observations":"Committed observations"));
    const records=campaignMode&&campaign?campaign.observations.map(x=>({observation:x.observation,label:"Day "+x.day+" · attempt "+x.attempt})):s.records.map(observation=>({observation,label:""}));
    if(!records.length)right.append(el("p","","Nothing recorded yet."));
    else{const list=el("ol","discovery-records");list.dataset.testid=campaignMode?"campaign-observations":"generated-observations";
      for(const record of records){const o=record.observation,row=el("li");if(record.label)row.append(el("p","discovery-small",record.label));
        row.append(el("strong","",recipeName(o.recipeId,pages)),el("p","",verdict(o)),el("p","",composition(o)));list.append(row);}right.append(list);}
    grid.append(left,right);return grid;
  }
  function render():void{
    const focused=document.activeElement instanceof HTMLElement?document.activeElement.dataset.testid:undefined;
    if(campaignMode&&campaign&&campaign.phase!=="active"){
      const pages=visibleGeneratedRecipes(campaign.trial);
      badges.replaceChildren(el("strong","","Day "+campaign.trial.config.day+"/12 · "+earnedDays(campaign)+(earnedDays(campaign)===1?" seal":" seals")),el("span","",campaign.trial.testRecord===null?"Pip test available":"Pip test used"));
      nav.hidden=true;content.replaceChildren(campaign.phase==="briefing"?briefing(campaign,pages):campaign.phase==="closing"?closing(campaign,pages):seasonOverview(campaign,true));
    }else if(state){
      badges.replaceChildren(el("strong","",(campaignMode?"Day "+state.config.day+"/12":"Day profile "+state.config.day)+" · "+acceptedCount(state)+"/"+state.generated.quota+" accepted"),el("span","",state.testRecord===null?"Pip test available":"Pip test used"));
      const keys:readonly ("bench"|"queue"|"journal"|"season")[]=campaignMode?["bench","queue","journal","season"]:["bench","queue","journal"];
      const buttons=keys.map((key,i)=>{const b=btn(["Workbench","Queue","Journal","Season"][i]!,"generated-tab-"+key,()=>{tab=key;content.scrollTop=0;render();});b.setAttribute("aria-pressed",String(key===tab));return b;});
      nav.replaceChildren(...buttons);nav.hidden=false;
      const pages=visibleGeneratedRecipes(state);
      content.replaceChildren(tab==="bench"?bench(state,pages):tab==="queue"?queue(state,pages):tab==="season"&&campaign?seasonOverview(campaign):journal(state,pages));
    }else{badges.replaceChildren(el("strong","",campaignMode?"No season started":"No trial started"));nav.hidden=true;content.replaceChildren(campaignMode?campaignSetup():setup());}
    status.replaceChildren(el("span","generated-notice",blocked||notice||(campaignMode?(campaign?.phase==="active"?"Fixed daily queue · finite stock":campaign?.phase==="closing"?"Shop closed · review today’s results":campaign?.phase==="complete"?"Season complete":campaign?"Read the briefing before opening.":"Start a new twelve-day season."):(state?(state.generated.fallback?"Validated authored fallback · ":"Seeded fixed queue · ")+"Finite stock · no campaign.":"Select a day profile and generate once."))));
    if(state&&tab==="bench"&&(!campaignMode||campaign?.phase==="active")){
      const order=currentGeneratedOrder(state);
      if(order){const live=el("strong","generated-live","Brew "+state.workbench.mixture.totalTicks+" mL · request "+order.requestedTotalTicks+" mL");live.dataset.testid="generated-live-volume";status.append(live);}
    }
    if(focused){const target=Array.from(scene.querySelectorAll<HTMLElement>("[data-testid]")).find(node=>node.dataset.testid===focused);if(target&&!(target instanceof HTMLButtonElement&&target.disabled))target.focus({preventScroll:true});else status.focus({preventScroll:true});}
  }
  render();return scene;
}
