/* 同心島・薪火相傳｜連線（主畫面 ScreenNet、手機搖桿 PadNet）
   - 配對伺服器 coop-room（Cloudflare）：主畫面開一場拿 4 位數場次碼，手機掃 QR 加入
   - 同一個 Wi-Fi：手機和主畫面用 WebRTC 直連，按鍵直接傳過去（幾乎沒有延遲）
   - 直連不上（各自用行動網路、網路擋住）：自動改走伺服器轉送，玩家不用選
   - 手機只送「哪幾顆鍵按著」（4 個位元）＋流水號，變了就送、沒變每 0.15 秒補送一次 */

export const SERVER = 'https://coop-room.yiguandao2027.workers.dev';
export const serverBase = (qs) => {
  const q = String((qs && qs.get('mp')) || '').replace(/\/+$/, '');
  return /^(https:\/\/[a-z0-9-]+\.yiguandao2027\.workers\.dev|http:\/\/(localhost|127\.0\.0\.1):\d{2,5})$/.test(q) ? q : SERVER;   // ?mp= 只接受自己的伺服器或本機測試
};
const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const wsUrl = (base, code) => base.replace(/^http/, 'ws') + '/api/room/' + code + '/ws';
const hasRTC = () => typeof RTCPeerConnection === 'function';
const P2P_WAIT = 7000;   // 這麼久還沒直連就先走伺服器（直連之後接上就自動換過去）

function socket(url, { onOpen, onMsg, onClose }) {
  let ws = null, dead = false, tries = 0, pingT = 0;
  const open = () => {
    if (dead) return;
    ws = new WebSocket(url);
    ws.onopen = () => { tries = 0; clearInterval(pingT); pingT = setInterval(() => send({ t: 'ping' }), 20000); onOpen && onOpen(); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } onMsg && onMsg(m); };
    ws.onclose = (e) => { clearInterval(pingT); if (dead) return; onClose && onClose(e.code); if ([4001, 4002, 4003, 4004, 4009].includes(e.code)) return; tries++; setTimeout(open, Math.min(8000, 400 * 2 ** Math.min(tries, 4))); };
    ws.onerror = () => {};
  };
  const send = (o) => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
  open();
  return { send, close() { dead = true; clearInterval(pingT); try { ws && ws.close(); } catch (e) {} }, get ready() { return !!ws && ws.readyState === 1; } };
}

/* ───────── 主畫面 ───────── */
export function createScreenNet({ base, onReady, onSeat, onKey, onAct, onLink, onError } = {}) {
  const peers = new Map();   // seat → { pc, dc, link, n }
  let code = '', sk = '', sock = null;
  const N = { get code() { return code; }, peers, links: () => [...peers.entries()].map(([s, p]) => [s, p.link]) };
  const setLink = (s, link) => { const p = peers.get(s); if (!p || p.link === link) return; p.link = link; onLink && onLink(s, link); };
  const peer = (s) => { if (!peers.has(s)) peers.set(s, { pc: null, dc: null, link: 'ws', n: -1 }); return peers.get(s); };
  const gotKey = (s, b, n, via) => {
    const p = peer(s);
    if (n <= p.n && p.n - n < 1000) return;   // 舊的（直連和伺服器兩條路都送時，只收新的）
    p.n = n; onKey && onKey(s, b & 15, via);
  };
  function closePeer(s) { const p = peers.get(s); if (!p) return; try { p.dc && p.dc.close(); } catch (e) {} try { p.pc && p.pc.close(); } catch (e) {} p.pc = null; p.dc = null; setLink(s, 'ws'); }
  async function onSig(s, d) {
    if (!hasRTC() || !d) return;
    const p = peer(s);
    try {
      if (d.sdp && d.sdp.type === 'offer') {
        closePeer(s);
        const pc = p.pc = new RTCPeerConnection({ iceServers: ICE });
        pc.onicecandidate = (e) => { if (e.candidate) sock.send({ t: 'sig', s, d: { ice: e.candidate } }); };
        pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState) && p.pc === pc) setLink(s, 'ws'); };
        pc.ondatachannel = (e) => {
          const dc = p.dc = e.channel;
          dc.onopen = () => setLink(s, 'p2p');
          dc.onclose = () => { if (p.dc === dc) setLink(s, 'ws'); };
          dc.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (x) { return; } if (m.t === 'k') gotKey(s, m.b, m.n, 'p2p'); else if (m.t === 'act') onAct && onAct(s, String(m.v || '')); };
        };
        await pc.setRemoteDescription(d.sdp);
        const ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
        sock.send({ t: 'sig', s, d: { sdp: pc.localDescription } });
      } else if (d.ice && p.pc) { await p.pc.addIceCandidate(d.ice).catch(() => {}); }
    } catch (e) { setLink(s, 'ws'); }
  }
  N.toPad = (s, m) => {   // 主畫面 → 手機（直連優先）
    if (s !== 'all') { const p = peers.get(s); if (p && p.dc && p.dc.readyState === 'open') { try { p.dc.send(JSON.stringify({ t: 'msg', m })); return; } catch (e) {} } }
    else { for (const [k, p] of peers) if (!(p.dc && p.dc.readyState === 'open')) { sock && sock.send({ t: 'to', s: k, m }); } else { try { p.dc.send(JSON.stringify({ t: 'msg', m })); } catch (e) {} } return; }
    sock && sock.send({ t: 'to', s, m });
  };
  N.kick = (s) => sock && sock.send({ t: 'kick', s });
  N.start = async () => {
    // 同一台重新整理：25 分鐘內接回原本那一場（手機不用重掃）
    let saved = null; try { saved = JSON.parse(localStorage.getItem('coop-trial-screen') || 'null'); } catch (e) {}
    if (saved && saved.code && saved.sk && Date.now() - saved.t < 25 * 60 * 1000) {
      const r = await fetch(base + '/api/room/' + saved.code).then((x) => x.json()).catch(() => null);
      if (r && r.ok) { code = saved.code; sk = saved.sk; }
    }
    if (!code) {
      const r = await fetch(base + '/api/screen', { method: 'POST' });
      if (!r.ok) throw new Error('server ' + r.status);
      const j = await r.json(); code = j.code; sk = j.sk;
    }
    try { localStorage.setItem('coop-trial-screen', JSON.stringify({ code, sk, t: Date.now() })); } catch (e) {}
    sock = socket(wsUrl(base, code), {
      onOpen: () => sock.send({ t: 'screen', sk }),
      onMsg: (m) => {
        if (m.t === 'hello') { onReady && onReady(code, m.seats || []); try { localStorage.setItem('coop-trial-screen', JSON.stringify({ code, sk, t: Date.now() })); } catch (e) {} }
        else if (m.t === 'join') { peer(m.s).n = -1; onSeat && onSeat('join', m.s, m.name); }
        else if (m.t === 'off') { closePeer(m.s); onSeat && onSeat('off', m.s); }
        else if (m.t === 'leave') { closePeer(m.s); peers.delete(m.s); onSeat && onSeat('leave', m.s); }
        else if (m.t === 'k') gotKey(m.s, m.b, m.n, 'ws');
        else if (m.t === 'sig') onSig(m.s, m.d);
        else if (m.t === 'act') onAct && onAct(m.s, String(m.v || ''));
        else if (m.t === 'error') { if (m.code === 'bad_key') { try { localStorage.removeItem('coop-trial-screen'); } catch (e) {} } onError && onError(m.code); }
      },
    });
    return code;
  };
  N.newRoom = () => { try { localStorage.removeItem('coop-trial-screen'); } catch (e) {} sock && sock.close(); for (const s of [...peers.keys()]) closePeer(s); peers.clear(); code = ''; sk = ''; return N.start(); };
  return N;
}

/* ───────── 手機搖桿 ───────── */
export function createPadNet({ base, code, name, onHello, onMsg, onLink, onScreen, onError } = {}) {
  const KEY = 'coop-pad-' + code;
  let pid = ''; try { pid = localStorage.getItem(KEY) || ''; } catch (e) {}
  let seat = -1, bits = 0, n = 0, pc = null, dc = null, link = 'connecting', p2pT = 0, beatT = 0, sock = null;
  const setLink = (l) => { if (link === l) return; link = l; onLink && onLink(l); };
  const P = { get seat() { return seat; }, get link() { return link; } };
  function sendKeys() {
    n = (n + 1) % 1e9; const m = { t: 'k', b: bits, n };
    let viaDc = false;
    if (dc && dc.readyState === 'open') { try { dc.send(JSON.stringify(m)); viaDc = true; } catch (e) {} }
    if (!viaDc || n % 8 === 0) sock && sock.send(m);   // 直連時每 8 次也走一次伺服器，萬一直連卡住主畫面還收得到
  }
  function stopP2P() { try { dc && dc.close(); } catch (e) {} try { pc && pc.close(); } catch (e) {} pc = null; dc = null; }
  async function startP2P() {
    if (!hasRTC()) { setLink('ws'); return; }
    stopP2P(); clearTimeout(p2pT);
    p2pT = setTimeout(() => { if (link !== 'p2p') setLink('ws'); }, P2P_WAIT);
    try {
      pc = new RTCPeerConnection({ iceServers: ICE });
      const my = pc;
      dc = pc.createDataChannel('k', { ordered: false, maxRetransmits: 0 });
      dc.onopen = () => { if (pc === my) { setLink('p2p'); sendKeys(); } };
      dc.onclose = () => { if (pc === my) setLink('ws'); };
      dc.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (x) { return; } if (m.t === 'msg') onMsg && onMsg(m.m); };
      pc.onicecandidate = (e) => { if (e.candidate) sock.send({ t: 'sig', d: { ice: e.candidate } }); };
      pc.onconnectionstatechange = () => { if (['failed', 'disconnected', 'closed'].includes(my.connectionState) && pc === my) setLink('ws'); };
      const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      sock.send({ t: 'sig', d: { sdp: pc.localDescription } });
    } catch (e) { setLink('ws'); }
  }
  async function onSig(d) {
    if (!pc || !d) return;
    try { if (d.sdp && d.sdp.type === 'answer') await pc.setRemoteDescription(d.sdp); else if (d.ice) await pc.addIceCandidate(d.ice).catch(() => {}); } catch (e) {}
  }
  sock = socket(wsUrl(base, code), {
    onOpen: () => sock.send({ t: 'pad', pid, name }),
    onMsg: (m) => {
      if (m.t === 'hello') { pid = m.pid; seat = m.seat; try { localStorage.setItem(KEY, pid); } catch (e) {} onHello && onHello(m); if (m.screen) startP2P(); else setLink('ws'); }
      else if (m.t === 'screen') { onScreen && onScreen(m.on); if (m.on) startP2P(); else { stopP2P(); setLink('ws'); } }
      else if (m.t === 'sig') onSig(m.d);
      else if (m.t === 'msg') onMsg && onMsg(m.m);
      else if (m.t === 'error') onError && onError(m.code);
    },
    onClose: () => { if (link !== 'p2p') setLink('connecting'); },
  });
  beatT = setInterval(() => { if (seat >= 0) sendKeys(); }, 150);
  P.setKeys = (b) => { b &= 15; if (b === bits) return; bits = b; if (seat >= 0) sendKeys(); };
  P.act = (v) => { const m = { t: 'act', v }; if (dc && dc.readyState === 'open') { try { dc.send(JSON.stringify(m)); return; } catch (e) {} } sock.send(m); };
  P.rename = (nm) => sock.send({ t: 'name', name: nm });
  P.leave = () => { sock.send({ t: 'bye' }); try { localStorage.removeItem(KEY); } catch (e) {} P.close(); };
  P.close = () => { clearInterval(beatT); clearTimeout(p2pT); stopP2P(); sock.close(); };
  return P;
}
