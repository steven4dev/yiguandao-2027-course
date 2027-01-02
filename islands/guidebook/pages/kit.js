/* 每一頁共用的小零件 */
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
/* 用 | 分段：一段不拆開，換行只會換在段落之間 */
export const nb = (s) => s.replace(/([一-龥])\|(\d)/g, '$1\u00a0|$2').split('|').map((x) => `<span class="nb">${x}</span>`).join('');
/* 圖：每張兩種寬度，書用 book（書頁上的寬度）、手機用 strip 挑 */
export const pic = (name, ws, book, strip, alt, cls = '') => `<img${cls ? ` class="${cls}"` : ''} src="img/${name}-${ws[0]}.webp" srcset="${ws.map((w) => `img/${name}-${w}.webp ${w}w`).join(', ')}" sizes="${strip}" data-w="${book}" alt="${alt}" draggable="false">`;
export const isle = (k, alt, book = 180, strip = '46vw') => pic('i-' + k, [420, 840], book, strip, alt);
export const go = (id, label, cls = '') => `<button class="jump ${cls}" data-page="${id}">${label}</button>`;
export const folio = (o, name) => `<p class="folio ${o.no % 2 ? 'l' : 'r'}">${o.no % 2 ? `${String(o.no + 1).padStart(2, '0')}　${name}` : `${name}　${String(o.no + 1).padStart(2, '0')}`}</p>`;
export const page = (o, cls, name, html) => el(`<article class="page pg ${cls}" aria-label="${name}">${html}${folio(o, name)}</article>`);
export const pageNo = (o, id) => String(o.pages.findIndex((p) => p.id === id) + 1).padStart(2, '0');
export const tips = (list, title = '小編密技') => `<section class="tips"><h3>${title}</h3><ul>${list.map(([b, s]) => `<li><b>${b}</b>${nb(s)}</li>`).join('')}</ul></section>`;
export const stars = (n) => `<span class="stars"><em>${'★'.repeat(n)}</em>${'★'.repeat(5 - n)}</span>`;

const dots = (g, k) => g.dots.map(([x, y, on = 0], i) => k === undefined || on === k ? `<i style="left:${x}%;top:${y}%">${i + 1}</i>` : '').join('');
/* 遊戲島左頁：大圖、手機畫面和編號、操作、難度、馬上玩、下面一條。pads＝手機橫著拿的遊戲，放兩支橫的手機 */
export const gameL = (o, g) => page(o, `gl ${g.key}`, g.name, `
  <div class="hero">${pic('h-' + (g.hero || g.key), [660, 1320], 620, '100vw', g.heroAlt)}<header><p class="where">${g.where}</p><h2 style="--n:${g.name.length}">${g.name}</h2><p class="motto"><span>${g.motto}</span></p></header></div>
  ${g.pads ? `<figure class="shot wide">${g.pads.map((alt, k) => `<div class="ph">${pic(`p-${g.key}-${k}`, [480, 800], 236, '190px', alt)}${dots(g, k)}</div>`).join('')}</figure>` : `<figure class="shot"><div class="ph">${pic('p-' + g.key, [424, 640], 200, '150px', g.shotAlt)}${dots(g)}</div></figure>`}
  <div class="intro"><p class="lead">${nb(g.lead)}</p><ol class="keys">${g.keys.map(([b, s]) => `<li><b>${b}</b><span>${nb(s)}</span></li>`).join('')}</ol>
    ${g.stars ? `<div class="rate" role="img" aria-label="難度 五顆星裡的 ${g.stars} 顆"><b>難度</b>${stars(g.stars)}</div><p class="why">${nb(g.why)}</p>` : `<p class="why">${nb(g.why)}</p>`}
    <a class="play" href="${g.href}">${g.btn || '馬上玩'}</a></div>
  <section class="band"><h3>${g.bandT}</h3>${g.band}</section>`);
export const gameR = (o, g, html) => page(o, `gr ${g.key}`, `${g.name}攻略`, html);
