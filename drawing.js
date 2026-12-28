const KEY_COUNT = 87;
const WIDE_KEYS = new Set([12,25,38,51,64,76]);
const SPACE_KEY = 35;

export function createDrawingGrid(root, options = {}) {
  const colors = Array(KEY_COUNT).fill("#000000");
  const elements = [];
  let tool = "brush";
  let pointerDown = false;
  let lastIndex = -1;

  root.innerHTML = "";
  for (let i=0;i<KEY_COUNT;i++) {
    const el=document.createElement("button");
    el.type="button";
    el.className="draw-key";
    if(i===SPACE_KEY)el.classList.add("space");
    else if(WIDE_KEYS.has(i))el.classList.add("wide");
    el.setAttribute("aria-label",`Клавиша ${i+1}`);
    el.addEventListener("pointerdown",e=>{e.preventDefault();pointerDown=true;paint(i);});
    el.addEventListener("pointerenter",()=>{if(pointerDown)paint(i);});
    el.addEventListener("pointerup",()=>{pointerDown=false;});
    el.addEventListener("pointercancel",()=>{pointerDown=false;});
    root.append(el);elements.push(el);
  }
  window.addEventListener("pointerup",()=>{pointerDown=false;});
  function paint(index) {
    if(index===lastIndex && tool==="fill")return;
    lastIndex=index;
    if(tool==="brush") colors[index]=options.getColor?.() || "#8b5cf6";
    if(tool==="eraser") colors[index]="#000000";
    if(tool==="fill") colors.fill(options.getColor?.() || "#8b5cf6");
    refresh();
    options.onChange?.(colors);
  }
  function refresh(){elements.forEach((el,i)=>{el.style.background=colors[i]==="#000000"?"#202938":colors[i];el.style.boxShadow=colors[i]==="#000000"?"none":`0 0 12px ${colors[i]}77`;});}
  return {colors,elements,setTool(value){tool=value;lastIndex=-1;},refresh};
}
export function getDrawingColors(drawing) {
  // The protocol's 128 RGB slots are populated by the first 87 visible keys.
  return Array.from({length:128},(_,i)=>{
    if(i>=KEY_COUNT)return [0,0,0];
    const hex=drawing.colors[i].replace("#","");
    return [parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16)];
  });
}
export function setDrawingColor(drawing,index,color){if(index<0||index>=KEY_COUNT)return;drawing.colors[index]=color;drawing.refresh();}
export function clearDrawing(drawing){drawing.colors.fill("#000000");drawing.refresh();}
export function exportDrawing(drawing){
  const blob=new Blob([JSON.stringify({format:"aula-f87-rgb-v1",colors:drawing.colors},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="aula-f87-drawing.json";a.click();URL.revokeObjectURL(url);
}
export async function importDrawing(drawing,file){
  const data=JSON.parse(await file.text());
  if(!Array.isArray(data.colors)||data.colors.length!==KEY_COUNT||!data.colors.every(c=>/^#[0-9a-fA-F]{6}$/.test(c)))throw new Error("Файл не похож на сохранённый рисунок AULA F87.");
  drawing.colors.splice(0,KEY_COUNT,...data.colors);drawing.refresh();
}
