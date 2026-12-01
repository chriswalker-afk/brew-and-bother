/** Read-only public recipe folios. Only the public projection is imported;
 * Academy order leaves and future campaign discoveries never enter this UI. */
import { knownPracticeRecipe, publicIngredient, publicRecipePages } from "../data/recipe-library.ts";
import type { LibraryRecipe } from "../data/recipe-library.ts";

function element<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",value?:string):HTMLElementTagNameMap[K]{
  const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;
}
function image(asset:string,cls="",alt=""):HTMLImageElement{
  const el=element("img",cls);el.src=import.meta.env.BASE_URL+"art/"+asset+".svg";el.alt=alt;el.draggable=false;return el;
}
function option(value:string,label:string):HTMLOptionElement{
  const el=element("option","",label);el.value=value;return el;
}
function button(label:string,id:string):HTMLButtonElement{
  const el=element("button","wood-button",label);el.type="button";el.dataset.testid=id;return el;
}
export function buildRecipeBookScene(initialId:string|undefined,practiceHref:(id:string)=>string):HTMLElement{
  const scene=element("section","scene recipe-book-scene");
  scene.setAttribute("aria-label","Illustrated practice recipe book");
  const mast=element("header","recipe-book-mast");
  const title=element("div","recipe-book-title");
  const heading=element("h2","recipe-book-heading","The Peculiar Recipe Book");
  heading.tabIndex=-1;
  title.append(element("p","recipe-book-kicker","PIP’S FIELD NOTES · PRACTICE EDITION"),heading);
  mast.append(image("recipe-tome","recipe-tome-art"),title,element("p","recipe-book-subtitle","Known practice recipes · no campaign discoveries"));
  const tome=element("div","recipe-tome");
  const navigation=element("nav","recipe-navigation");
  navigation.setAttribute("aria-label","Recipe pages and filters");
  const filterLabel=element("label","recipe-filter-label","Filter recipes");
  filterLabel.htmlFor="recipe-filter";
  const filter=element("select","recipe-select");
  filter.id="recipe-filter";filter.dataset.testid="recipe-filter";
  for(const [v,t] of [["0","All known recipes"],["2","Two-part recipes"],["3","Three-part recipes"],["4","Four-part recipes"]])filter.append(option(v!,t!));
  const filterField=element("div","recipe-field");filterField.append(filterLabel,filter);
  const recipeLabel=element("label","recipe-filter-label","Choose a page");
  recipeLabel.htmlFor="recipe-page";
  const chooser=element("select","recipe-select");
  chooser.id="recipe-page";chooser.dataset.testid="recipe-page";
  const chooseField=element("div","recipe-field");chooseField.append(recipeLabel,chooser);
  const prev=button("← Previous","recipe-previous"),next=button("Next →","recipe-next");
  const paging=element("div","recipe-paging");paging.append(prev,next);
  navigation.append(filterField,chooseField,paging);
  const spread=element("div","recipe-spread");
  const left=element("article","recipe-leaf recipe-illustrated-leaf");
  const right=element("article","recipe-leaf recipe-ingredient-leaf");
  const status=element("p","recipe-page-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.dataset.testid="recipe-page-status";
  const footer=element("footer","recipe-book-footer");
  footer.append(status,element("p","recipe-book-scope","Practice reference only · Academy order leaves stay separate."));
  spread.append(left,right);tome.append(navigation,spread,footer);scene.append(mast,tome);
  let pages=publicRecipePages();
  let current=knownPracticeRecipe(initialId)?.id??pages[0]!.id;
  function updateChoices():void{
    chooser.replaceChildren(...pages.map(r=>option(r.id,r.label)));
    chooser.value=current;
  }
  function show():void{
    const recipe:LibraryRecipe=pages.find(r=>r.id===current)??pages[0]!;
    current=recipe.id;
    const index=pages.findIndex(r=>r.id===current);
    chooser.value=current;prev.disabled=index===0;next.disabled=index===pages.length-1;
    if(document.activeElement===prev&&prev.disabled||document.activeElement===next&&next.disabled)chooser.focus({preventScroll:true});
    const name=element("h3","recipe-name",recipe.label);name.id="recipe-folio-title";
    name.dataset.testid="recipe-title";
    const illustration=image(recipe.illustration,"recipe-effect-illustration",recipe.label+": "+recipe.description);
    illustration.dataset.testid="recipe-effect-illustration";
    left.replaceChildren(element("p","recipe-leaf-kicker","ILLUSTRATED EFFECT"),name,illustration,element("p","recipe-effect-description",recipe.description));
    const ingredients=element("ol","recipe-ingredient-list");
    ingredients.setAttribute("aria-label","Ingredients in ratio order");
    for(const p of recipe.parts){
      const source=publicIngredient(p.ingredientId)!;
      const li=element("li","recipe-ingredient");
      li.append(image(source.illustration,"recipe-ingredient-art"),element("span","recipe-ingredient-name",source.label),
        element("span","recipe-part-number",p.parts+" "+(p.parts===1?"part":"parts")));
      ingredients.append(li);
    }
    const ratio=element("p","recipe-ratio",recipe.parts.map(p=>p.parts).join(" : "));
    ratio.dataset.testid="recipe-ratio";ratio.setAttribute("aria-label","Ordered ratio "+recipe.parts.map(p=>p.parts).join(" to "));
    const sample=element("div","recipe-practice-slip");
    sample.append(element("p","recipe-practice-total","Practice order · "+recipe.practiceTotal+" mL total"));
    const open=element("a","scene-link recipe-practice-link","Practise "+recipe.label);
    open.href=practiceHref(recipe.id);
    open.dataset.testid="recipe-practice-link";
    sample.append(open);
    right.replaceChildren(element("p","recipe-leaf-kicker","MIX BY EXACT PARTS"),ratio,ingredients,
      element("p","recipe-unit-note","All ingredients are fictional liquid essences measured in mL."),sample);
    status.textContent="Page "+(index+1)+" of "+pages.length+" · "+recipe.label;
    spread.setAttribute("aria-labelledby","recipe-folio-title");
    spread.setAttribute("role","region");
  }
  filter.addEventListener("change",()=>{
    const selected=Number(filter.value);
    pages=publicRecipePages(selected===2||selected===3||selected===4?selected:0);
    if(!pages.some(r=>r.id===current))current=pages[0]!.id;
    updateChoices();show();
  });
  chooser.addEventListener("change",()=>{if(pages.some(r=>r.id===chooser.value)){current=chooser.value;show();}});
  prev.addEventListener("click",()=>{const index=pages.findIndex(r=>r.id===current);if(index>0){current=pages[index-1]!.id;show();}});
  next.addEventListener("click",()=>{const index=pages.findIndex(r=>r.id===current);if(index<pages.length-1){current=pages[index+1]!.id;show();}});
  updateChoices();show();return scene;
}
