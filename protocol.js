// WebHID RGB transport for AULA F87 PRO.
// Protocol details used here: Feature Report ID 0x06, 519-byte frame,
// signature 5A A5, command 0x08 and 384 RGB payload bytes (128 RGB slots).
export const REPORT_ID = 0x06;
export const FRAME_LENGTH = 519;
export const RGB_COMMAND = 0x08;
export const RGB_OFFSET = 3;
export const RGB_BYTES = 384;
export const SLOT_COUNT = 128;

export function findF87Device(device) {
  const text = `${device.productName || ""} ${device.manufacturerName || ""}`.toLowerCase();
  return text.includes("f87") || text.includes("aula");
}

export function buildRgbFrame(colors) {
  const frame = new Uint8Array(FRAME_LENGTH);
  frame[0] = 0x5A;
  frame[1] = 0xA5;
  frame[2] = RGB_COMMAND;
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const color = colors[slot] || [0, 0, 0];
    const offset = RGB_OFFSET + slot * 3;
    frame[offset] = clampByte(color[0]);
    frame[offset + 1] = clampByte(color[1]);
    frame[offset + 2] = clampByte(color[2]);
  }
  return frame;
}
function clampByte(value) {
  return Math.max(0, Math.min(255, Number(value) || 0));
}
export async function sendRgbFrame(device, frame) {
  if (!device?.opened) throw new Error("Устройство не открыто");
  if (!(frame instanceof Uint8Array) || frame.length !== FRAME_LENGTH) {
    throw new Error(`Неверная длина RGB-пакета: ожидалось ${FRAME_LENGTH} байт`);
  }
  await device.sendFeatureReport(REPORT_ID, frame);
}
