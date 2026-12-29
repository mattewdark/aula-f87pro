// Редактор поклавишной RGB-подсветки и отправка кадра AULA 0x08.
import { LAYOUT, KB_W, KB_H } from './layout.js';
import { SLOT } from './keycodes.js';
import { $, state, withBusy, banner, log } from './ui.js';
import { t } from './i18n.js';

const colors = Object.create(null);
let active = '#36a7ff', eraser = false, painting = false;
let liveTimer = null, liveBusy = false, livePending = false;
const board = $('drawBoard');
const colorInput = $('drawColor');
const keys = new Map();

function paint(name) {
  if (eraser) delete colors[name]; else colors[name] = active;
  const key = keys.get(name);
  if (key) key.style.background = colors[name] || 'linear-gradient(145deg,#fff,#e9ecea)';
  scheduleLiveSend();
}

// Отправляем обновлённый RGB-кадр с небольшой задержкой, чтобы не слать пакет на каждое движение мыши.
function scheduleLiveSend() {
  if (liveTimer) clearTimeout(liveTimer);
  liveTimer = setTimeout(flushLiveSend, 180);
}

async function flushLiveSend() {
  liveTimer = null;
  if (!state.kb || (!state.demo && !state.canWrite)) return;
  if (liveBusy) { livePending = true; return; }
  liveBusy = true;
  try {
    await state.kb.writeCustomRgb(buildPayload());
  } catch (err) {
    banner('bad', 'draw.liveFailed', { msg: err.message });
  } finally {
    liveBusy = false;
    if (livePending) { livePending = false; scheduleLiveSend(); }
  }
}
function render() {
  board.textContent = '';
  keys.clear();
  for (const [name, x, y, w] of LAYOUT) {
    const k = document.createElement('button');
    k.type = 'button';
    k.className = 'draw-key';
    k.textContent = name;
    k.title = name;
    k.style.left = (x / KB_W * 96 + 2) + '%';
    k.style.top = (y / KB_H * 88 + 5) + '%';
    k.style.width = (w / KB_W * 96) + '%';
    k.style.height = (.78 / KB_H * 88) + '%';
    k.style.background = colors[name] || 'linear-gradient(145deg,#fff,#e9ecea)';
    k.addEventListener('pointerdown', e => {
      painting = true;
      k.setPointerCapture(e.pointerId);
      paint(name);
    });
    k.addEventListener('pointerenter', () => { if (painting) paint(name); });
    k.addEventListener('pointerup', () => { painting = false; });
    board.appendChild(k);
    keys.set(name, k);
  }
}
window.addEventListener('pointerup', () => { painting = false; });
colorInput.addEventListener('input', () => { active = colorInput.value; eraser = false; });
$('drawEraser').onclick = () => { eraser = true; };
$('drawBrush').onclick = () => { eraser = false; };
$('drawFill').onclick = () => { for (const [name] of LAYOUT) colors[name] = active; render(); scheduleLiveSend(); };
$('drawClear').onclick = () => { for (const k of Object.keys(colors)) delete colors[k]; render(); scheduleLiveSend(); };

$('drawSave').onclick = () => {
  const blob = new Blob([JSON.stringify({ format: 'aula-f87pro-drawing', version: 1, colors }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: 'aula-f87pro-drawing.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const load = $('drawLoad');
$('drawLoadBtn').onclick = () => load.click();
load.onchange = async () => {
  const f = load.files?.[0];
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (o.format !== 'aula-f87pro-drawing' || o.version !== 1 || !o.colors || typeof o.colors !== 'object') throw Error(t('draw.invalidFile'));
    for (const [k, v] of Object.entries(o.colors)) {
      if (!keys.has(k) || typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) throw Error(t('draw.invalidColor'));
    }
    for (const k of Object.keys(colors)) delete colors[k];
    Object.assign(colors, o.colors);
    render();
    scheduleLiveSend();
    banner('ok', 'draw.loaded');
  } catch (e) {
    banner('bad', 'draw.loadFailed', { msg: e.message });
  }
  load.value = '';
};

function buildPayload() {
  const payload = new Uint8Array(384); // 128 слотов × RGB
  for (const [name, slot] of Object.entries(SLOT)) {
    if (!Number.isInteger(slot) || slot < 0 || slot > 125) continue;
    const hex = colors[name];
    if (!hex) continue; // пустая клавиша / ластик = RGB 00 00 00
    const r = Number.parseInt(hex.slice(1, 3), 16);
    const g = Number.parseInt(hex.slice(3, 5), 16);
    const b = Number.parseInt(hex.slice(5, 7), 16);
    payload.set([r, g, b], slot * 3);
  }
  payload[382] = 0x5A;
  payload[383] = 0xA5;
  return payload;
}

function saveSendBackup(payload) {
  // У 0x08 нет команды чтения текущего пользовательского кадра. Сохраняем локальную
  // копию отправляемого рисунка до записи, не выдавая её за дамп текущей памяти клавиатуры.
  try {
    const key = 'f87pro.customRgbBackups';
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    list.unshift({ savedAt: new Date().toISOString(), colors: { ...colors }, payload: Array.from(payload) });
    localStorage.setItem(key, JSON.stringify(list.slice(0, 30)));
  } catch (e) {
    log('err', t('draw.backupFailed', { msg: e.message }));
    throw new Error(t('draw.backupFailed', { msg: e.message }));
  }
}

$('drawSend').onclick = async () => {
  if (!state.kb) { banner('warn', 'draw.connectFirst'); return; }
  if (!state.demo && !state.canWrite) { banner('bad', 'bn.readonly'); return; }
  const payload = buildPayload();
  await withBusy(t('draw.sending'), async () => {
    saveSendBackup(payload);
    const result = await state.kb.writeCustomRgb(payload);
    banner('ok', result.demo ? 'draw.demoSent' : 'draw.sent');
  });
};

render();
