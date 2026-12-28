import { buildRgbFrame, sendRgbFrame, findF87Device } from "./protocol.js";
import { createDrawingGrid, getDrawingColors, setDrawingColor, clearDrawing, exportDrawing, importDrawing } from "./drawing.js";

const $ = (id) => document.getElementById(id);
let device = null;
let toastTimer = null;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
function setConnected(connected, name = "") {
  $("connectionBadge").classList.toggle("connected", connected);
  $("connectionText").textContent = connected ? "Подключено" : "Не подключено";
  $("deviceName").textContent = connected ? name : "Не подключено";
  $("deviceStatus").textContent = connected ? "Готово к настройке" : "Ожидание подключения";
}
function hexToRgb(hex) {
  const v = hex.replace("#", "");
  return [parseInt(v.slice(0,2),16), parseInt(v.slice(2,4),16), parseInt(v.slice(4,6),16)];
}
function renderKeyboard(container, color) {
  container.innerHTML = "";
  for (let i=0;i<87;i++) {
    const key=document.createElement("span");
    key.className="preview-key";
    if (i===35) key.classList.add("space");
    else if ([12,25,38,51,64,76].includes(i)) key.classList.add("wide");
    key.style.background=color;
    key.style.boxShadow=`0 4px 0 #05070b,0 0 13px ${color}88`;
    container.append(key);
  }
}
function updateColorPreview() {
  const color=$("colorPicker").value.toUpperCase();
  $("colorHex").textContent=color;
  $("previewColor").textContent=color;
  renderKeyboard($("keyboardPreview"), color);
}
async function connectDevice() {
  if (!("hid" in navigator)) {
    toast("WebHID недоступен. Открой сайт в Chrome или Edge по HTTPS.");
    return;
  }
  try {
    const devices=await navigator.hid.requestDevice({filters:[]});
    if (!devices.length) return;
    const selected=devices.find(findF87Device) || devices[0];
    await selected.open();
    device=selected;
    setConnected(true, selected.productName || "HID-устройство");
    toast("Устройство подключено");
    selected.addEventListener("disconnect", () => {
      if (device===selected) device=null;
      setConnected(false);
      toast("Устройство отключено");
    });
  } catch (error) {
    console.error(error);
    toast(error.name==="NotAllowedError" ? "Подключение отменено." : `Не удалось подключить: ${error.message}`);
  }
}
async function transmit(colors) {
  if (!device || !device.opened) {
    toast("Сначала подключи клавиатуру.");
    return;
  }
  const btn=$("sendDrawing");
  const old=btn.textContent;
  btn.disabled=true;
  btn.textContent="Отправка…";
  try {
    const frame=buildRgbFrame(colors);
    await sendRgbFrame(device, frame);
    toast("RGB-команда отправлена.");
  } catch (error) {
    console.error(error);
    toast(`Ошибка отправки: ${error.message}`);
  } finally {
    btn.disabled=false;
    btn.textContent=old;
  }
}

$("connectBtn").addEventListener("click", connectDevice);
$("heroConnect").addEventListener("click", connectDevice);
$("colorPicker").addEventListener("input", updateColorPreview);
$("brightness").addEventListener("input", e => $("brightnessValue").textContent=`${e.target.value}%`);
document.querySelectorAll("[data-color]").forEach(btn=>btn.addEventListener("click",()=>{
  $("colorPicker").value=btn.dataset.color; updateColorPreview();
}));
$("applyColorBtn").addEventListener("click", async()=>{
  const [r,g,b]=hexToRgb($("colorPicker").value);
  const scale=Number($("brightness").value)/100;
  const rgb=[Math.round(r*scale),Math.round(g*scale),Math.round(b*scale)];
  await transmit(Array.from({length:128},(_,i)=>i<87?rgb:[0,0,0]));
});

document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===tab));
  ["lighting","drawing","about"].forEach(name=>$(`${name}Panel`).classList.toggle("hidden",tab.dataset.tab!==name));
}));
const drawing=createDrawingGrid($("drawingGrid"), {
  onChange: () => {},
  getColor: () => $("drawColor").value
});
document.querySelectorAll("[data-tool]").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll("[data-tool]").forEach(b=>b.classList.toggle("active",b===btn));
  drawing.setTool(btn.dataset.tool);
}));
$("clearDrawing").addEventListener("click",()=>{clearDrawing(drawing);toast("Холст очищен.");});
$("exportDrawing").addEventListener("click",()=>exportDrawing(drawing));
$("importDrawing").addEventListener("change",async e=>{
  const file=e.target.files?.[0]; if(!file)return;
  try{await importDrawing(drawing,file);toast("Рисунок импортирован.");}
  catch(err){toast(`Не удалось импортировать: ${err.message}`);}
  e.target.value="";
});
$("sendDrawing").addEventListener("click",()=>transmit(getDrawingColors(drawing)));
renderKeyboard($("keyboardPreview"),$("colorPicker").value);
for(let i=0;i<52;i++){const k=document.createElement("span");k.className="kb-key";$("heroKeys").append(k);}
