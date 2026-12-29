// 3D-поворот оставлен только у декоративной клавиатуры на главной вкладке.
// В разделах «Клавиши» и «Рисование» макеты остаются плоскими и не перехватывают клики.
const el = document.querySelector('.kbbody');
if (el) {
  let down = false, moved = false, startX = 0, startY = 0, baseX = 22, baseY = 0, pointerId = null;
  const keyboard = el;
  const apply = () => { keyboard.style.transform = `perspective(1200px) rotateX(${baseX}deg) rotateY(${baseY}deg) rotateZ(-7deg)`; };
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('input,select,a,button')) return;
    down = true; moved = false; pointerId = e.pointerId;
    startX = e.clientX; startY = e.clientY;
  });
  el.addEventListener('pointermove', e => {
    if (!down || e.pointerId !== pointerId) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > 5) { moved = true; el.classList.add('is-rotating'); }
    if (!moved) return;
    baseY = Math.max(-48, Math.min(48, dx * .42));
    baseX = Math.max(-12, Math.min(58, 22 - dy * .34));
    apply();
  });
  const stop = e => {
    if (!down || (e?.pointerId != null && e.pointerId !== pointerId)) return;
    down = false; pointerId = null; el.classList.remove('is-rotating');
  };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('lostpointercapture', stop);
  apply();
}
