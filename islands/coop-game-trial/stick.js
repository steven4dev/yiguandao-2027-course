// 觸控按鍵共用（手機搖桿 pad.html 和「用這台螢幕玩」都用這一份）
// 12/24 Steven：「搖桿配置可以參考傳說對決或荒野大亂鬥之類的配置」
// 只參考手遊的配置邏輯（左手浮動搖桿、右手大鍵＋旁邊弧形排的動作鍵），樣子照石板小鎮風原創。
// 這款遊戲只有左右走：
// - 左半邊任何地方按下去就是搖桿中心，往左右推超過「死區」才算走；推太遠中心會跟著手指走（隨時往回拉一點就能換方向）
// - 手指很快往反方向撥（0.14 秒內 14 像素）就立刻換方向，不必拉回中心再過去；慢慢拉回中心就是停
// - 一隻手指在搖桿、另一隻手指按跳或動作，可以同時（邊走邊跳）
import { BTN } from './coop.js';
export const STICK = { dead: 8, radius: 28, flip: 14, flipMs: 140 };

export function createTouchPad({ root, zone, base, knob, keys, onBits, onPress, onStick, keyPad = 16, isEnabled = () => true }) {
  const ptr = new Map();   // pointerId → { kind: 'stick'|'key', ... }
  let bits = 0;
  const hitKey = (x, y) => { for (const k of keys) { const r = k.el.getBoundingClientRect(); if (x >= r.left - keyPad && x <= r.right + keyPad && y >= r.top - keyPad && y <= r.bottom + keyPad) return k; } return null; };
  const inZone = (x, y) => { const r = zone.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const rootBox = () => root.getBoundingClientRect();
  function place(s) {   // 搖桿底座和握把畫在手指下面
    const rb = rootBox();
    if (base) { base.style.left = (s.ox - rb.left) + 'px'; base.style.top = (s.oy - rb.top) + 'px'; base.classList.add('on'); }
    if (knob) { const d = Math.max(-STICK.radius, Math.min(STICK.radius, s.x - s.ox)); knob.style.left = (s.ox + d - rb.left) + 'px'; knob.style.top = (s.oy - rb.top) + 'px'; knob.classList.add('on'); knob.classList.toggle('l', s.dir < 0); knob.classList.toggle('r', s.dir > 0); }
  }
  function stickMove(s, x, y, t) {
    s.x = x; s.hist.push([t, x]); while (s.hist.length > 2 && t - s.hist[0][0] > STICK.flipMs) s.hist.shift();
    let dx = x - s.ox;
    if (dx > STICK.radius) { s.ox = x - STICK.radius; dx = STICK.radius; } else if (dx < -STICK.radius) { s.ox = x + STICK.radius; dx = -STICK.radius; }
    const xs = s.hist.map((h) => h[1]), back = s.dir > 0 ? x - Math.max(...xs) : x - Math.min(...xs);   // 最近 0.14 秒內從最遠的地方往回撥了多少
    let dir = dx > STICK.dead ? 1 : dx < -STICK.dead ? -1 : (s.dir !== 0 && Math.sign(dx) === s.dir && Math.abs(dx) > STICK.dead * 0.5 ? s.dir : 0);
    if (s.dir > 0 && back <= -STICK.flip && dir >= 0) { dir = -1; s.ox = x + STICK.dead + 2; s.hist = [[t, x]]; }
    else if (s.dir < 0 && back >= STICK.flip && dir <= 0) { dir = 1; s.ox = x - STICK.dead - 2; s.hist = [[t, x]]; }
    s.dir = dir; place(s);
  }
  function refresh() {
    let b = 0, stick = null;
    for (const s of ptr.values()) { if (s.kind === 'stick') { stick = s; if (s.dir < 0) b |= s.L; else if (s.dir > 0) b |= s.R; } else if (s.key) b |= s.key.b; }
    if (!stick) { base && base.classList.remove('on'); knob && knob.classList.remove('on', 'l', 'r'); }
    onStick && onStick(!!stick, stick ? stick.dir : 0);
    for (const k of keys) k.el.classList.toggle('down', !!(b & k.b));
    if (b !== bits) { for (const k of keys) if ((b & k.b) && !(bits & k.b)) onPress && onPress(k); const was = bits; bits = b; onBits(b, was); }
  }
  root.addEventListener('pointerdown', (e) => {
    if (!isEnabled(e)) return;
    const k = hitKey(e.clientX, e.clientY);
    if (k) ptr.set(e.pointerId, { kind: 'key', key: k });
    else if (inZone(e.clientX, e.clientY) && ![...ptr.values()].some((s) => s.kind === 'stick')) { const s = { kind: 'stick', ox: e.clientX, oy: e.clientY, x: e.clientX, dir: 0, hist: [[e.timeStamp || 0, e.clientX]], L: BTN.L, R: BTN.R }; ptr.set(e.pointerId, s); place(s); onPress && onPress({ stick: true }); }
    else return;
    try { root.setPointerCapture(e.pointerId); } catch (x) {}
    refresh(); e.preventDefault();
  });
  root.addEventListener('pointermove', (e) => {
    const s = ptr.get(e.pointerId); if (!s) return;
    if (s.kind === 'stick') stickMove(s, e.clientX, e.clientY, e.timeStamp || 0);
    else { const k = hitKey(e.clientX, e.clientY); if (k) s.key = k; }   // 跳和動作之間滑過去也算；滑出去不放開（大拇指常滑偏）
    refresh();
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; refresh(); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  return { clear() { ptr.clear(); refresh(); }, get bits() { return bits; }, _ptr: ptr };
}
