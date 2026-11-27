// Kuvien zoomaus: kahden sormen nipistys, kaksoisnapautus ja vetäminen zoomattuna.
// Käyttö: zoomable(containerElement, { onSwipe }) – kontin sisällä olevaa <img>-elementtiä zoomataan.
// onSwipe(1 | -1) kutsutaan vaakapyyhkäisyllä, kun kuvaa ei ole zoomattu (kuvakaruselli).
export function zoomable(box, { onSwipe } = {}) {
  if (!box || box.dataset.zoom) return;
  box.dataset.zoom = "1";
  box.classList.add("zoombox");
  const pts = new Map();
  let scale = 1, tx = 0, ty = 0, start = null, lastTap = 0, swipe = null;
  const img = () => box.querySelector("img");
  const apply = (anim) => {
    const el = img(); if (!el) return;
    const w = box.clientWidth, h = box.clientHeight;
    const maxX = (w * (scale - 1)) / 2, maxY = (h * (scale - 1)) / 2;
    tx = Math.max(-maxX, Math.min(maxX, tx)); ty = Math.max(-maxY, Math.min(maxY, ty));
    el.style.transition = anim ? "transform .2s ease-out" : "none";
    el.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    box.classList.toggle("zoomed", scale > 1.01);
  };
  const reset = () => { scale = 1; tx = ty = 0; apply(true); };
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  box.addEventListener("pointerdown", (e) => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    swipe = pts.size === 1 && scale <= 1.01 ? { x: e.clientX, y: e.clientY } : null;
    if (pts.size === 2) { start = { d: dist(), s: scale, m: mid(), tx, ty }; box.setPointerCapture?.(e.pointerId); }
    else if (pts.size === 1) {
      start = { x: e.clientX, y: e.clientY, tx, ty, s: scale };
      const now = Date.now();
      if (now - lastTap < 300) { // kaksoisnapautus
        if (scale > 1.01) reset();
        else { const r = box.getBoundingClientRect(); scale = 2.5; tx = (r.width / 2 - (e.clientX - r.left)) * 1.5; ty = (r.height / 2 - (e.clientY - r.top)) * 1.5; apply(true); }
        lastTap = 0;
      } else lastTap = now;
    }
  });
  box.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && start && start.d) {
      e.preventDefault();
      scale = Math.max(1, Math.min(5, (start.s * dist()) / start.d));
      const m = mid();
      tx = start.tx + (m.x - start.m.x); ty = start.ty + (m.y - start.m.y);
      apply(false);
    } else if (pts.size === 1 && scale > 1.01 && start && start.x !== undefined) {
      e.preventDefault();
      tx = start.tx + (e.clientX - start.x); ty = start.ty + (e.clientY - start.y);
      apply(false);
    }
  });
  const end = (e) => {
    if (swipe && onSwipe && e.type === "pointerup" && pts.size === 1 && scale <= 1.01) {
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) { lastTap = 0; onSwipe(dx < 0 ? 1 : -1); }
    }
    if (pts.size !== 1) swipe = null;
    pts.delete(e.pointerId);
    if (pts.size === 1) { const [p] = [...pts.values()]; start = { x: p.x, y: p.y, tx, ty, s: scale }; }
    else if (!pts.size) { start = null; if (scale < 1.05) reset(); }
  };
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);
  box.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") end(e); });
  box.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); scale = Math.max(1, Math.min(5, scale * (e.deltaY < 0 ? 1.1 : 0.9))); apply(false); }, { passive: false });
  // uusi kuva samassa kontissa -> nollaa
  new MutationObserver(() => { scale = 1; tx = ty = 0; const el = img(); if (el) el.style.transform = ""; box.classList.remove("zoomed"); }).observe(box, { childList: true });
}
