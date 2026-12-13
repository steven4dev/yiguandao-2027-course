// Stub browser environment so the islands module can build its scene in node.
const handler = {
  get(t, k) {
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === 'then') return undefined;
    if (k === Symbol.iterator) return function* () {};
    if (k === 'length') return 0;
    if (k in t) return t[k];
    if (typeof k === 'symbol') return undefined;
    return P();
  },
  set(t, k, v) { t[k] = v; return true; },
  apply() { return P(); },
  construct() { return P(); },
  has() { return true; },
};
export function P() { const f = function () {}; return new Proxy(f, handler); }

const canvasCtx = () => new Proxy({ measureText: () => ({ width: 10 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) }, handler);
function mkEl(tag = 'div') {
  const o = {
    tagName: String(tag).toUpperCase(), style: new Proxy({ setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }, { get: (t, k) => t[k] ?? '', set: (t, k, v) => { t[k] = v; return true; } }),
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    dataset: {}, children: [], childNodes: [], width: 256, height: 256,
    getContext: () => canvasCtx(), addEventListener() {}, removeEventListener() {},
    appendChild: (c) => c, append() {}, prepend() {}, insertAdjacentHTML() {}, remove() {}, setAttribute() {}, getAttribute: () => null, removeAttribute() {}, hasAttribute: () => false,
    querySelector: () => mkEl(), querySelectorAll: () => [], closest: () => null, focus() {}, blur() {}, click() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0 }),
    toDataURL: () => 'data:,', textContent: '', innerHTML: '', value: '', offsetWidth: 100, offsetHeight: 100, clientWidth: 100, clientHeight: 100,
    animate: () => ({ finished: Promise.resolve(), cancel() {} }), scrollIntoView() {}, contains: () => false, cloneNode() { return mkEl(); },
  };
  return new Proxy(o, handler);
}
const doc = new Proxy({
  createElement: (t) => mkEl(t), createElementNS: (n, t) => mkEl(t), getElementById: () => mkEl(), querySelector: () => mkEl(), querySelectorAll: () => [],
  addEventListener() {}, removeEventListener() {}, body: mkEl('body'), documentElement: mkEl('html'), head: mkEl('head'), hidden: false, visibilityState: 'visible', cookie: '', fonts: { ready: Promise.resolve(), load: () => Promise.resolve([]), check: () => true, add() {} },
  createTextNode: () => mkEl(), createDocumentFragment: () => mkEl(),
}, handler);
const g = globalThis;
g.document = doc;
g.window = g;
g.self = g;
g.location = { href: 'https://x.test/islands/', search: '', hash: '', pathname: '/islands/', origin: 'https://x.test', host: 'x.test', hostname: 'x.test', protocol: 'https:', replace() {}, reload() {} };
g.history = { replaceState() {}, pushState() {}, back() {} };
try { Object.defineProperty(g, 'navigator', { value: { userAgent: 'node', language: 'zh-TW', languages: ['zh-TW'], maxTouchPoints: 0, hardwareConcurrency: 4, vibrate() {}, share: undefined, clipboard: { writeText: () => Promise.resolve() }, sendBeacon: () => true, serviceWorker: undefined, onLine: true }, configurable: true }); } catch (e) {}
g.innerWidth = 1280; g.innerHeight = 800; g.devicePixelRatio = 1;
const store = {}; g.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: () => null, length: 0 };
g.sessionStorage = g.localStorage;
g.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {}, removeEventListener() {} });
g.requestAnimationFrame = () => 0; g.cancelAnimationFrame = () => {};
g.addEventListener = () => {}; g.removeEventListener = () => {}; g.dispatchEvent = () => true;
g.fetch = () => Promise.reject(new Error('no net'));
g.Image = class { constructor() { this.width = 1; this.height = 1; } set src(v) { } addEventListener() {} decode() { return Promise.resolve(); } };
g.HTMLCanvasElement = class {}; g.HTMLImageElement = g.Image; g.HTMLElement = class {}; g.Element = class {};
g.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return canvasCtx(); } };
g.AudioContext = function () { return P(); }; g.webkitAudioContext = g.AudioContext; g.Audio = function () { return P(); };
g.ResizeObserver = class { observe() {} disconnect() {} }; g.IntersectionObserver = g.ResizeObserver; g.MutationObserver = g.ResizeObserver;
g.getComputedStyle = () => new Proxy({ getPropertyValue: () => '' }, handler);
g.CSS = { supports: () => false }; g.screen = { width: 1280, height: 800, orientation: { type: 'landscape-primary' } };
g.visualViewport = { width: 1280, height: 800, addEventListener() {} };
g.scrollTo = () => {}; g.alert = () => {}; g.confirm = () => false; g.open = () => null;
g.BroadcastChannel = class { postMessage() {} close() {} addEventListener() {} };
g.speechSynthesis = P(); g.SpeechSynthesisUtterance = function () {};
g.DeviceOrientationEvent = undefined;
g.__FakeRenderer = class {
  constructor() { this.domElement = mkEl('canvas'); this.getDrawingBufferSize = (v) => v.set(1280, 800); this.shadowMap = {}; this.capabilities = { getMaxAnisotropy: () => 1, isWebGL2: true }; this.info = { render: {} }; }
  setPixelRatio() {} setSize() {} render() {} getPixelRatio() { return 1; } getSize(v) { return v.set(1280, 800); } setClearColor() {} compile() {} getContext() { return P(); }
  setRenderTarget() {} getRenderTarget() { return null; } dispose() {} setAnimationLoop() {}
};
const _FR = g.__FakeRenderer; g.__FakeRenderer = function (o) { return new Proxy(new _FR(o), handler); };
g.__Fake = function () { return P(); };
