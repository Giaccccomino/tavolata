'use strict';
/* Tavolata — client */
const CFG = window.TAVOLATA_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
let pid = store.get('tav_pid');
if (!pid) { pid = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('tav_pid', pid); }

const GAMES = {
  briscola: { t: 'Briscola', min: 2, max: 5, d: 'A 2, a 3, a 4 in coppia o a 5 (chiamata).' },
  scopa: { t: 'Scopa', min: 2, max: 4, d: 'A 2, a 3 o a 4 in coppia. Si gioca a 11.' },
  rubamazzo: { t: 'Rubamazzo', min: 2, max: 5, d: 'Da 2 a 5: ruba i mazzetti degli altri!' },
  settemezzo: { t: 'Sette e mezzo', min: 1, max: 5, d: 'Tutti contro il banco, partita da 8 mani.' },
};
const nLabel = (g, n) => (g === 'briscola' && n === 5 ? '5 · chiamata' : g === 'settemezzo' && n === 1 ? 'Da solo' : `${n}`);

/* ---------- carte ---------- */
const SUITS = ['Denari', 'Coppe', 'Spade', 'Bastoni'];
/* Icone dei semi disegnate da zero, in più varianti regionali. currentColor = colore del seme,
   var(--sc2) = colore secondario, var(--paper) = colore della carta. */
const SVG = b => `<svg viewBox="0 0 40 40">${b}</svg>`;
const rays = (n, r1, r2) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = a + Math.PI / n, c = a - Math.PI / n; d += `M${20 + r1 * Math.cos(c)} ${20 + r1 * Math.sin(c)}L${20 + r2 * Math.cos(a)} ${20 + r2 * Math.sin(a)}L${20 + r1 * Math.cos(b)} ${20 + r1 * Math.sin(b)}Z`; } return d; };
const IC = {
  denStella: SVG('<circle cx="20" cy="20" r="16" fill="currentColor"/><circle cx="20" cy="20" r="11.5" fill="none" stroke="var(--paper)" stroke-width="2"/><path d="M20 12.5l2.3 4.8 5.2.6-3.9 3.6 1.1 5.2L20 24.1l-4.7 2.6 1.1-5.2-3.9-3.6 5.2-.6z" fill="var(--paper)"/>'),
  denRosa: SVG('<circle cx="20" cy="20" r="17" fill="currentColor"/><circle cx="20" cy="20" r="13" fill="none" stroke="var(--sc2)" stroke-width="2"/><g fill="var(--sc2)"><ellipse cx="20" cy="13.5" rx="3" ry="5"/><ellipse cx="20" cy="26.5" rx="3" ry="5"/><ellipse cx="13.5" cy="20" rx="5" ry="3"/><ellipse cx="26.5" cy="20" rx="5" ry="3"/></g><circle cx="20" cy="20" r="3.2" fill="var(--paper)"/>'),
  denSole: SVG(`<path d="${rays(16, 13, 19)}" fill="var(--sc2)"/><circle cx="20" cy="20" r="13.5" fill="currentColor"/><circle cx="20" cy="20" r="9" fill="none" stroke="var(--paper)" stroke-width="1.6"/><circle cx="20" cy="20" r="4" fill="var(--sc2)"/>`),
  coppaNap: SVG('<path d="M7 5h26c0 11-5.5 17-13 17S7 16 7 5z" fill="currentColor"/><rect x="18" y="21" width="4" height="9" fill="currentColor"/><rect x="11" y="30" width="18" height="5" rx="2.5" fill="currentColor"/><path d="M11.5 9.5h17" stroke="var(--paper)" stroke-width="2" stroke-linecap="round"/>'),
  calice: SVG('<path d="M10 3h20l-2.5 13c-1 5-4 7.5-7.5 7.5S13.5 21 12.5 16z" fill="currentColor"/><path d="M11 7h18" stroke="var(--sc2)" stroke-width="2.4"/><rect x="18.3" y="23" width="3.4" height="8" fill="currentColor"/><circle cx="20" cy="26.5" r="2.6" fill="var(--sc2)"/><ellipse cx="20" cy="34" rx="9" ry="3.2" fill="currentColor"/>'),
  anfora: SVG('<path d="M9 7h22c0 9-4.5 15-11 15S9 16 9 7z" fill="currentColor"/><path d="M9 9c-5 0-6 7 1 9M31 9c5 0 6 7-1 9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 11h16" stroke="var(--sc2)" stroke-width="2"/><rect x="18" y="21" width="4" height="8" fill="currentColor"/><path d="M11 36l4-7h10l4 7z" fill="currentColor"/>'),
  spadaDritta: SVG('<path d="M20 1l4 6v20h-8V7z" fill="currentColor"/><path d="M20 6v19" stroke="var(--paper)" stroke-width="1.5"/><rect x="9" y="27" width="22" height="4" rx="2" fill="var(--sc2)"/><rect x="18" y="31" width="4" height="5" fill="currentColor"/><circle cx="20" cy="37.3" r="2.5" fill="var(--sc2)"/>'),
  scimitarra: SVG('<path d="M27 1c-10 7-14 16-12.5 26l4.5.6C18 18 21.5 9.5 27 1z" fill="currentColor"/><path d="M24.5 5c-6 5.5-8.5 12-8.3 20" stroke="var(--paper)" stroke-width="1.2" fill="none"/><rect x="8.5" y="26.2" width="20" height="3.6" rx="1.8" transform="rotate(8 18.5 28)" fill="var(--sc2)"/><rect x="15.4" y="30" width="3.6" height="6" transform="rotate(8 17 33)" fill="currentColor"/><circle cx="16.2" cy="37.6" r="2.3" fill="var(--sc2)"/>'),
  clava: SVG('<path d="M15 3c5-2 11 0 11 5l-2 27c-.2 3-6.8 3-7 0z" fill="currentColor"/><circle cx="13.6" cy="14" r="2.6" fill="currentColor"/><circle cx="26.6" cy="20" r="2.6" fill="currentColor"/><circle cx="15.4" cy="27" r="2.3" fill="currentColor"/><path d="M19.5 8c1 6 1.2 14 1 24" stroke="var(--paper)" stroke-width="1.5" fill="none"/>'),
  bastone: SVG('<path d="M16.8 5h6.4l-1 31.5h-4.4z" fill="currentColor"/><circle cx="20" cy="4.5" r="4" fill="var(--sc2)"/><g fill="var(--sc2)"><rect x="16.6" y="12" width="6.8" height="2.4" rx="1"/><rect x="16.9" y="21" width="6.2" height="2.4" rx="1"/><rect x="17.2" y="30" width="5.6" height="2.4" rx="1"/></g>'),
};
/* Mazzi: icone, colori dei semi [principale, secondario], indici e nome */
const DECKS = {
  napoletane: { n: 'Napoletane', icons: ['denStella', 'coppaNap', 'spadaDritta', 'clava'], col: [['#a8740a', '#a8740a'], ['#b3261e', '#b3261e'], ['#1f4f99', '#1f4f99'], ['#2b6e2f', '#2b6e2f']], idx: 'lettere' },
  piacentine: { n: 'Piacentine', icons: ['denRosa', 'calice', 'scimitarra', 'bastone'], col: [['#c79317', '#b3261e'], ['#b3261e', '#c79317'], ['#2a4f9a', '#c79317'], ['#b3261e', '#2a4f9a']], idx: 'numeri' },
  siciliane: { n: 'Siciliane', icons: ['denSole', 'anfora', 'spadaDritta', 'clava'], col: [['#c98500', '#8e1f2c'], ['#8e1f2c', '#c98500'], ['#24527a', '#c98500'], ['#6b4423', '#c98500']], idx: 'numeri' },
  trevisane: { n: 'Trevisane', icons: ['denRosa', 'calice', 'scimitarra', 'bastone'], col: [['#b8860b', '#1e5aa8'], ['#1e5aa8', '#b8860b'], ['#1e5aa8', '#c0392b'], ['#c0392b', '#1e5aa8']], idx: 'numeri' },
  bergamasche: { n: 'Bergamasche', icons: ['denSole', 'calice', 'scimitarra', 'bastone'], col: [['#b07c10', '#2e7d32'], ['#2e7d32', '#b07c10'], ['#37474f', '#b07c10'], ['#6d4c2f', '#2e7d32']], idx: 'numeri' },
};
let DECK = DECKS[store.get('tav_deck')] ? store.get('tav_deck') : 'napoletane';
const D = () => DECKS[DECK];
const RL = v => (D().idx === 'numeri' ? String(v) : v === 1 ? 'A' : v === 8 ? 'F' : v === 9 ? 'C' : v === 10 ? 'R' : String(v));
const NM = v => ({ 1: 'Asso', 8: 'Fante', 9: 'Cavallo', 10: 'Re' })[v] || String(v);
const cname = c => `${NM(c.v)} di ${SUITS[c.s]}`;
const suitIcon = s => IC[D().icons[s]];
const suitStyle = s => `--sc:${D().col[s][0]};--sc2:${D().col[s][1]}`;
/* ---- disegni delle carte (originali): semi disposti come nelle carte vere e figure illustrate ---- */
const place = (icon, x, y, size, rot = 0) => {
  const svg = icon.replace('<svg viewBox="0 0 40 40">', `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="0 0 40 40">`);
  return rot ? `<g transform="rotate(${rot} ${x} ${y})">${svg}</g>` : svg;
};
const PIPS = {
  1: [[30, 45, 42]],
  2: [[30, 22, 26], [30, 68, 26]],
  3: [[30, 16, 22], [30, 45, 22], [30, 74, 22]],
  4: [[17, 22, 22], [43, 22, 22], [17, 68, 22], [43, 68, 22]],
  5: [[17, 18, 20], [43, 18, 20], [30, 45, 20], [17, 72, 20], [43, 72, 20]],
  6: [[17, 16, 19], [43, 16, 19], [17, 45, 19], [43, 45, 19], [17, 74, 19], [43, 74, 19]],
  7: [[17, 14, 18], [43, 14, 18], [30, 30, 18], [17, 47, 18], [43, 47, 18], [17, 75, 18], [43, 75, 18]],
};
function pipsArt(c) {
  const ic = suitIcon(c.s);
  // spade e bastoni leggermente inclinati come nei mazzi tradizionali
  const tilt = c.s >= 2 && c.v > 1 ? 1 : 0;
  const k = c.s >= 2 ? (c.v === 1 ? 1.5 : 1.4) : 1;
  return `<svg viewBox="0 0 60 90">${PIPS[c.v].map(([x, y, z], i) => place(ic, x, y, z * k, tilt ? (i % 2 ? 14 : -14) : 0)).join('')}</svg>`;
}
const SKIN = '#f2cfac', INK = '#2a1d12', GOLD = '#d9a72b';
function figureArt(c) {
  const ic = suitIcon(c.s), k = c.s >= 2 ? 1.45 : 1.15;
  const st = `stroke="${INK}" stroke-width="1" stroke-linejoin="round"`;
  if (c.v === 10) { // Re in piedi con mantello, corona, scettro e il seme in mano
    return `<svg viewBox="0 0 60 90">
      <path d="M17 34 Q30 27 43 34 L51 88 H9 Z" fill="var(--sc)" ${st}/>
      <path d="M24 34 H36 L38 88 H22 Z" fill="#efe6cf" ${st}/>
      ${[45, 55, 65, 75].map(y => `<circle cx="27" cy="${y}" r=".9" fill="${INK}"/><circle cx="33" cy="${y + 5}" r=".9" fill="${INK}"/>`).join('')}
      <path d="M17 34 Q30 40 43 34" fill="none" stroke="#efe6cf" stroke-width="3.5"/>
      <line x1="11" y1="26" x2="13" y2="70" stroke="${GOLD}" stroke-width="2.2"/><circle cx="11" cy="25" r="2.6" fill="${GOLD}" ${st}/>
      <path d="M18 38 Q13 46 13 52" fill="none" stroke="var(--sc)" stroke-width="5" stroke-linecap="round"/><circle cx="13" cy="52" r="2.4" fill="${SKIN}" ${st}/>
      <circle cx="30" cy="21" r="7.5" fill="${SKIN}" ${st}/>
      <path d="M23 23 Q30 34 37 23 Q34 27 30 27 Q26 27 23 23Z" fill="#7a4a24" ${st}/>
      <circle cx="27.3" cy="20" r=".9" fill="${INK}"/><circle cx="32.7" cy="20" r=".9" fill="${INK}"/>
      <path d="M22 15 L23 7 L26.5 11.5 L30 5 L33.5 11.5 L37 7 L38 15 Z" fill="${GOLD}" ${st}/>
      <path d="M42 38 Q48 42 47 48" fill="none" stroke="var(--sc)" stroke-width="5" stroke-linecap="round"/><circle cx="47" cy="49" r="2.4" fill="${SKIN}" ${st}/>
      ${place(ic, 47, 42, 17 * k)}
    </svg>`;
  }
  if (c.v === 9) { // Cavallo: cavaliere a cavallo che alza il seme
    return `<svg viewBox="0 0 60 90">
      <path d="M12 60 Q6 70 9 80" fill="none" stroke="#c9b48f" stroke-width="3" stroke-linecap="round"/>
      ${[[17, 64], [23, 66], [37, 66], [43, 64]].map(([x, y]) => `<rect x="${x - 1.8}" y="${y}" width="3.6" height="19" rx="1.5" fill="#ece4d2" ${st}/>`).join('')}
      <ellipse cx="30" cy="62" rx="19" ry="10" fill="#ece4d2" ${st}/>
      <path d="M42 58 Q47 46 47 38 L54 41 Q55 47 50 50 Q48 57 47 63 Z" fill="#ece4d2" ${st}/>
      <path d="M45 37 L48 33 L50 38" fill="#ece4d2" ${st}/><circle cx="50.5" cy="42" r=".9" fill="${INK}"/>
      <path d="M45 40 Q43 48 42 56" fill="none" stroke="#c9b48f" stroke-width="2.4"/>
      <path d="M20 54 H40 L38 70 H22 Z" fill="var(--sc)" ${st}/><path d="M20 66 H40" stroke="${GOLD}" stroke-width="2"/>
      <path d="M27 54 L26 68 L22 72" fill="none" stroke="#2f3b52" stroke-width="4" stroke-linecap="round"/>
      <path d="M25 34 H35 L36 55 H24 Z" fill="var(--sc)" ${st}/><path d="M24 46 H36" stroke="${GOLD}" stroke-width="1.8"/>
      <circle cx="30" cy="27" r="6" fill="${SKIN}" ${st}/>
      <path d="M23.5 26 Q24 18 30 18 Q36 18 36.5 26 Q33 22.5 30 22.5 Q27 22.5 23.5 26Z" fill="${GOLD}" ${st}/>
      <circle cx="28" cy="27" r=".8" fill="${INK}"/><circle cx="32" cy="27" r=".8" fill="${INK}"/>
      <path d="M26 37 Q18 32 15 24" fill="none" stroke="var(--sc)" stroke-width="4.5" stroke-linecap="round"/><circle cx="15" cy="23" r="2.3" fill="${SKIN}" ${st}/>
      ${place(ic, 14, 13, 16 * k)}
    </svg>`;
  }
  // Fante: giovane in piedi con berretto piumato che tiene il seme davanti a sé
  return `<svg viewBox="0 0 60 90">
    <rect x="23.5" y="62" width="5" height="22" fill="#2f3b52" ${st}/><rect x="31.5" y="62" width="5" height="22" fill="#2f3b52" ${st}/>
    <path d="M21 84 H29 V87 H20 Z M31 84 H39 L40 87 H31 Z" fill="${INK}"/>
    <path d="M21 32 H39 L42 65 H18 Z" fill="var(--sc)" ${st}/>
    <path d="M30 32 V65" stroke="${GOLD}" stroke-width="1.6"/><path d="M19.5 52 H40.5" stroke="${GOLD}" stroke-width="2.4"/>
    <path d="M22 36 Q16 46 19 56" fill="none" stroke="var(--sc)" stroke-width="4.5" stroke-linecap="round"/><circle cx="19.5" cy="57" r="2.2" fill="${SKIN}" ${st}/>
    <circle cx="30" cy="22" r="7" fill="${SKIN}" ${st}/>
    <path d="M23 22 Q22 15 30 14.5 Q38 15 37 22 Q35 18 30 18 Q25 18 23 22Z" fill="#6b3f1d"/>
    <path d="M21 16 Q30 8 40 15 L38 17 Q30 13 22 18 Z" fill="var(--sc2)" ${st}/>
    <path d="M38 14 Q46 6 50 9 Q44 10 40 16" fill="#efe6cf" ${st}/>
    <circle cx="27.5" cy="22.5" r=".9" fill="${INK}"/><circle cx="32.5" cy="22.5" r=".9" fill="${INK}"/>
    <path d="M38 36 Q42 40 40 44" fill="none" stroke="var(--sc)" stroke-width="4.5" stroke-linecap="round"/>
    ${place(ic, 41, 43, 18 * k)}<circle cx="39" cy="46" r="2.2" fill="${SKIN}" ${st}/>
  </svg>`;
}
function cardHTML(c, cls = '') {
  if (!c) return '';
  const small = cls.includes('xs');
  const body = small
    ? `<div class="pip">${suitIcon(c.s)}</div>`
    : `<div class="art">${c.v >= 8 ? figureArt(c) : pipsArt(c)}</div>`;
  return `<div class="card dk-${DECK} s${c.s} ${cls}" style="${suitStyle(c.s)}" data-id="${c.id}"><span class="cr tl">${RL(c.v)}</span>${body}<span class="cr br">${RL(c.v)}</span></div>`;
}
const backHTML = (cls = '') => `<div class="card back dk-${DECK} ${cls}"></div>`;
const miniSuit = s => `<span class="ms dk-${DECK}" style="${suitStyle(s)}">${suitIcon(s)}</span>`;
const xsList = a => a.map(x => cardHTML(x, 'xs')).join('');
const fmt7 = x => (x < 1 ? '½' : x % 1 ? `${Math.floor(x)}½` : String(x));

/* ---------- connessione (WebSocket nativo con ack e riconnessione) ---------- */
let ws = null, seq = 0, acks = {}, ST = null, retry = 0, wantJoin = new URLSearchParams(location.search).get('t');
function connect() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => {
    retry = 0; hideToast();
    send('hello', { pid }).then(r => {
      if (r.ok && r.inRoom) return;
      if (ST) { ST = null; show('home'); }
      if (wantJoin) { const c = wantJoin; wantJoin = null; if (myName()) join(c); else { $('#code').value = c; show('home'); $('#name').focus(); toast('Scrivi il tuo nome e premi “Entra al tavolo”'); } }
      else if (!ST) show('home');
    });
  };
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (err) { return; }
    if (m.ack != null) { const f = acks[m.ack]; delete acks[m.ack]; if (f) f(m.d); return; }
    if (m.ev === 'state') { ST = m.d; render(); }
    else if (m.ev === 'left') { ST = null; show('home'); toast('Sei uscito dal tavolo'); }
    else if (m.ev === 'emote') showEmote(m.d.seat, m.d.e);
  };
  ws.onclose = () => {
    Object.values(acks).forEach(f => f({ ok: false, error: 'Connessione persa' })); acks = {};
    if (ST) toast('Connessione persa, mi riconnetto…', 0);
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}
function send(ev, d) {
  return new Promise(res => {
    if (!ws || ws.readyState !== 1) return res({ ok: false, error: 'Non connesso, riprova tra un attimo' });
    const id = ++seq; acks[id] = res; ws.send(JSON.stringify({ id, ev, d: d || {} }));
  });
}
async function cmd(ev, d) { const r = await send(ev, d); if (!r.ok) toast(r.error || 'Errore'); return r; }

/* ---------- utilità UI ---------- */
let toastT;
function toast(t, ms = 2600) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); if (ms) toastT = setTimeout(hideToast, ms); }
function hideToast() { $('#toast').hidden = true; }
function show(screen) {
  ['home', 'lobby', 'game'].forEach(s => { $('#s-' + s).hidden = s !== screen; });
  if (screen === 'home') { $('#ov-sum').hidden = true; sumKey = null; history.replaceState(null, '', '/'); renderHome(); refreshList(); }
  fillAds();
}
function modal(html, btns) {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<div class="box">${html}<div class="btns"></div></div>`;
  const b = ov.querySelector('.btns');
  (btns || [{ t: 'Chiudi' }]).forEach(x => { const e = document.createElement('button'); e.textContent = x.t; if (x.alt) e.className = 'alt'; e.onclick = () => { ov.remove(); x.f && x.f(); }; b.appendChild(e); });
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}
const myName = () => $('#name').value.trim();

/* ---------- pubblicità ---------- */
function fillAds() {
  document.querySelectorAll('.ad').forEach(el => {
    if (el.dataset.filled || el.offsetParent === null) return;
    const slot = (CFG.slots || {})[el.dataset.slot];
    if (CFG.adsenseClient && slot) {
      const banner = el.classList.contains('ad-banner');
      el.innerHTML = `<ins class="adsbygoogle" style="display:${banner ? 'inline-block;width:320px;height:50px' : 'block'}" data-ad-client="${esc(CFG.adsenseClient)}" data-ad-slot="${esc(slot)}"${banner ? '' : ' data-ad-format="auto" data-full-width-responsive="true"'}></ins>`;
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    } else {
      el.innerHTML = '<div class="ad-ph">Spazio pubblicitario</div>';
    }
    el.dataset.filled = '1';
  });
}

/* ---------- HOME ---------- */
let pick = { game: store.get('tav_game') || 'briscola', n: +(store.get('tav_n') || 2) };
if (!GAMES[pick.game]) pick = { game: 'briscola', n: 2 };
$('#name').value = store.get('tav_name') || '';
$('#name').addEventListener('input', () => store.set('tav_name', myName()));
function renderFan() {
  $('#fan').innerHTML = [{ s: 0, v: 1 }, { s: 1, v: 7 }, { s: 2, v: 10 }, { s: 3, v: 3 }]
    .map((c, i) => `<div style="position:absolute;left:70px;top:8px;transform-origin:50% 120%;transform:rotate(${-24 + i * 16}deg)">${cardHTML({ ...c, id: -1 })}</div>`).join('');
}
/* scelta del mazzo (solo grafica, vale per questo dispositivo) */
function deckPicker() {
  const cur = DECK, html = Object.entries(DECKS).map(([k, d]) => {
    DECK = k;
    const prev = [{ s: 0, v: 1 }, { s: 1, v: 3 }, { s: 2, v: 10 }, { s: 3, v: 7 }].map(c => cardHTML({ ...c, id: -1 }, 'xs')).join('');
    DECK = cur;
    return `<button class="dk ${k === cur ? 'on' : ''}" data-deck="${k}"><span class="dkp">${prev}</span><b>${d.n}</b></button>`;
  }).join('');
  return `<div class="decks">${html}</div>`;
}
function setDeck(k) {
  if (!DECKS[k]) return;
  DECK = k; store.set('tav_deck', k);
  renderFan(); renderHome();
  document.querySelectorAll('.decks').forEach(el => { el.outerHTML = deckPicker(); });
  if (ST && ST.view && !$('#s-game').hidden) renderGame();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-deck]'); if (b) setDeck(b.dataset.deck); });
renderFan();

function renderHome() {
  if (!$('#home-decks .decks')) $('#home-decks').innerHTML = deckPicker();
  const g = GAMES[pick.game]; if (pick.n < g.min || pick.n > g.max) pick.n = g.min === 1 ? 2 : g.min;
  $('#gpick').innerHTML = Object.entries(GAMES).map(([k, G], i) => {
    const ns = []; for (let n = G.min; n <= G.max; n++) ns.push(n);
    return `<div class="gp ${pick.game === k ? 'on' : ''}" data-g="${k}">${cardHTML({ s: i, v: 1, id: -1 }, 'xs')}<div class="gt"><b>${G.t}</b><small>${G.d}</small>
      <div class="ns">${ns.map(n => `<button class="nchip ${pick.game === k && pick.n === n ? 'on' : ''}" data-g="${k}" data-n="${n}">${nLabel(k, n)}</button>`).join('')}</div></div></div>`;
  }).join('');
}
$('#gpick').addEventListener('click', e => {
  const b = e.target.closest('[data-n]'), card = e.target.closest('[data-g]');
  if (b) pick = { game: b.dataset.g, n: +b.dataset.n };
  else if (card) pick.game = card.dataset.g;
  else return;
  store.set('tav_game', pick.game); store.set('tav_n', pick.n);
  renderHome();
});
function needName() { if (myName()) return false; $('#name').focus(); toast('Prima scrivi il tuo nome'); return true; }
$('#btn-quick').onclick = () => { if (!needName()) cmd('create', { game: pick.game, n: pick.n, quick: true, name: myName() }); };
$('#btn-create').onclick = () => {
  if (needName()) return;
  if (pick.n === 1) return toast('Per giocare con gli amici scegli almeno 2 giocatori');
  cmd('create', { game: pick.game, n: pick.n, isPublic: $('#pub').checked, name: myName() });
};
function join(code) { if (!code) return toast('Scrivi il codice del tavolo'); if (needName()) return; cmd('join', { code, name: myName() }); }
$('#btn-join').onclick = () => join($('#code').value.trim());
$('#code').addEventListener('keydown', e => { if (e.key === 'Enter') join($('#code').value.trim()); });

async function refreshList() {
  if ($('#s-home').hidden) return;
  const r = await send('list');
  if (!r.ok) return;
  $('#publist').innerHTML = r.rooms.length
    ? r.rooms.map(x => `<div class="pubrow"><span><b>${GAMES[x.game].t}</b> a ${x.n} · di ${esc(x.host || '?')} · ${x.players}/${x.n}</span><button class="mini" data-join="${x.code}">Entra</button></div>`).join('')
    : '<div class="empty-note">Nessun tavolo pubblico al momento. Creane uno!</div>';
  $('#online').textContent = r.stats.online ? `${r.stats.online} giocatori online` : '';
}
$('#publist').addEventListener('click', e => { const b = e.target.closest('[data-join]'); if (b) join(b.dataset.join); });
setInterval(refreshList, 6000);

/* ---------- RENDER GENERALE ---------- */
function render() {
  if (!ST) return show('home');
  const { room } = ST;
  history.replaceState(null, '', '/?t=' + room.code);
  if (room.status === 'lobby') { show('lobby'); renderLobby(); }
  else { show('game'); renderGame(); }
}
const seatName = p => (ST && ST.room.seats[p] ? ST.room.seats[p].name : '?');
const teamGame = r => (r.game === 'briscola' || r.game === 'scopa') && r.n === 4;

/* ---------- SALA D'ATTESA ---------- */
function inviteLink() { return location.origin + '/?t=' + ST.room.code; }
function renderLobby() {
  const { room, me } = ST, isHost = room.hostSeat === me;
  $('#lb-title').textContent = `${GAMES[room.game].t} a ${room.n}`;
  $('#lb-code').textContent = room.code;
  $('#lb-link').textContent = inviteLink();
  $('#lb-teams').textContent = teamGame(room) ? 'Si gioca in coppia: posti 1 e 3 contro posti 2 e 4.'
    : room.game === 'briscola' && room.n === 5 ? 'Briscola chiamata: chi vince l\'asta chiama una carta, chi la ha è il suo socio segreto.' : '';
  $('#lb-seats').innerHTML = room.seats.map((s, i) => {
    const team = teamGame(room) ? `<span class="tag ${i % 2 ? 'b' : 'a'}">Squadra ${i % 2 ? 'B' : 'A'}</span>` : '';
    if (!s) return `<div class="seat"><span class="av free">${i + 1}</span><i>Posto libero</i>${team}${isHost ? '<button class="mini alt" data-addbot>+ Bot</button>' : ''}</div>`;
    return `<div class="seat"><span class="av ${s.bot ? 'bot' : ''}">${s.bot ? '🤖' : esc(s.name[0] || '?').toUpperCase()}</span><b>${esc(s.name)}${i === me ? ' <small>(tu)</small>' : ''}${room.hostSeat === i ? ' 👑' : ''}${!s.connected ? ' <small>offline</small>' : ''}</b>${team}${isHost && i !== me ? `<button class="mini alt" data-kick="${i}">Togli</button>` : ''}</div>`;
  }).join('');
  const free = room.seats.filter(x => !x).length;
  $('#lb-actions').innerHTML = isHost
    ? `<button id="lb-start">Inizia la partita</button><small style="text-align:center">${free ? `${free} posti liberi: se inizi ora li occupano i bot.` : 'Tavolo al completo!'}</small>`
    : `<div class="hint">In attesa che ${esc(seatName(room.hostSeat))} avvii la partita…</div>`;
  const st = $('#lb-start'); if (st) st.onclick = () => cmd('start');
}
$('#lb-seats').addEventListener('click', e => {
  if (e.target.closest('[data-addbot]')) cmd('addBot');
  const k = e.target.closest('[data-kick]'); if (k) cmd('kick', { seat: +k.dataset.kick });
});
$('#lb-copy').onclick = async () => { try { await navigator.clipboard.writeText(inviteLink()); toast('Link copiato!'); } catch (e) { toast('Copia il link qui sotto'); } };
$('#lb-share').onclick = async () => {
  const g = GAMES[ST.room.game].t;
  const data = { title: 'Tavolata', text: `Giochiamo a ${g}? Entra al mio tavolo, codice ${ST.room.code}`, url: inviteLink() };
  if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${data.text}: ${data.url}`); toast('Invito copiato: incollalo su WhatsApp!'); } catch (e) { toast('Copia il link qui sotto'); }
};
function leave() { cmd('leave'); ST = null; show('home'); }
$('#lb-leave').onclick = leave;
$('#g-leave').onclick = () => {
  if (ST && ST.room.status === 'playing') modal('<h2>Uscire dalla partita?</h2><p>Un bot prenderà il tuo posto.</p>', [{ t: 'Esci', f: leave }, { t: 'Resta', alt: 1 }]);
  else leave();
};

/* ---------- PARTITA ---------- */
let chosen = null, sending = false, sumKey = null, lastTurnMine = false;
function renderGame() {
  const { room, me, view: v } = ST;
  if (!v) return;
  const G = GAMES[room.game];
  $('#g-title').textContent = room.game === 'briscola' && room.n === 5 ? 'Briscola chiamata' : G.t;
  $('#g-sub').textContent = `Tavolo ${room.code}${room.n > 1 ? ` · ${room.n} giocatori` : ''}`;
  renderPlayers(v);
  $('#g-table').innerHTML = TABLE[room.game](v);
  renderMsg(v);
  renderHand(v);
  renderControls(v);
  renderSummary(v);
  const mine = v.turn === me && !!v.actions;
  if (mine && !lastTurnMine && navigator.vibrate) { try { navigator.vibrate(40); } catch (e) {} }
  lastTurnMine = mine;
}

function renderPlayers(v) {
  const { room, me } = ST, n = room.n, order = [];
  for (let k = 1; k < n; k++) order.push((me + k) % n);
  $('#g-players').innerHTML = order.map(p => {
    const s = room.seats[p] || {}, pl = v.players[p] || {};
    const ally = teamGame(room) && p % 2 === me % 2;
    const role = room.game === 'briscola' && n === 5 ? (p === v.caller ? '<span class="tag">chiama</span>' : v.revealed && p === v.partner ? '<span class="tag">socio</span>' : '') : '';
    return `<div class="pc ${v.turn === p ? 'turn' : ''} ${ally ? 'ally' : ''} ${s.away || (!s.bot && !s.connected) ? 'off' : ''}" data-seat="${p}">
      <div class="pn">${s.bot || s.away ? '🤖 ' : ''}${esc(s.name)}</div><div class="pi">${CHIP[room.game](v, p, pl)}${ally ? '<span class="tag a">compagno</span>' : ''}${role}</div></div>`;
  }).join('');
}
const CHIP = {
  briscola: (v, p, pl) => `<span><span class="mb"></span>×${pl.cards}</span>${pl.pts != null ? `<span>· ${pl.pts} pt</span>` : ''}`,
  scopa: (v, p, pl) => `<span><span class="mb"></span>×${pl.cards}</span>`,
  rubamazzo: (v, p, pl) => `${pl.top ? cardHTML(pl.top, 'xs') : '<span class="card xs empty"></span>'}<span>${pl.pile} carte<br><span class="mb"></span>×${pl.cards}</span>`,
  settemezzo: (v, p, pl) => `${xsList(pl.cards)}<span>${fmt7(pl.total)}${pl.status === 'bust' ? ' sballato' : pl.status === 'stand' ? ' sta' : ''}</span>`,
};

const TABLE = {
  briscola(v) {
    const { me } = ST, N = p => (p === me ? 'Tu' : esc(seatName(p)));
    if (v.phase === 'auction') {
      const passed = v.auction.passed.map((x, p) => (x ? N(p) : null)).filter(Boolean);
      return `<div class="auc"><b>Asta</b><br>${v.auction.best >= 0 ? `Chiamata più alta: <b>${esc(v.auction.bestLabel)}</b> di ${N(v.auction.bestSeat)}` : 'Ancora nessuna chiamata'}${passed.length ? `<br><small>Hanno passato: ${passed.join(', ')}</small>` : ''}</div>
        <div class="hint">${v.turn === me ? 'Tocca a te: chiama una carta più bassa o passa.' : `Tocca a ${N(v.turn)}`}</div>`;
    }
    if (v.phase === 'suit') return `<div class="auc">${N(v.caller)} ha vinto l'asta con <b>${esc(v.auction.bestLabel)}</b>.<br>${v.turn === me ? 'Scegli il seme: sarà anche la briscola.' : 'Sta scegliendo il seme…'}</div>`;
    let top = '';
    if (v.n === 5 && v.called) {
      const socio = v.revealed ? (v.partner === v.caller ? 'gioca da solo' : `socio: <b>${N(v.partner)}</b>`) : v.partner === me && me !== v.caller ? '<b>il socio segreto sei tu!</b>' : 'socio segreto';
      top = `<div class="infobar">${N(v.caller)} chiama ${cardHTML(v.called, 'xs')} · obiettivo <b>${v.target}</b> · ${socio}</div>`;
    }
    if (v.teamPts) { const t = me % 2; top += `<div class="scorebar"><span class="me">Noi<b>${v.teamPts[t]}</b></span><span>Loro<b>${v.teamPts[1 - t]}</b></span></div>`; }
    const myPts = v.players[me].pts;
    if (v.n <= 3 && myPts != null) top += `<div class="infobar">I tuoi punti: <b>${myPts}</b></div>`;
    const deck = v.deck ? `<div class="deckz"><div class="stack">${cardHTML(v.br, 'sm brc')}${v.deck > 1 ? backHTML('sm top') : ''}</div><small>${v.deck} nel mazzo</small></div>`
      : `<div class="deckz">${miniSuit(v.bs)}<small>Briscola: ${SUITS[v.bs]}</small></div>`;
    const sz = v.n >= 4 ? 'sm' : '';
    const trick = v.trick.map(t => `<div class="tp">${cardHTML(t.c, sz)}<small>${N(t.p)}</small></div>`).join('') || `<div class="hint">${v.turn === me ? 'Gioca una carta' : `Tocca a ${N(v.turn)}`}</div>`;
    return `${top}<div class="bz">${deck}<div class="trick">${trick}</div></div>`;
  },
  scopa(v) {
    const sb = v.teams.map((t, i) => `<span class="${i === v.myTeam ? 'me' : ''}">${i === v.myTeam ? (v.n === 4 ? 'Noi' : 'Tu') : esc(t.name)}<b>${t.match}</b><small>${t.cap} carte${t.scope ? ` · ${t.scope} scop${t.scope > 1 ? 'e' : 'a'}` : ''}</small></span>`).join('');
    return `<div class="scorebar">${sb}</div><div class="tcards">${v.table.map(c => cardHTML(c, 'sm')).join('') || '<div class="hint">Tavola vuota</div>'}</div><small>Mano ${v.handNo} · ${v.deck} carte nel mazzo · si gioca a 11</small>`;
  },
  rubamazzo(v) {
    const me = ST.me, pl = v.players[me];
    return `<div class="pl"><small>Il tuo mazzetto: ${pl.pile} carte</small>${pl.top ? cardHTML(pl.top, 'sm') : '<div class="card sm empty"></div>'}</div>
      <div class="tcards">${v.table.map(c => cardHTML(c, 'sm')).join('') || '<div class="hint">Tavola vuota</div>'}</div><small>${v.deck} carte nel mazzo</small>`;
  },
  settemezzo(v) {
    const me = ST.me, pl = v.players[me];
    return `<div class="lbl">Banco${v.bank.length ? `: <b>${fmt7(v.bankTot)}</b>` : ''}</div><div class="tcards">${v.bank.map(c => cardHTML(c, 'sm')).join('') || backHTML('sm')}</div>
      <div class="infobar">Mano ${v.hn} di ${v.hands} · Tu: <b>${fmt7(pl.total)}</b>${pl.status === 'bust' ? ' (sballato)' : ''} · mani vinte <b>${pl.wins}</b></div>`;
  },
};

function renderMsg(v) {
  const m = v.msg || {}, me = ST.me;
  const cards = m.cards ? `<div class="mv">${xsList(m.cards)}${m.take ? `<span class="ar">→</span>${xsList(m.take)}` : ''}</div>` : '';
  const yt = v.actions && v.turn === me ? '<div class="yt">Tocca a te</div>' : '';
  $('#g-msg').innerHTML = `${cards}<div class="${m.b ? 'b' : ''}">${esc(m.t || '')}</div>${yt}`;
}

function playableIds(v) {
  const a = v.actions; if (!a || a.type !== 'play') return new Set();
  return new Set(Array.isArray(a.cards) ? a.cards : Object.keys(a.cards).map(Number));
}
function renderHand(v) {
  const el = $('#g-hand'), h = v.hand || [], pl = playableIds(v);
  if (chosen != null && !pl.has(chosen)) chosen = null;
  el.className = `row hand${h.length > 5 ? ' many' : ''}${pl.size ? ' myturn' : ' wait'}`;
  el.innerHTML = h.map(c => cardHTML(c, (pl.has(c.id) && !sending ? 'play' : '') + (chosen === c.id ? ' sel' : ''))).join('') || '<div class="hint">Nessuna carta in mano</div>';
}
$('#g-hand').addEventListener('click', e => { const c = e.target.closest('.card.play'); if (c) onCard(+c.dataset.id); });

function onCard(id) {
  const v = ST.view, a = v.actions; if (!a || a.type !== 'play' || sending) return;
  if (v.game === 'briscola') return act({ type: 'play', card: id });
  const opts = a.cards[id] || [];
  if (opts.length <= 1) return act({ type: 'play', card: id, opt: 0 });
  chosen = id; renderHand(v); renderControls(v);
}
async function act(a) {
  sending = true; chosen = null;
  const r = await cmd('act', { a });
  sending = false;
  if (!r.ok && ST) renderGame();
}

function ctl(btns) {
  const c = $('#g-ctl'); c.innerHTML = '';
  btns.forEach(x => { const e = document.createElement('button'); e.innerHTML = x.h; if (x.alt) e.className = 'alt'; e.onclick = x.f; c.appendChild(e); });
}
function renderControls(v) {
  const a = v.actions;
  if (!a || v.turn !== ST.me) return ctl([]);
  if (chosen != null && a.type === 'play') {
    const opts = a.cards[chosen] || [];
    const byId = id => v.table.find(x => x.id === id);
    return ctl([
      ...opts.map((o, i) => ({ h: v.game === 'scopa' ? `Prendi <span class="opt">${o.map(id => cardHTML(byId(id), 'xs')).join('')}</span>` : esc(o.label), f: () => act({ type: 'play', card: chosen, opt: i }) })),
      { h: 'Annulla', alt: 1, f: () => { chosen = null; renderHand(v); renderControls(v); } },
    ]);
  }
  if (a.type === 'auction') return ctl([...a.options.map(o => ({ h: esc(o.label), f: () => act({ type: 'bid', i: o.i }) })), { h: 'Passo', alt: 1, f: () => act({ type: 'pass' }) }]);
  if (a.type === 'suit') return ctl([0, 1, 2, 3].map(s => ({ h: `${miniSuit(s)} ${SUITS[s]}`, f: () => act({ type: 'suit', s }) })));
  if (a.type === 'sette') return ctl([{ h: 'Carta', f: () => act({ type: 'hit' }) }, { h: 'Sto', alt: 1, f: () => act({ type: 'stand' }) }]);
  ctl([]);
}

function renderSummary(v) {
  const ov = $('#ov-sum'), s = v.summary, room = ST.room;
  if (!s) { ov.hidden = true; sumKey = null; return; }
  const key = JSON.stringify(s) + room.status;
  if (key === sumKey) return;
  sumKey = key;
  const over = room.status === 'ended';
  let title = s.title;
  if (over) { const w = v.winners || []; title = w.includes(ST.me) ? 'Hai vinto! 🎉' : w.length ? 'Hai perso' : 'Pareggio'; }
  const table = `<table class="st"><tr>${s.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${s.rows.map(r => `<tr class="${r.win ? 'w' : ''} ${r.tot ? 'tot' : ''}">${r.cells.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  const tally = over && room.n > 1 ? `<h3>Classifica del tavolo (${room.games} partit${room.games > 1 ? 'e' : 'a'})</h3><p class="note">${room.seats.map((x, i) => `${esc(x.name)}: ${room.tally[i]}`).join(' · ')}</p>` : '';
  $('#sum-body').innerHTML = `<h2>${esc(title)}</h2>${over ? `<p><b>${esc(s.title)}</b></p>` : ''}${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}${table}${tally}${over ? '' : '<p class="note">La prossima mano inizia tra pochi secondi…</p>'}`;
  const b = $('#sum-btns'); b.innerHTML = '';
  if (over) {
    const r = document.createElement('button'); r.textContent = 'Rivincita'; r.onclick = () => cmd('rematch'); b.appendChild(r);
    const m = document.createElement('button'); m.textContent = 'Menu'; m.className = 'alt'; m.onclick = leave; b.appendChild(m);
  }
  ov.hidden = false;
}

/* ---------- emoji ---------- */
const EMOTES = ['👏', '😂', '😮', '😡', '🍀', '👋'];
$('#g-emotes').innerHTML = EMOTES.map(e => `<button data-e="${e}" aria-label="Reazione ${e}">${e}</button>`).join('');
$('#g-emotes').addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (b) send('emote', { e: b.dataset.e }); });
function showEmote(seat, e) {
  const target = seat === (ST && ST.me) ? $('#g-msg') : document.querySelector(`.pc[data-seat="${seat}"]`);
  if (!target) return;
  const b = document.createElement('span'); b.className = 'bub'; b.textContent = e;
  if (target.id === 'g-msg') { b.style.position = 'relative'; b.style.top = '0'; b.style.right = '0'; }
  target.appendChild(b); setTimeout(() => b.remove(), 2400);
}

/* ---------- regole ---------- */
const RULES = {
  briscola: `<h2>Briscola</h2><p>Mazzo da 40 carte napoletane. La carta scoperta sotto il mazzo indica la <b>briscola</b>, il seme che batte tutti gli altri. Chi apre la mano decide il seme; vince la briscola più alta, altrimenti la carta più alta del seme giocato per primo. Non c'è obbligo di rispondere al seme.</p>
    <p><b>Ordine:</b> Asso, 3, Re, Cavallo, Fante, 7, 6, 5, 4, 2. <b>Punti:</b> Asso 11, Tre 10, Re 4, Cavallo 3, Fante 2 (totale 120).</p>
    <h3>A 2 e a 3</h3><p>3 carte in mano, si pesca dopo ogni mano. Vince chi supera 60 (a 3: chi fa più punti; si toglie il 2 di denari).</p>
    <h3>A 4 in coppia</h3><p>Posti 1 e 3 contro 2 e 4. La squadra che supera 60 vince.</p>
    <h3>A 5: briscola chiamata</h3><p>8 carte a testa, non si pesca. All'<b>asta</b> si chiama una carta (Asso, 3, Re… fino al 2, poi "2 a 62", "2 a 63"…): ogni chiamata deve essere più bassa della precedente; chi passa è fuori. Chi vince sceglie il seme: quella carta di quel seme è chiamata e il seme diventa briscola. Chi ha la carta chiamata è il <b>socio segreto</b> e si scopre solo quando la gioca. Chiamante e socio devono arrivare all'obiettivo (61 o i punti chiamati); gli altri tre giocano contro.</p>`,
  scopa: `<h2>Scopa</h2><p>4 carte scoperte in tavola, 3 in mano. Giochi una carta: se in tavola c'è una carta dello <b>stesso valore</b> la prendi; altrimenti puoi prendere più carte la cui <b>somma</b> è uguale. Se puoi prendere, devi farlo. Se la carta non prende, resta in tavola.</p>
    <p>Se svuoti la tavola fai <b>scopa</b> (+1 punto). Valori: Asso 1… 7, Fante 8, Cavallo 9, Re 10. A fine mano le carte rimaste vanno a chi ha preso per ultimo.</p>
    <p><b>Punti a fine mano:</b> carte (la maggioranza), denari, settebello, primiera, una per ogni scopa. Si gioca a 11. A 4 si gioca in coppia (posti 1-3 contro 2-4).</p>`,
  rubamazzo: `<h2>Rubamazzo</h2><p>4 carte scoperte in tavola, 3 in mano. Giochi una carta: se in tavola c'è una carta dello <b>stesso valore</b> la prendi e la metti nel tuo mazzetto con la tua carta sopra; se la carta in cima al mazzetto di un avversario ha lo stesso valore, gli <b>rubi tutto il mazzetto</b>. Altrimenti la carta resta in tavola. Se puoi prendere o rubare, devi farlo.</p>
    <p>A fine partita le carte rimaste in tavola vanno a chi ha preso per ultimo. Vince chi ha più carte. Si gioca da 2 a 5, ognuno per sé.</p>`,
  settemezzo: `<h2>Sette e mezzo</h2><p>Tutti giocano contro il banco. Le carte da Asso a 7 valgono il loro numero, le figure valgono <b>mezzo punto</b>. Chiedi carte per avvicinarti a 7½ senza superarlo, altrimenti hai sballato. Quando tutti hanno finito, il banco pesca finché non arriva almeno a 5½. Batti il banco se gli arrivi più vicino; a parità vince il banco. Partita da 8 mani: vince chi ne vince di più.</p>`,
};
function showRules() { if (ST) modal(RULES[ST.room.game] + '<h3>Le tue carte</h3>' + deckPicker()); }
$('#g-rules').onclick = showRules; $('#lb-rules').onclick = showRules;

connect();
