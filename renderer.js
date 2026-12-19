const { ipcRenderer, shell } = require('electron');

// ───────── Utilidades ─────────
const $ = (s, r = document) => r.querySelector(s);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const safe = (f, d) => { try { return f(); } catch { return d; } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const host = u => safe(() => new URL(u).hostname.replace(/^www\./, ''), u || '');
const favs = load('favs', {});
let favT;
const noteFav = (u, f) => {
  const h = host(u);
  if (!h || !f || favs[h] === f || (f.startsWith('data:') && f.length > 4000)) return;
  favs[h] = f; const k = Object.keys(favs); if (k.length > 400) delete favs[k[0]];
  clearTimeout(favT); favT = setTimeout(() => put('favs', favs), 1500);
};
const av = u => {
  const h = host(u), f = favs[h];
  return `<span class="av" style="--h:${[...h].reduce((a, c) => a + c.charCodeAt(0), 0) * 37 % 360}"><b>${esc((h[0] || '?').toUpperCase())}</b>${f ? `<img src="${esc(f)}" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}</span>`;
};

// ───────── Iconos ─────────
const IC = {
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>', fwd: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  reload: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>', x: '<path d="M18 6L6 18M6 6l12 12"/>',
  home: '<path d="M3 11l9-8 9 8M5 9.5V20h5v-6h4v6h5V9.5"/>',
  star: '<path d="M12 2.5l3 6.2 6.8 1-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.8-1z"/>',
  dots: '<circle cx="12" cy="5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="19" r="1.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  warn: '<path d="M12 3l10 18H2zM12 10v4M12 17.5h.01"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', vol: '<path d="M11 5L6 9H2v6h4l5 4zM16 9a4 4 0 0 1 0 6"/>',
  mute: '<path d="M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  pin: '<path d="M12 17v5M9 3h6l-1 7 3 3v2H7v-2l3-3z"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>', moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  wifioff: '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M15 10.4a10 10 0 0 1 4 2.5M12 20h.01"/>',
  undo: '<path d="M3 7v6h6M3 13a9 9 0 1 0 3-7.7L3 8"/>', minus: '<path d="M5 12h14"/>',
  zin: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M8 11h6M11 8v6"/>',
  brush: '<path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-5M12 8h.01"/>', trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
  house: '<path d="M3 11l9-8 9 8M5 9.5V20h14V9.5"/>'
};
const svg = n => `<svg viewBox="0 0 24 24">${IC[n]}</svg>`;
const icons = () => document.querySelectorAll('[data-i]').forEach(e => { e.innerHTML = svg(e.dataset.i); });

// ───────── Estado y ajustes ─────────
const ENG = { Google: 'https://www.google.com/search?q=', DuckDuckGo: 'https://duckduckgo.com/?q=', Bing: 'https://www.bing.com/search?q=', Brave: 'https://search.brave.com/search?q=' };
const COLORS = ['#35e0b0', '#8b7bff', '#4cc9ff', '#ff6fa5', '#ffb84d', '#ff7a45'];
const SITES = [['Google', 'https://www.google.com'], ['YouTube', 'https://www.youtube.com'], ['Wikipedia', 'https://es.wikipedia.org'], ['GitHub', 'https://github.com'], ['Reddit', 'https://www.reddit.com'], ['Twitch', 'https://www.twitch.tv'], ['Spotify', 'https://open.spotify.com'], ['Mapas', 'https://www.openstreetmap.org']];
// Paletas: [id, nombre, fondo, panel, oscura]
const PALS = [['carbon', 'Carbón', '#0e0e0f', '#1a1a1c', 1], ['night', 'Medianoche', '#0a0d14', '#151a27', 1], ['forest', 'Bosque', '#0b110e', '#16201b', 1], ['aurora', 'Aurora', '#081017', '#11202c', 1],
  ['snow', 'Nieve', '#f7f7f5', '#ffffff', 0], ['paper', 'Papel', '#f4efe4', '#fbf8f1', 0], ['ice', 'Hielo', '#eef3f6', '#ffffff', 0],
  ['video', 'Vídeo', 'radial-gradient(circle at 64% 36%,#bfe0ff 0,#2a5b9c 14%,#070b17 52%)', '#ffffff30', 1]];
const FONTS = {
  inter: '"Inter Variable","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif',
  system: '"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,Roboto,sans-serif',
  modern: '"Bahnschrift","Segoe UI Variable Text","Segoe UI",sans-serif',
  serif: 'Georgia,"Cambria","Times New Roman",serif',
  mono: '"Cascadia Mono","Cascadia Code",Consolas,monospace'
};
const RAD = ['0px', '6px', '10px', '16px'];
const LOOK = { theme: 'carbon', accent: COLORS[0], radius: '2', dens: '1', fs: '13', font: 'inter', tabs: 'classic', btns: true, bg: 'plain', dim: 40, hs: '1', tstyle: 'cards' };
const DEF = { ...LOOK, v: 2, clock: true, foot: true, engine: 'Google', bar: true, anim: true, block: true, name: '', hello: true, date: true, phr: true, phrases: '', tiles: true };
const saved = load('settings', {});
let S = { ...DEF, ...saved };
if (!saved.v) {            // primera vez con el diseño 2: estilos nuevos por defecto (sin tocar lo demás)
  if (S.font === 'system') S.font = 'inter';
  if (S.tabs === 'line') S.tabs = 'classic';
  if (S.tstyle === 'plain') S.tstyle = 'cards';
  S.v = 2; put('settings', S);
}
// Colores de la barra de título de Windows por paleta: [franja de pestañas, barra de herramientas, texto]
const TB = { carbon: ['#09090b', '#151518', '#ececf0'], night: ['#060910', '#0e1320', '#e8ecf6'], forest: ['#070b09', '#0e1612', '#e7efea'],
  aurora: ['#050c12', '#0b1722', '#e6f0f3'], video: ['#04060c', '#04060c', '#eef2fb'], snow: ['#e6e6eb', '#fafafb', '#17171c'],
  paper: ['#e4dcc8', '#f7f2e6', '#2a251c'], ice: ['#dce5eb', '#f2f6f9', '#0f1d26'] };
let lastChrome = '';
const warm = u => { if (/^https?:/.test(u || '')) ipcRenderer.send('preconnect', u); };
let bms = load('bookmarks', SITES.map(([title, url]) => ({ title, url })));
let hist = load('history', []);
let downloads = [], tabs = [], active = null, closed = [], panelName = '', sel = -1, sugs = [], dragT = null;

function toURL(s) {
  s = (s || '').trim();
  if (!s) return '';
  if (s.startsWith('search:')) return ENG[S.engine] + encodeURIComponent(s.slice(7));
  if (/^(https?|file|data|blob|about):/i.test(s)) return s;
  if (/^(localhost|(\d{1,3}\.){3}\d{1,3})(:\d+)?([/?#]|$)/i.test(s)) return 'http://' + s;
  if (!/\s/.test(s) && /^[^\s/]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s)) return 'https://' + s;
  return ENG[S.engine] + encodeURIComponent(s);
}

let homeImg = load('homebg', ''), appliedBg = null;
// Fondo de vídeo (opcional). Solo se crea y se carga si lo eliges, y solo se reproduce mientras se ve la portada.
const MEDIA = location.pathname.includes('app.asar') ? '../media/' : 'media/';
let vEl = null;
function vidSync() {
  if (S.bg !== 'video') { if (vEl) { vEl.pause(); vEl.removeAttribute('src'); vEl.load(); vEl.remove(); vEl = null; } return; }
  if (!vEl) {
    vEl = document.createElement('video');
    vEl.id = 'bgv'; vEl.muted = true; vEl.loop = true; vEl.playsInline = true; vEl.disablePictureInPicture = true; vEl.preload = 'auto';
    vEl.setAttribute('aria-hidden', 'true'); vEl.poster = new URL(MEDIA + 'fondo.jpg', location.href).href;
    document.body.prepend(vEl);
  }
  const visible = $('#home').classList.contains('on') && !document.hidden;
  if (visible && S.anim) {
    if (!vEl.getAttribute('src')) vEl.src = new URL(MEDIA + 'fondo.mp4', location.href).href;
    vEl.play().catch(() => {});
  } else vEl.pause();
}
new MutationObserver(vidSync).observe($('#home'), { attributes: true, attributeFilter: ['class'] });
document.addEventListener('visibilitychange', vidSync);
function theme() {
  if (S.theme === 'dark') S.theme = 'carbon'; else if (S.theme === 'light') S.theme = 'snow';
  const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const id = S.theme === 'auto' ? (sysDark ? 'carbon' : 'snow') : (PALS.some(p => p[0] === S.theme) ? S.theme : 'carbon');
  const dark = PALS.find(p => p[0] === id)[4] === 1;
  const acc = S.accent === 'mono' ? (dark ? '#ececec' : '#1a1a1a') : (/^#[0-9a-f]{6}$/i.test(S.accent) ? S.accent : COLORS[0]);
  const n = parseInt(acc.slice(1), 16);
  const lum = (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114;
  const r = document.documentElement, st = r.style;
  r.dataset.t = dark ? 'dark' : 'light'; r.dataset.p = id; r.dataset.d = S.dens;
  st.setProperty('--acc', acc);
  st.setProperty('--on', lum > 150 ? '#06141a' : '#fff');
  st.setProperty('--r', RAD[+S.radius] || '10px');
  st.setProperty('--fs', (+S.fs || 13) + 'px');
  st.setProperty('--hs', S.hs);
  st.setProperty('--dim', (+S.dim || 0) / 100);
  st.setProperty('--font', FONTS[S.font] || FONTS.inter);
  const b = document.body.classList;
  b.toggle('noanim', !S.anim || matchMedia('(prefers-reduced-motion: reduce)').matches);
  b.toggle('nobar', !S.bar);
  b.toggle('nobtns', !S.btns);
  b.toggle('nophr', !S.phr);
  b.toggle('tiles-cards', S.tstyle === 'cards');
  b.toggle('vid', S.bg === 'video');
  b.toggle('nofoot', !S.foot);
  ['line', 'pill', 'classic'].forEach(k => b.toggle('tabs-' + k, S.tabs === k));
  const h = $('#home'), want = S.bg === 'image' && homeImg ? `url("${homeImg}")` : '';
  h.dataset.bg = S.bg === 'image' && !homeImg ? 'plain' : S.bg;
  if (appliedBg !== want) { appliedBg = want; h.style.backgroundImage = want; }
  vidSync();
  const tb = TB[id], ch = JSON.stringify({ color: S.tabs === 'line' ? tb[1] : tb[0], symbol: tb[2], height: $('#tabstrip').offsetHeight });
  if (ch !== lastChrome) { lastChrome = ch; ipcRenderer.send('chrome', JSON.parse(ch)); }
  ipcRenderer.send('theme', S.theme === 'auto' ? 'auto' : dark ? 'dark' : 'light');
}
const saveS = () => {
  put('settings', S); ipcRenderer.send('block', S.block); theme(); renderBar();
  if (active && active.home) renderHome();
  if (panelName === 'settings') { const st = $('#plist').scrollTop; renderPanel(); $('#plist').scrollTop = st; }
};

function toast(msg, ...btns) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${esc(msg)}</span>`;
  const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
  btns.forEach(([l, f, c]) => {
    const b = document.createElement('button');
    b.className = 'btn ' + (c || '');
    b.textContent = l;
    b.onclick = () => { f(); kill(); };
    t.append(b);
  });
  $('#toasts').append(t);
  if (!btns.length) setTimeout(kill, 2400);
}

// ───────── Pestañas ─────────
const persist = () => put('session', { u: tabs.map(t => t.home ? '' : t.pending || t.url), a: tabs.indexOf(active), p: tabs.map(t => t.pinned ? 1 : 0) });
function pinTab(t, on) {
  t.pinned = on;
  if (on) {                                       // las fijadas van al principio
    const n = tabs.filter(x => x.pinned && x !== t).length;
    tabs.splice(tabs.indexOf(t), 1); tabs.splice(n, 0, t);
    tabs.forEach(x => $('#tabs').append(x.el));
  }
  paint(t); persist(); requestAnimationFrame(fitTabs);
}
async function tabMenu(t) {
  const i = tabs.indexOf(t);
  const id = await ipcRenderer.invoke('popup', [
    { id: 'new', l: 'Nueva pestaña' }, { id: 'dup', l: 'Duplicar', on: !t.home }, { id: 'reload', l: 'Recargar', on: !t.home && !!t.wv }, '-',
    { id: 'pin', l: t.pinned ? 'Desfijar pestaña' : 'Fijar pestaña' }, { id: 'mute', l: t.muted ? 'Activar sonido' : 'Silenciar pestaña', on: !t.home && !!t.wv }, '-',
    { id: 'close', l: 'Cerrar' }, { id: 'others', l: 'Cerrar las demás', on: tabs.length > 1 }, { id: 'right', l: 'Cerrar las de la derecha', on: i < tabs.length - 1 }]);
  if (id === 'new') newTab();
  else if (id === 'dup') newTab(t.pending || t.url);
  else if (id === 'reload') { activate(t); reload(); }
  else if (id === 'pin') pinTab(t, !t.pinned);
  else if (id === 'mute') { t.muted = !t.muted; safe(() => t.wv.setAudioMuted(t.muted)); paint(t); }
  else if (id === 'close') closeTab(t);
  else if (id === 'others') tabs.filter(x => x !== t).forEach(closeTab);
  else if (id === 'right') tabs.slice(i + 1).forEach(closeTab);
}
const cycle = d => activate(tabs[(tabs.indexOf(active) + d + tabs.length) % tabs.length]);
const can = (t, f) => t.ready && safe(() => t.wv[f](), false);

function newTab(url, go = true) {
  const t = { url: '', title: '', fav: '', home: true, loading: false, muted: false, audible: false, zoom: 1, seen: Date.now(), dark: false, ready: false, err: null, wv: null, pending: null, key: null, el: document.createElement('div') };
  t.el.className = 'tab enter';
  t.el.draggable = true;
  t.el.innerHTML = `<i class="tbg"></i><span class="ico"><i class="g">${svg('globe')}</i><img hidden><i class="sp"></i></span><span class="ttl"></span><button class="snd" hidden></button><button class="x" title="Cerrar pestaña">${svg('x')}</button>`;
  $('img', t.el).onerror = () => { t.fav = ''; paint(t); };
  t.el.onclick = e => {
    if (e.target.closest('.x')) closeTab(t);
    else if (e.target.closest('.snd')) { t.muted = !t.muted; safe(() => t.wv.setAudioMuted(t.muted)); paint(t); }
    else activate(t);
  };
  t.el.onauxclick = e => { if (e.button === 1) closeTab(t); };
  t.el.oncontextmenu = e => { e.preventDefault(); tabMenu(t); };
  // Arrastrar para reordenar
  t.el.ondragstart = e => { dragT = t; e.dataTransfer.effectAllowed = 'move'; setTimeout(() => t.el.classList.add('drag')); };
  t.el.ondragover = e => {
    if (!dragT || dragT === t) return;
    e.preventDefault();
    const r = t.el.getBoundingClientRect();
    $('#tabs').insertBefore(dragT.el, e.clientX > r.left + r.width / 2 ? t.el.nextSibling : t.el);
  };
  t.el.ondragend = () => {
    t.el.classList.remove('drag');
    const o = [...$('#tabs').children];
    tabs.sort((a, b) => o.indexOf(a.el) - o.indexOf(b.el));
    dragT = null;
    persist();
  };
  t.el.addEventListener('animationend', () => t.el.classList.remove('enter'), { once: true });
  $('#tabs').append(t.el);
  tabs.push(t);
  fitTabs();
  // Las pestañas con URL se cargan al activarse (las demás quedan "dormidas")
  if (url) { const u = toURL(url); t.home = false; t.title = host(u); t.pending = u; }
  go ? activate(t) : paint(t);
  requestAnimationFrame(fitTabs);
  return t;
}

function activate(t) {
  if (!t) return;
  if (active && active !== t) { closeFind(); active.seen = Date.now(); }
  active = t;
  if (t.pending) { const u = t.pending; t.pending = null; return navigate(t, u); }
  tabs.forEach(x => { x.el.classList.toggle('active', x === t); x.wv?.classList.toggle('on', x === t && !x.home); });
  const h = $('#home');
  h.classList.remove('on');
  if (t.home) { renderHome(true); void h.offsetWidth; h.classList.add('on'); $('#hq').value = ''; $('#hq').focus(); }
  else if (t.wv) safe(() => t.wv.focus());
  progress(t.loading);
  t.el.scrollIntoView({ inline: 'nearest' });
  sync();
  persist();
}

function navigate(t, url) {
  t.home = false; t.err = null; t.url = url; t.title = host(url); t.el.classList.remove('zz');
  if (!t.wv) attach(t, url);
  else if (t.ready) Promise.resolve(safe(() => t.wv.loadURL(url))).catch(() => {});
  else t.wv.src = url;
  activate(t);
}

function attach(t, url) {
  const w = document.createElement('webview');
  w.setAttribute('partition', 'persist:web');
  w.setAttribute('allowpopups', '');
  w.setAttribute('src', url);
  t.wv = w;
  const on = (ev, f) => w.addEventListener(ev, f);
  on('dom-ready', () => { t.ready = true; safe(() => w.setZoomFactor(t.zoom)); if (t.dark) injectDark(t); sync(); });
  on('did-start-loading', () => { t.err = null; setLoading(t, true); sync(); });
  on('did-stop-loading', () => { setLoading(t, false); sync(); });
  on('did-navigate', e => { if (e.url.startsWith('chrome-error:')) return; t.url = e.url; pushHist(t); sync(); persist(); });
  on('did-navigate-in-page', e => { if (e.isMainFrame) { t.url = e.url; sync(); persist(); } });
  on('page-title-updated', e => {
    t.title = e.title; paint(t);
    if (hist[0] && hist[0].url === t.url) { hist[0].title = e.title; put('history', hist); }
  });
  on('page-favicon-updated', e => { t.fav = e.favicons[0] || ''; noteFav(t.url, t.fav); paint(t); });
  on('did-fail-load', e => {
    if (e.isMainFrame && e.errorCode !== -3) { t.err = { url: e.validatedURL, msg: `${e.errorDescription} (${e.errorCode})` }; sync(); }
  });
  on('media-started-playing', () => { t.audible = true; paint(t); });
  on('media-paused', () => { t.audible = false; paint(t); });
  on('found-in-page', e => {
    if (t === active) $('#fc').textContent = e.result.matches ? `${e.result.activeMatchOrdinal}/${e.result.matches}` : '0/0';
  });
  on('enter-html-full-screen', () => document.body.classList.add('fs'));
  on('leave-html-full-screen', () => document.body.classList.remove('fs'));
  $('#views').append(w);
}

const fitTabs = () => { const el = $('#tabs'), u = tabs.find(t => !t.pinned); el.style.setProperty('--n', tabs.length); if (u) el.classList.toggle('narrow', u.el.offsetWidth < 118); };
new ResizeObserver(fitTabs).observe($('#tabs'));
function paint(t) {
  const e = t.el, img = $('img', e), s = $('.snd', e);
  const name = t.home ? 'Nueva pestaña' : t.title || host(t.url) || 'Cargando…';
  $('.ttl', e).textContent = name;
  e.title = name;
  e.classList.toggle('loading', t.loading);
  e.classList.toggle('hasfav', !!t.fav && !t.home);
  e.classList.toggle('pin', !!t.pinned);
  if (t.fav && !t.home) { if (img.src !== t.fav) img.src = t.fav; img.hidden = false; } else img.hidden = true;
  s.hidden = !(t.audible || t.muted);
  s.innerHTML = svg(t.muted ? 'mute' : 'vol');
  s.title = t.muted ? 'Activar sonido' : 'Silenciar pestaña';
  if (t === active) document.title = name + ' — Aurora';
}

function sync() {
  const t = active;
  if (!t) return;
  const u = $('#url'), https = /^https:/.test(t.url);
  if (document.activeElement !== u) u.value = t.home ? '' : t.url;
  $('#lock').innerHTML = svg(t.home ? 'search' : https ? 'lock' : 'warn');
  $('#lock').className = t.home ? '' : https ? 'ok' : 'bad';
  const ud = $('#ud'), x = !t.home && t.url ? safe(() => new URL(t.url)) : null;
  ud.innerHTML = x && x.hostname ? `<b>${esc(x.hostname.replace(/^www\./, ''))}</b><span>${esc(x.pathname === '/' && !x.search ? '' : x.pathname + x.search)}</span>` : esc(t.home ? '' : t.url || '');
  $('#star').classList.toggle('on', !t.home && bms.some(b => b.url === t.url));
  $('#back').disabled = !(t.home && t.wv) && !can(t, 'canGoBack');
  $('#fwd').disabled = t.home || !can(t, 'canGoForward');
  $('#reload').innerHTML = svg(t.loading ? 'x' : 'reload');
  $('#err').classList.toggle('on', !!t.err && !t.home);
  if (t.err) $('#emsg').textContent = `${host(t.err.url)}: ${t.err.msg}`;
  paint(t);
}

function closeTab(t) {
  const i = tabs.indexOf(t);
  if (i < 0) return;
  if (tabs.length === 1) { put('session', null); return window.close(); }
  const u = t.pending || (!t.home && t.url);
  if (u) closed.push(u);
  tabs.splice(i, 1);
  fitTabs();
  t.el.classList.add('closing');
  setTimeout(() => { t.el.remove(); fitTabs(); }, 270);
  t.wv?.remove();
  if (t === active) activate(tabs[Math.min(i, tabs.length - 1)]);
  persist();
}

// ───────── Carga, navegación, zoom, búsqueda ─────────
function setLoading(t, v) { t.loading = v; paint(t); if (t === active) progress(v); }

let pt, pw = 0, pon = false;
function progress(on) {
  if (on === pon) return;
  pon = on;
  clearInterval(pt);
  const b = $('#bar');
  if (on) {
    pw = 12; b.classList.add('run'); b.style.opacity = 1; b.style.width = pw + '%';
    pt = setInterval(() => { pw += (92 - pw) * .07; b.style.width = pw + '%'; }, 180);
  } else {
    b.style.width = '100%';
    setTimeout(() => { if (!pon) { b.style.opacity = 0; setTimeout(() => { if (!pon) { b.style.width = '0'; b.classList.remove('run'); } }, 350); } }, 250);
  }
}

function reload(hard) {
  const t = active;
  if (!t.wv || t.home) return;
  if (t.err) return navigate(t, t.err.url);
  safe(() => t.loading ? t.wv.stop() : hard ? t.wv.reloadIgnoringCache() : t.wv.reload());
}
function back() {
  const t = active;
  if (t.home && t.wv) { t.home = false; activate(t); }
  else if (t.wv) safe(() => t.wv.goBack());
}
function goHome() { const t = active; t.home = true; t.err = null; activate(t); }

function zoom(d) {
  const t = active;
  if (!t.wv || t.home) return;
  t.zoom = d ? Math.min(3, Math.max(.3, +(t.zoom + d).toFixed(2))) : 1;
  safe(() => t.wv.setZoomFactor(t.zoom));
  toast(`Zoom ${Math.round(t.zoom * 100)} %`);
}

function openFind() { const q = $('#fq'); $('#find').classList.add('on'); q.focus(); q.select(); }
function closeFind() {
  $('#find').classList.remove('on');
  if (active && active.wv && active.ready) safe(() => active.wv.stopFindInPage('clearSelection'));
}
function doFind(fw = true, next = false) {
  const t = active, q = $('#fq').value;
  if (!t.wv || t.home || !t.ready) return;
  if (!q) { safe(() => t.wv.stopFindInPage('clearSelection')); $('#fc').textContent = '0/0'; return; }
  safe(() => t.wv.findInPage(q, { forward: fw, findNext: next }));
  $('#fq').focus();
}

const DARK = 'html{filter:invert(1) hue-rotate(180deg)!important;background:#fff}img,video,canvas,picture{filter:invert(1) hue-rotate(180deg)!important}';
async function injectDark(t) { try { t.key = await t.wv.insertCSS(DARK); } catch {} }
async function pageDark() {
  const t = active;
  if (!t.wv || t.home || !t.ready) return;
  t.dark = !t.dark;
  if (t.dark) await injectDark(t);
  else if (t.key) { try { await t.wv.removeInsertedCSS(t.key); } catch {} t.key = null; }
  toast(t.dark ? 'Modo oscuro de la página activado' : 'Modo oscuro de la página desactivado');
}

// ───────── Marcadores e historial ─────────
function toggleBm() {
  const t = active;
  if (t.home || !t.url) return;
  const i = bms.findIndex(b => b.url === t.url);
  if (i >= 0) bms.splice(i, 1); else bms.unshift({ title: t.title || host(t.url), url: t.url, fav: t.fav });
  put('bookmarks', bms);
  renderBar();
  sync();
  const s = $('#star');
  s.classList.remove('pop'); void s.offsetWidth;
  if (i < 0) s.classList.add('pop');
  toast(i < 0 ? 'Marcador guardado' : 'Marcador eliminado');
}

function renderBar() {
  $('#bmbar').innerHTML = bms.map((b, i) => `<div class="bm" data-u="${esc(b.url)}" data-ix="${i}" title="${esc(b.title)}">${av(b.url)}<span class="t">${esc(b.title)}</span><button class="bx" title="Quitar marcador">${svg('x')}</button></div>`).join('')
    || '<span class="hint">Pulsa la estrella de la barra de direcciones para guardar una página.</span>';
}
$('#bmbar').onclick = e => {
  const b = e.target.closest('.bm');
  if (!b) return;
  if (e.target.closest('.bx')) { bms.splice(+b.dataset.ix, 1); put('bookmarks', bms); renderBar(); sync(); }
  else navigate(active, b.dataset.u);
};
$('#bmbar').onauxclick = e => { const b = e.target.closest('.bm'); if (b && e.button === 1) newTab(b.dataset.u); };

function pushHist(t) {
  if (!/^https?:/.test(t.url)) return;
  hist = hist.filter(h => h.url !== t.url);
  hist.unshift({ title: t.title || host(t.url), url: t.url, time: Date.now() });
  hist.length = Math.min(hist.length, 400);
  put('history', hist);
}

// ───────── Barra de direcciones ─────────
const urlEl = $('#url');
function go(u) { if (!u) return; urlEl.blur(); navigate(active, u); }

const hl = (s, q) => { const i = q ? s.toLowerCase().indexOf(q.toLowerCase()) : -1; return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<em>' + esc(s.slice(i, i + q.length)) + '</em>' + esc(s.slice(i + q.length)); };
function suggest() {
  const q = urlEl.value.trim(), box = $('#sug');
  sel = 0;
  if (!q) { box.classList.remove('on'); return; }
  const ql = q.toLowerCase(), seen = new Set();
  const m = [...bms, ...hist].filter(x => (x.title + ' ' + x.url).toLowerCase().includes(ql) && !seen.has(x.url) && seen.add(x.url)).slice(0, 6);
  const isUrl = !(/\s/.test(q) || !/\./.test(q));
  sugs = [
    { u: toURL(q), t: isUrl ? q : `Buscar «${q}»`, s: isUrl ? 'Ir a la dirección' : `Buscar con ${S.engine}`, ic: isUrl ? 'globe' : 'search' },
    ...m.map(x => ({ u: x.url, t: x.title || x.url, s: host(x.url), ic: bms.includes(x) ? 'bookmark' : 'clock', hl: 1 }))
  ];
  if (sugs[0].u.startsWith(ENG[S.engine])) warm(sugs[0].u);
  if (sugs[1]) warm(sugs[1].u);
  const row = (s, i) => `<div class="si${i === 0 ? ' sel' : ''}" data-ix="${i}"><span class="sic">${svg(s.ic)}</span><span class="st"><b>${s.hl ? hl(s.t, q) : esc(s.t)}</b><small>${esc(s.s || '')}</small></span><kbd>↵</kbd></div>`;
  box.innerHTML = row(sugs[0], 0) + (m.length ? '<div class="sh">Marcadores e historial</div>' : '') + sugs.slice(1).map((s, i) => row(s, i + 1)).join('');
  box.classList.add('on');
}
urlEl.onfocus = () => { warm(ENG[S.engine]); setTimeout(() => urlEl.select()); };
urlEl.oninput = suggest;
urlEl.onblur = () => { $('#sug').classList.remove('on'); sync(); };
urlEl.onkeydown = e => {
  const n = sugs.length, open = $('#sug').classList.contains('on');
  if (e.key === 'Enter') go(open && sel >= 0 && sugs[sel] ? sugs[sel].u : toURL(urlEl.value));
  else if (e.key === 'Escape') urlEl.blur();
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && open && n) {
    e.preventDefault();
    sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
    [...$('#sug').querySelectorAll('.si')].forEach((x, i) => x.classList.toggle('sel', i === sel));
  }
};
$('#sug').onmousedown = e => { e.preventDefault(); const s = e.target.closest('.si'); if (s) go(sugs[+s.dataset.ix].u); };

// ───────── Página de inicio ─────────
let lastTiles = '';
const fmtTime = d => d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
let blockedTotal = load('blocked', 0);
const updShield = () => {
  $('#shield').innerHTML = svg('shield') + (!S.block ? 'Protección desactivada' : !blockedTotal ? 'Protección activa'
    : `${blockedTotal.toLocaleString('es')} ${blockedTotal === 1 ? 'rastreador bloqueado' : 'rastreadores bloqueados'}`);
};
ipcRenderer.on('blocked', (_, n) => { blockedTotal += n; put('blocked', blockedTotal); if ($('#home').classList.contains('on')) updShield(); });
function renderHome(force) {
  const d = new Date(), h = d.getHours(), nm = (S.name || '').trim();
  $('#hello').textContent = (h < 6 || h >= 21 ? 'Buenas noches' : h < 13 ? 'Buenos días' : 'Buenas tardes') + (nm ? ', ' + nm : '');
  $('#greet').textContent = d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#clock').textContent = fmtTime(d);
  $('#hello').hidden = !S.hello; $('#greet').hidden = !S.date; $('#clock').hidden = !S.clock; $('#tiles').hidden = !S.tiles;
  $('#eng').innerHTML = `${esc(S.engine)}${svg('down')}`;
  updShield();
  const t = bms.slice(0, 8).map((b, i) => `<div class="tile" style="--i:${i}" data-u="${esc(b.url)}">${av(b.url)}<span class="n">${esc(b.title)}</span></div>`).join('');
  if (force || t !== lastTiles) { lastTiles = t; $('#tiles').innerHTML = t; }
}
setInterval(() => { if ($('#home').classList.contains('on') && $('#clock').textContent !== fmtTime(new Date())) renderHome(); }, 10000);
$('#eng').onclick = async () => {
  const id = await ipcRenderer.invoke('popup', Object.keys(ENG).map(k => ({ id: k, l: k, chk: k === S.engine })));
  if (id && ENG[id]) { S.engine = id; saveS(); $('#hq').focus(); }
};
$('#tiles').onclick = e => { const t = e.target.closest('.tile'); if (t) navigate(active, t.dataset.u); };
$('#hq').addEventListener('input', () => warm(ENG[S.engine]));
$('#hq').addEventListener('focus', () => warm(ENG[S.engine]));
$('#hform').onsubmit = e => { e.preventDefault(); go(toURL($('#hq').value)); };

// ───────── Panel lateral: historial, marcadores, descargas, ajustes ─────────
const PT = [['history', 'Historial', 'clock'], ['bookmarks', 'Marcadores', 'bookmark'], ['downloads', 'Descargas', 'dl'], ['settings', 'Ajustes', 'gear']];
const emptyH = (ic, t) => `<div class="empty">${svg(ic)}<span>${t}</span></div>`;
const closePanel = () => $('#panel').classList.remove('open');
function openPanel(n) {
  if (panelName === n && $('#panel').classList.contains('open')) return closePanel();
  panelName = n;
  $('#panel').classList.add('open');
  $('#pq').value = '';
  renderPanel();
}

const dlRow = d => {
  const busy = d.state === 'progressing', p = d.total ? Math.round(d.received / d.total * 100) : 0;
  const mb = n => (n / 1048576).toFixed(1);
  const sub = busy ? (d.total ? `${p} % de ${mb(d.total)} MB` : `${mb(d.received)} MB`)
    : d.state === 'completed' ? 'Completa, clic para abrir' : d.state === 'cancelled' ? 'Cancelada' : 'Interrumpida';
  return `<div class="pi" data-dl="${d.id}"><span class="av" style="--h:170">${svg('dl')}</span><div class="pt"><b>${esc(d.name)}</b><small>${sub}</small>${busy ? `<div class="prog"><i style="--p:${p}%"></i></div>` : ''}</div><button class="ib" title="${busy ? 'Cancelar' : 'Quitar de la lista'}">${svg('x')}</button></div>`;
};

function settingsHTML() {
  const seg = (k, o) => `<div class="seg" data-k="${k}">${o.map(([v, l]) => `<button data-v="${v}" class="${String(S[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const tg = (k, l, d = '') => `<label class="tg"><span><b>${l}</b>${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" data-k="${k}" ${S[k] ? 'checked' : ''}></label>`;
  const pal = `<div class="pal" data-k="theme"><button data-v="auto" class="${S.theme === 'auto' ? 'on' : ''}"><i style="--b:linear-gradient(90deg,#0e0e0f 50%,#f7f7f5 50%);--p:linear-gradient(90deg,#1a1a1c 50%,#fff 50%)"></i>Auto</button>${PALS.map(([id, l, b, p]) => `<button data-v="${id}" class="${S.theme === id ? 'on' : ''}"><i style="--b:${b};--p:${p}"></i>${l}</button>`).join('')}</div>`;
  const custom = S.accent !== 'mono' && !COLORS.includes(S.accent);
  const sw = `<div class="sw" data-k="accent"><button data-v="mono" class="mono ${S.accent === 'mono' ? 'on' : ''}" title="Monocromo"></button>${COLORS.map(c => `<button data-v="${c}" class="${S.accent === c ? 'on' : ''}" style="color:${c};background:${c}" title="${c}"></button>`).join('')}<label class="${custom ? 'on' : ''}" title="Color propio"><input type="color" data-k="accent" value="${custom ? S.accent : '#35e0b0'}"></label></div>`;
  const dimUi = `<h5>Oscurecer el fondo</h5><div class="rng"><input type="range" min="0" max="90" step="5" data-k="dim" value="${S.dim}"><span id="dimv">${S.dim}%</span></div>`;
  const img = S.bg === 'image' ? `<div class="setb row"><button class="btn ghost" data-do="pick-bg">${homeImg ? 'Cambiar imagen' : 'Elegir imagen'}</button>${homeImg ? '<button class="btn ghost" data-do="clear-bg">Quitar</button>' : ''}</div>` + dimUi
    : S.bg === 'video' ? dimUi + (S.anim ? '' : '<p class="note">Con las animaciones desactivadas solo se ve una imagen fija del vídeo.</p>') : '';
  const sec = (id, ic, t, body) => `<section class="card" id="s-${id}"><header>${svg(ic)}<h4>${t}</h4></header>${body}</section>`;
  const nav = [['look', 'Aspecto'], ['bars', 'Barras'], ['home', 'Portada'], ['web', 'Web'], ['priv', 'Privacidad'], ['about', 'Acerca']];
  return `<div class="set"><nav class="snav">${nav.map(([k, l], i) => `<button data-sn="s-${k}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</nav>`
  + sec('look', 'brush', 'Aspecto', `<h5>Paleta</h5>${pal}
<h5>Color de acento</h5>${sw}
<h5>Esquinas</h5>${seg('radius', [['0', 'Cuadradas'], ['1', 'Suaves'], ['2', 'Redondas'], ['3', 'Muy redondas']])}
<h5>Densidad</h5>${seg('dens', [['0', 'Compacta'], ['1', 'Normal'], ['2', 'Amplia']])}
<h5>Tamaño del texto</h5>${seg('fs', [['12', 'Pequeño'], ['13', 'Normal'], ['14', 'Grande'], ['15', 'Muy grande']])}
<h5>Tipografía</h5>${seg('font', [['inter', 'Inter'], ['system', 'Sistema'], ['modern', 'Moderna'], ['serif', 'Serif'], ['mono', 'Mono']])}`)
  + sec('bars', 'layout', 'Barras', `<h5>Estilo de pestañas</h5>${seg('tabs', [['classic', 'Clásica'], ['pill', 'Píldora'], ['line', 'Línea']])}
${tg('bar', 'Barra de marcadores', 'Tus sitios favoritos bajo la barra de direcciones')}${tg('btns', 'Botones de descargas e historial', 'Accesos rápidos en la barra de herramientas')}`)
  + sec('home', 'house', 'Portada', `<h5>Fondo</h5>${seg('bg', [['plain', 'Liso'], ['gradient', 'Degradado'], ['grid', 'Puntos'], ['aurora', 'Aurora'], ['video', 'Vídeo'], ['image', 'Imagen']])}${img}
<h5>Tu nombre</h5><input class="txt" type="text" data-k="name" maxlength="24" placeholder="Para saludarte por tu nombre" value="${esc(S.name)}" spellcheck="false">
<h5>Tamaño del reloj y el saludo</h5>${seg('hs', [['0.75', 'Pequeño'], ['1', 'Normal'], ['1.3', 'Grande']])}
${tg('clock', 'Reloj')}${tg('hello', 'Saludo')}${tg('date', 'Fecha')}${tg('phr', 'Frases animadas', 'Se escriben y se borran solas bajo el saludo')}${tg('tiles', 'Accesos directos')}${tg('foot', 'Pie de la portada', 'Protección y atajo para escribir una dirección')}
<h5>Estilo de accesos</h5>${seg('tstyle', [['cards', 'Tarjetas'], ['plain', 'Sin tarjeta']])}
<h5>Tus frases</h5><textarea class="txt" data-k="phrases" maxlength="900" spellcheck="false" placeholder="Una por línea. Si lo dejas vacío salen las de Aurora.">${esc(S.phrases)}</textarea>
<p class="note">Se escriben y se borran solas en la portada, en el orden que pongas.</p>`)
  + sec('web', 'sliders', 'Navegador', `<h5>Buscador</h5>${seg('engine', Object.keys(ENG).map(k => [k, k]))}
${tg('anim', 'Animaciones', 'Transiciones y efectos suaves en toda la interfaz')}${tg('block', 'Bloquear anuncios y rastreadores', 'Las páginas cargan más rápido y con menos seguimiento')}`)
  + sec('priv', 'shield', 'Privacidad', `<div class="stat"><b>${blockedTotal.toLocaleString('es')}</b><span>rastreadores bloqueados</span></div>
<div class="setb"><button class="btn ghost" data-do="clear-hist">Borrar historial</button><button class="btn ghost" data-do="clear-data">Borrar cookies y caché</button></div>`)
  + sec('about', 'info', 'Acerca de Aurora', `<div class="about"><img src="build/icon.png" alt=""><div><b>Aurora</b><small>Versión ${esc(APP_V)}</small><small>Chromium ${esc(process.versions.chrome.split('.')[0])} · Electron ${esc(process.versions.electron.split('.')[0])}</small></div></div>
<div class="setb"><button class="btn ghost" data-do="reset-look">Restablecer el aspecto</button></div>`)
  + '</div>';
}
const APP_V = safe(() => require('./package.json').version, '2.0.0');
function snavSync() {
  const l = $('#plist'), cards = [...l.querySelectorAll('.card')];
  if (!cards.length) return;
  let cur = cards[0].id;
  cards.forEach(c => { if (c.offsetTop - l.offsetTop <= l.scrollTop + 70) cur = c.id; });
  l.querySelectorAll('[data-sn]').forEach(b => b.classList.toggle('on', b.dataset.sn === cur));
}
$('#plist').addEventListener('scroll', () => { if (panelName === 'settings') snavSync(); }, { passive: true });

function renderPanel() {
  const q = $('#pq').value.toLowerCase();
  const flt = a => a.filter(x => !q || (x.title + ' ' + x.url).toLowerCase().includes(q)).slice(0, 150);
  const fmt = t => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const row = (x, right) => `<div class="pi" data-u="${esc(x.url)}">${av(x.url)}<div class="pt"><b>${esc(x.title || x.url)}</b><small>${esc(host(x.url))}</small></div>${right ? `<time>${esc(right)}</time>` : ''}<button class="ib" title="Quitar">${svg('x')}</button></div>`;
  let h;
  if (panelName === 'history') {
    h = flt(hist).map(x => row(x, fmt(x.time))).join('') || emptyH('clock', 'Aún no hay historial.<br>Las páginas que visites aparecerán aquí.');
    if (hist.length) h += '<div class="setb"><button class="btn ghost" data-do="clear-hist">Borrar historial</button></div>';
  } else if (panelName === 'bookmarks') {
    h = flt(bms).map(x => row(x)).join('') || emptyH('bookmark', 'Pulsa la estrella de la barra de direcciones<br>para guardar una página.');
  } else if (panelName === 'downloads') {
    h = downloads.map(dlRow).join('') || emptyH('dl', 'Las descargas aparecerán aquí.');
  } else h = settingsHTML();
  $('#ptabs').innerHTML = PT.map(([k, l, ic]) => `<button data-p="${k}" title="${l}" class="${k === panelName ? 'on' : ''}">${svg(ic)}<span>${l}</span></button>`).join('');
  $('#pq').hidden = panelName === 'downloads' || panelName === 'settings';
  $('#plist').innerHTML = h;
  if (panelName === 'settings') snavSync();
}

$('#ptabs').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { panelName = b.dataset.p; $('#pq').value = ''; renderPanel(); } };
$('#pq').oninput = renderPanel;
$('#px').onclick = closePanel;
$('#plist').onchange = e => { const el = e.target, k = el.dataset.k; if (k && el.type === 'checkbox') { S[k] = el.checked; saveS(); } };
// Controles que se actualizan al instante sin redibujar el panel (deslizador, color, texto)
$('#plist').oninput = e => {
  const el = e.target, k = el.dataset.k;
  if (!k) return;
  if (el.type === 'range') { S[k] = +el.value; const v = $('#dimv'); if (v) v.textContent = el.value + '%'; }
  else if (el.type === 'color') { S[k] = el.value; el.closest('.sw').querySelectorAll('button').forEach(b => b.classList.remove('on')); el.parentElement.classList.add('on'); }
  else if (el.type === 'text' || el.tagName === 'TEXTAREA') S[k] = el.value;
  else return;
  put('settings', S); theme();
  if (k === 'name' && active && active.home) renderHome();
};
function pickBg() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => {
    const f = i.files[0]; if (!f) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, 1920 / img.width), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      for (const q of [.82, .6, .4]) {
        try { const d = c.toDataURL('image/jpeg', q); put('homebg', d); homeImg = d; S.bg = 'image'; appliedBg = null; return saveS(); } catch {}
      }
      toast('La imagen es demasiado grande');
    };
    img.onerror = () => toast('No se pudo abrir esa imagen');
    img.src = url;
  };
  i.click();
}
$('#plist').onclick = e => {
  const g = e.target.closest('[data-k]'), v = e.target.closest('button[data-v]');
  if (g && v) {
    const k = g.dataset.k, nv = v.dataset.v;
    if (k === 'theme') { if (nv === 'video') S.bg = 'video'; else if (S.theme === 'video' && S.bg === 'video') S.bg = 'plain'; }
    S[k] = nv; return saveS();
  }
  const sn = e.target.closest('[data-sn]');
  if (sn) { $('#' + sn.dataset.sn).scrollIntoView({ behavior: S.anim ? 'smooth' : 'auto', block: 'start' }); return; }
  const d = e.target.closest('[data-do]');
  if (d) {
    const w = d.dataset.do;
    if (w === 'pick-bg') return pickBg();
    if (w === 'clear-bg') { homeImg = ''; localStorage.removeItem('homebg'); S.bg = 'plain'; return saveS(); }
    if (w === 'reset-look') { Object.assign(S, LOOK); saveS(); return toast('Aspecto restablecido'); }
    if (w === 'clear-hist') { hist = []; put('history', hist); toast('Historial borrado'); }
    else { ipcRenderer.send('clear-data'); toast('Cookies y caché borrados'); }
    return renderPanel();
  }
  const r = e.target.closest('.pi');
  if (!r) return;
  const rm = e.target.closest('.ib'), x = r.dataset.dl && downloads.find(y => y.id === r.dataset.dl);
  if (x) {
    if (rm) { if (x.state === 'progressing') ipcRenderer.send('dl-cancel', x.id); else downloads = downloads.filter(y => y !== x); renderPanel(); }
    else if (x.state === 'completed') shell.openPath(x.path);
    return;
  }
  if (rm) {
    if (panelName === 'history') { hist = hist.filter(h => h.url !== r.dataset.u); put('history', hist); }
    else { bms = bms.filter(b => b.url !== r.dataset.u); put('bookmarks', bms); renderBar(); sync(); }
    return renderPanel();
  }
  navigate(active, r.dataset.u);
};

// ───────── Menú y acciones (también las usan los atajos de teclado) ─────────
const MENU = [
  ['Nueva pestaña', 'Ctrl+T', 'new-tab', 'plus'], ['Reabrir pestaña cerrada', 'Ctrl+Shift+T', 'reopen-tab', 'undo'], 0,
  ['Historial', 'Ctrl+H', 'history', 'clock'], ['Marcadores', '', 'bookmarks', 'bookmark'], ['Descargas', 'Ctrl+J', 'downloads', 'dl'], 0,
  ['Buscar en la página', 'Ctrl+F', 'find', 'search'], ['Modo oscuro de la página', '', 'page-dark', 'moon'], ['Copiar dirección', '', 'copy', 'copy'], ['Imprimir', 'Ctrl+P', 'print', 'print'], 0,
  { zoom: 1 }, ['Pantalla completa', 'F11', 'fullscreen', 'expand'], ['Herramientas de desarrollo', 'F12', 'devtools', 'code'], 0,
  ['Ajustes', '', 'settings', 'gear']
];
$('#menu').innerHTML = MENU.map(m => !m ? '<hr>' : m.zoom
  ? `<div class="zoomrow">${svg('zin')}<span>Zoom</span><button class="ib" data-a="zoom-out" title="Alejar">${svg('minus')}</button><output id="zv">100%</output><button class="ib" data-a="zoom-in" title="Acercar">${svg('plus')}</button></div>`
  : `<button data-a="${m[2]}">${svg(m[3])}${m[0]}<kbd>${m[1]}</kbd></button>`).join('');
const zv = () => { const o = $('#zv'); if (o) o.textContent = Math.round(((active && active.zoom) || 1) * 100) + ' %'; };
$('#menu').onclick = e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  if (/^zoom/.test(b.dataset.a)) { run(b.dataset.a); zv(); return; }
  $('#menu').classList.remove('on'); run(b.dataset.a);
};
$('#menubtn').onclick = e => { e.stopPropagation(); $('#menu').classList.toggle('on'); zv(); };
document.addEventListener('click', e => { if (!e.target.closest('#menu')) $('#menu').classList.remove('on'); });
window.addEventListener('blur', () => $('#menu').classList.remove('on'));

const A = {
  'new-tab': u => newTab(u),
  'close-tab': () => closeTab(active),
  'reopen-tab': () => closed.length && newTab(closed.pop()),
  'focus-url': () => urlEl.focus(),
  reload: () => reload(), 'hard-reload': () => reload(true),
  find: openFind, bookmark: toggleBm,
  history: () => openPanel('history'), bookmarks: () => openPanel('bookmarks'),
  downloads: () => openPanel('downloads'), settings: () => openPanel('settings'),
  'bookmarks-bar': () => { S.bar = !S.bar; saveS(); },
  'page-dark': pageDark,
  copy: () => { if (active.url) { ipcRenderer.send('copy', active.url); toast('Dirección copiada'); } },
  devtools: () => { const w = active.wv; if (w && active.ready) safe(() => w.isDevToolsOpened() ? w.closeDevTools() : w.openDevTools()); },
  print: () => active.wv && safe(() => active.wv.print()),
  back, forward: () => safe(() => active.wv.goForward()), home: goHome,
  'next-tab': () => cycle(1), 'prev-tab': () => cycle(-1),
  'zoom-in': () => zoom(.1), 'zoom-out': () => zoom(-.1), 'zoom-reset': () => zoom(0),
  fullscreen: () => ipcRenderer.send('fullscreen')
};
function run(a, arg) {
  const m = /^tab-(\d)$/.exec(a);
  if (m) return activate(+m[1] === 9 ? tabs[tabs.length - 1] : tabs[m[1] - 1]);
  if (A[a]) A[a](arg);
}

// ───────── Conexiones de la interfaz ─────────
$('#back').onclick = () => back();
$('#fwd').onclick = () => run('forward');
$('#reload').onclick = () => reload();
$('#homebtn').onclick = () => goHome();
$('#star').onclick = () => toggleBm();
$('#newtab').onclick = () => newTab();
$('#hisbtn').onclick = () => openPanel('history');
$('#dlbtn').onclick = () => openPanel('downloads');
$('#retry').onclick = () => { if (active.err) navigate(active, active.err.url); };
$('#ehome').onclick = () => goHome();
$('#tabstrip').ondblclick = e => { if (e.target.id === 'tabstrip') newTab(); };
$('#fq').oninput = () => doFind(true, false);
$('#fq').onkeydown = e => { if (e.key === 'Enter') doFind(!e.shiftKey, true); if (e.key === 'Escape') closeFind(); };
$('#fnext').onclick = () => doFind(true, true);
$('#fprev').onclick = () => doFind(false, true);
$('#fx').onclick = () => closeFind();
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePanel(); $('#menu').classList.remove('on'); } });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => e.preventDefault());

ipcRenderer.on('action', (_, a, arg) => run(a, arg));
ipcRenderer.on('perm', (_, id, h, what) => toast(`${h || 'Un sitio'} quiere ${what}`,
  ['Permitir', () => ipcRenderer.send('perm-reply', id, true)],
  ['Bloquear', () => ipcRenderer.send('perm-reply', id, false), 'ghost']));
ipcRenderer.on('dl', (_, d) => {
  const i = downloads.findIndex(x => x.id === d.id);
  if (i < 0) { downloads.unshift(d); toast(`Descarga iniciada: ${d.name}`); } else downloads[i] = d;
  if (d.state === 'completed') toast(`Descarga completa: ${d.name}`);
  $('#dlbtn').classList.toggle('busy', downloads.some(x => x.state === 'progressing'));
  if (panelName === 'downloads' && $('#panel').classList.contains('open')) renderPanel();
});

// ───────── Pestañas dormidas: liberan memoria si llevan 10 min sin usarse ─────────
setInterval(() => {
  const now = Date.now();
  tabs.forEach(t => {
    if (t === active || !t.wv || t.home || t.audible || t.loading || !/^https?:/.test(t.url) || now - t.seen < 600000) return;
    t.pending = t.url; t.wv.remove(); t.wv = null; t.ready = false; t.key = null; t.err = null;
    t.el.classList.add('zz');
    paint(t);
  });
}, 60000);
const hover = e => { const el = e.target.closest('[data-u]'); if (el) warm(el.dataset.u); };
$('#tiles').addEventListener('mouseover', hover);
$('#bmbar').addEventListener('mouseover', hover);

// ───────── Frases de la portada: se escriben y se borran solas ─────────
function startTyper() {
  const out = $('#twt'), box = $('#tw');
  const rest = ['¿Qué quieres descubrir?', 'Pregunta lo que quieras', '¿Qué te pica la curiosidad?', 'Hoy es un buen día para aprender algo nuevo',
    '¿Buscamos algo juntos?', 'Tu próxima idea empieza aquí', 'Escribe y encuentra al instante'];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const defList = ['¿Qué buscamos hoy?', ...rest];
  const phList = () => { const c = (S.phrases || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 30); return c.length ? c : defList; };
  let i = 0, n = 0, del = false;
  const next = (ms) => setTimeout(tick, ms);
  function tick() {
    if (!$('#home').classList.contains('on') || !S.phr) return next(400);   // sin portada visible no gasta nada
    const list = phList();
    if (!S.anim) {                                                // animaciones desactivadas en Aurora: frase fija
      out.textContent = list[0]; box.classList.remove('typing'); i = 0; n = 0; del = false; return next(1000);
    }
    if (i >= list.length) i = 0;
    const full = list[i];
    if (!del) {
      n++; out.textContent = full.slice(0, n); box.classList.add('typing');
      if (n >= full.length) { del = true; box.classList.remove('typing'); return next(1900); }  // pausa leyendo, cursor parpadeando
      return next(45 + Math.random() * 55);
    }
    n--; out.textContent = full.slice(0, n); box.classList.add('typing');
    if (n <= 0) { del = false; i = (i + 1) % list.length; box.classList.remove('typing'); return next(450); }
    next(22 + Math.random() * 22);
  }
  next(500);
}

// ───────── Arranque ─────────
icons();
theme();
ipcRenderer.send('block', S.block);
warm(ENG[S.engine]);
renderBar();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
const ses = load('session', null);
startTyper();
if (ses && ses.u && ses.u.length) { ses.u.forEach((u, i) => { const t = newTab(u, false); if (ses.p && ses.p[i]) pinTab(t, true); }); activate(tabs[ses.a] || tabs[0]); }
else newTab();
