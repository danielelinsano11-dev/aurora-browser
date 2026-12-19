const { app, BrowserWindow, Menu, ipcMain, session, clipboard, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

// Rendimiento: pintar con la GPU y sin copias intermedias
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

let win, ws;
const send = (...a) => win && !win.isDestroyed() && win.webContents.send(...a);
const nav = wc => wc.navigationHistory || wc; // compatible con versiones nuevas y antiguas de Electron

// Atajos: se capturan aquí para que funcionen aunque el foco esté dentro de una página web
const KEYS = {
  'ctrl+t': 'new-tab', 'ctrl+w': 'close-tab', 'ctrl+shift+t': 'reopen-tab', 'ctrl+l': 'focus-url', 'alt+d': 'focus-url',
  'ctrl+r': 'reload', f5: 'reload', 'ctrl+shift+r': 'hard-reload', 'ctrl+f': 'find', 'ctrl+d': 'bookmark',
  'ctrl+h': 'history', 'ctrl+j': 'downloads', 'ctrl+shift+b': 'bookmarks-bar', f12: 'devtools', 'ctrl+shift+i': 'devtools',
  'ctrl+p': 'print', 'alt+arrowleft': 'back', 'alt+arrowright': 'forward', 'ctrl+tab': 'next-tab', 'ctrl+shift+tab': 'prev-tab',
  'ctrl+plus': 'zoom-in', 'ctrl+minus': 'zoom-out', 'ctrl+0': 'zoom-reset', f11: 'fullscreen'
};
const ASK = {
  media: 'usar tu cámara o micrófono', geolocation: 'saber tu ubicación', notifications: 'enviarte notificaciones',
  'clipboard-read': 'leer tu portapapeles', 'display-capture': 'compartir tu pantalla', midi: 'usar dispositivos MIDI'
};
// Anuncios y rastreadores: no se descargan (páginas más rápidas y ligeras). Se puede desactivar en Ajustes.
const TRACKERS = ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'google-analytics.com', 'adservice.google.com',
  'adnxs.com', 'adsrvr.org', 'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com', 'scorecardresearch.com', 'quantserve.com',
  'quantcount.com', 'amazon-adsystem.com', 'rubiconproject.com', 'pubmatic.com', 'openx.net', 'casalemedia.com', 'moatads.com',
  'adform.net', 'smartadserver.com', '2mdn.net', 'advertising.com', 'adsafeprotected.com', 'serving-sys.com', 'bidswitch.net',
  'contextweb.com', 'lijit.com', 'sharethrough.com', 'teads.tv', 'media.net', 'yieldmo.com', 'triplelift.com', '33across.com',
  'indexww.com', 'spotxchange.com', 'tapad.com', 'krxd.net', 'bluekai.com', 'demdex.net', 'exelator.com', 'rlcdn.com', 'agkn.com',
  'mathtag.com', 'adsymptotic.com', 'liadm.com', 'hotjar.com', 'mouseflow.com', 'crazyegg.com', 'fullstory.com', 'clarity.ms',
  'ads-twitter.com', 'analytics.tiktok.com', 'bat.bing.com', 'px.ads.linkedin.com', 'ads.linkedin.com'];
let blockOn = true, blocked = 0, blockedTimer = null;
const isWin = process.platform === 'win32';
const warmed = new Map();
const asks = new Map(), dls = new Map();
let askId = 0;

function track(item) {
  const id = Date.now() + Math.random().toString(36).slice(2, 5);
  let p = path.join(app.getPath('downloads'), item.getFilename());
  const { dir, name, ext } = path.parse(p);
  for (let n = 1; fs.existsSync(p); n++) p = path.join(dir, `${name} (${n})${ext}`);
  item.setSavePath(p);
  dls.set(id, item);
  const info = state => send('dl', { id, state, path: p, name: path.basename(p), received: item.getReceivedBytes(), total: item.getTotalBytes() });
  info('progressing');
  item.on('updated', (_, s) => info(s));
  item.once('done', (_, s) => info(s));
}

app.on('web-contents-created', (_, wc) => {
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || (wc !== win?.webContents && wc.getType() !== 'webview')) return;
    const k = i.key.toLowerCase();
    const n = k === '+' || k === '=' ? 'plus' : k === '-' || k === '_' ? 'minus' : k;
    const combo = [(i.control || i.meta) && 'ctrl', i.alt && 'alt', i.shift && n !== 'plus' && n !== 'minus' && 'shift', n].filter(Boolean).join('+');
    const act = KEYS[combo] || (/^ctrl\+[1-9]$/.test(combo) ? 'tab-' + n : '');
    if (act) { e.preventDefault(); send('action', act); }
  });

  if (wc.getType() !== 'webview') return;

  // Enlaces que abren ventana nueva (target=_blank, window.open) → pestaña nueva
  wc.setWindowOpenHandler(({ url }) => {
    if (url && url !== 'about:blank') send('action', 'new-tab', url);
    return { action: 'deny' };
  });

  // Menú contextual del botón derecho dentro de las páginas
  wc.on('context-menu', (_, p) => {
    const m = [];
    if (p.linkURL) m.push(
      { label: 'Abrir enlace en pestaña nueva', click: () => send('action', 'new-tab', p.linkURL) },
      { label: 'Copiar dirección del enlace', click: () => clipboard.writeText(p.linkURL) },
      { type: 'separator' });
    if (p.mediaType === 'image') m.push(
      { label: 'Abrir imagen en pestaña nueva', click: () => send('action', 'new-tab', p.srcURL) },
      { label: 'Guardar imagen', click: () => wc.downloadURL(p.srcURL) },
      { label: 'Copiar imagen', click: () => wc.copyImageAt(p.x, p.y) },
      { type: 'separator' });
    if (p.isEditable) m.push(
      { role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { type: 'separator' });
    else if (p.selectionText) m.push(
      { role: 'copy', label: 'Copiar' },
      { label: `Buscar «${p.selectionText.slice(0, 24)}»`, click: () => send('action', 'new-tab', 'search:' + p.selectionText) },
      { type: 'separator' });
    m.push(
      { label: 'Atrás', enabled: nav(wc).canGoBack(), click: () => nav(wc).goBack() },
      { label: 'Adelante', enabled: nav(wc).canGoForward(), click: () => nav(wc).goForward() },
      { label: 'Recargar', click: () => wc.reload() },
      { type: 'separator' },
      { label: 'Inspeccionar elemento', click: () => wc.inspectElement(p.x, p.y) });
    Menu.buildFromTemplate(m).popup({ window: win });
  });
});

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 760, minHeight: 500, show: false, autoHideMenuBar: true,
    backgroundColor: '#0e0e0f', title: 'Aurora', icon: path.join(__dirname, 'build', 'icon.png'),
    // Windows: las pestañas ocupan la barra de título y los botones de la ventana (minimizar, maximizar, cerrar) se dibujan encima
    ...(isWin ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#0e0e0f', symbolColor: '#ececec', height: 40 } } : {}),
    webPreferences: { nodeIntegration: true, contextIsolation: false, webviewTag: true, v8CacheOptions: 'bypassHeatCheck' }
  });
  win.loadFile('index.html');
  win.once('ready-to-show', () => win.show());
  setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible()) win.show(); }, 1200); // nunca más de ~1,2 s sin ventana
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  // Las páginas web nunca reciben acceso a Node
  win.webContents.on('will-attach-webview', (_, prefs) => {
    delete prefs.preload;
    prefs.nodeIntegration = false;
    prefs.contextIsolation = true;
    prefs.v8CacheOptions = 'bypassHeatCheck'; // guarda el código JS compilado ya en la primera visita
  });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(process.platform === 'darwin'
    ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);

  createWindow(); // la interfaz empieza a cargar mientras se configura la sesión
  ws = session.fromPartition('persist:web'); // sesión de las páginas (cookies, caché…)
  ws.setUserAgent(ws.getUserAgent().replace(/\s(Electron|aurora-browser|Aurora)\/\S+/g, ''));
  ws.setPermissionRequestHandler((_, perm, cb, d) => {
    if (!ASK[perm]) return cb(perm !== 'openExternal');
    const id = ++askId;
    asks.set(id, cb);
    let h = '';
    try { h = new URL(d.requestingUrl).hostname; } catch {}
    send('perm', id, h, ASK[perm]);
  });
  ws.on('will-download', (_, item) => track(item));
  ws.webRequest.onBeforeRequest({ urls: TRACKERS.map(d => `*://*.${d}/*`) }, (d, cb) => {
    const hit = blockOn && d.resourceType !== 'mainFrame';
    if (hit) { blocked++; if (!blockedTimer) blockedTimer = setTimeout(() => { blockedTimer = null; send('blocked', blocked); blocked = 0; }, 1500); }
    cb({ cancel: hit });
  });

  app.on('activate', () => !BrowserWindow.getAllWindows().length && createWindow());
});

ipcMain.on('block', (_, on) => { blockOn = !!on; });
// Preconexión: abre DNS + TCP + TLS antes de que el usuario pulse Enter
ipcMain.on('preconnect', (_, u) => {
  try {
    const x = new URL(String(u));
    if (!/^https?:$/.test(x.protocol) || Date.now() - (warmed.get(x.origin) || 0) < 4000) return;
    if (warmed.size > 200) warmed.clear();
    warmed.set(x.origin, Date.now());
    ws?.preconnect({ url: x.origin, numSockets: 2 });
  } catch {}
});
ipcMain.on('perm-reply', (_, id, ok) => { asks.get(id)?.(ok); asks.delete(id); });
ipcMain.on('dl-cancel', (_, id) => dls.get(id)?.cancel());
ipcMain.on('copy', (_, t) => clipboard.writeText(String(t)));
ipcMain.on('fullscreen', () => win && win.setFullScreen(!win.isFullScreen()));
ipcMain.on('chrome', (_, o) => {
  if (!isWin || !win || win.isDestroyed()) return;
  try { win.setTitleBarOverlay({ color: String(o.color), symbolColor: String(o.symbol), height: Math.max(28, Math.min(64, +o.height || 40)) }); } catch {}
});
// Menú nativo desde la interfaz (clic derecho en pestañas): devuelve el id elegido
ipcMain.handle('popup', (_, items) => new Promise(res => {
  const t = (items || []).map(i => i === '-' ? { type: 'separator' } : { label: String(i.l), enabled: i.on !== false, ...(i.chk != null ? { type: 'checkbox', checked: !!i.chk } : {}), click: () => res(i.id) });
  Menu.buildFromTemplate(t).popup({ window: win, callback: () => res(null) });
}));
ipcMain.on('theme', (_, t) => { nativeTheme.themeSource = t === 'auto' ? 'system' : t; });
ipcMain.on('clear-data', async () => { await ws.clearStorageData(); await ws.clearCache(); });
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
