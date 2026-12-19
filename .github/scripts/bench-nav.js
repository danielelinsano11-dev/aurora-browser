// Prueba con la app instalada: tiempo desde pulsar Enter hasta que la página termina de cargar,
// y comprobación de las frases animadas de la portada. Imprime una línea JSON por stdout.
const { _electron: electron } = require(process.env.PW_MODULE);
const http = require('http');
const log = (...a) => console.error('[nav]', ...a);
const median = a => { const s = a.filter(x => x >= 0).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };

(async () => {
  const [exe, label, shot] = process.argv.slice(2);
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>local</title><h1>ok</h1>'); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const res = { label, local: null, google: null, typewriter: 'n/d' };

  const app = await electron.launch({
    executablePath: exe, timeout: 60000,
    args: ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows']
  });
  const win = await app.firstWindow();
  const errs = [];
  win.on('pageerror', e => { errs.push(e.message); log('pageerror', e.message); });
  win.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await win.waitForFunction(() => document.title.includes('\u2014'), null, { timeout: 30000 });

  // ---- frases animadas de la portada (solo existen en la version nueva) ----
  res.diag = await win.evaluate(() => ({ vis: document.visibilityState, focus: document.hasFocus(), noanim: document.body.classList.contains('noanim'), home: document.querySelector('#home').className, tw: document.querySelector('#twt') ? document.querySelector('#twt').textContent : null }));
  log('diag', JSON.stringify(res.diag));
  if (await win.$('#twt')) {
    await win.evaluate(() => document.querySelector('#newtab').click());   // la app restaura la sesion anterior: abrir la portada
    await win.waitForSelector('#home.on');
    const seen = []; let shotDone = false, still = 0;
    for (let t = 0; t < 150; t++) {            // 15 s a 100 ms
      const txt = await win.evaluate(() => document.querySelector('#twt').textContent);
      still = seen.length && txt === seen[seen.length - 1] ? still + 1 : 0;
      seen.push(txt);
      if (!shotDone && still >= 3 && txt.length >= 8) { shotDone = true; await win.screenshot({ path: shot }); }   // frase completa en pantalla
      await win.waitForTimeout(100);
    }
    // frases "completas" = textos que se mantienen estables varias lecturas seguidas
    const full = new Set(); let run = 1;
    for (let i = 1; i < seen.length; i++) { run = seen[i] === seen[i - 1] ? run + 1 : 1; if (run >= 8 && seen[i].length >= 8) full.add(seen[i]); }
    let erased = false; let max = 0;
    for (let i = 1; i < seen.length; i++) { max = Math.max(max, seen[i].length); if (seen[i].length < seen[i - 1].length) erased = true; }
    res.typewriter = { phrases: [...full], erased, shot: shotDone, first: full.has('\u00bfQu\u00e9 buscamos hoy?'), ok: full.size >= 2 && erased };
    log('frases:', JSON.stringify(res.typewriter));
  }

  // ---- tiempo hasta cargar la pagina, siempre en una pestana nueva (la primera pagina de la pestana) ----
  async function timed(text, part, tag) {
    await win.evaluate(() => document.querySelector('#newtab').click());
    await win.waitForSelector('#home.on');
    await win.waitForTimeout(3500);                         // el usuario tarda unos segundos en escribir
    await win.fill('#url', text);
    await win.waitForTimeout(1500);                         // lo que tarda alguien en escribir antes de pulsar Enter
    const t0 = Date.now();
    await win.press('#url', 'Enter', { noWaitAfter: true, timeout: 10000 });
    try {
      await win.waitForFunction(p => {
        const w = document.querySelector('webview.on');
        try { return !!w && w.getURL().includes(p) && !w.isLoading(); } catch { return false; }
      }, part, { polling: 10, timeout: 30000 });
      const ms = Date.now() - t0; log(tag, ms, 'ms'); return ms;
    } catch { log(tag, 'no termino'); return -1; }
  }
  const loc = [], goo = [];
  for (let i = 0; i < 3; i++) loc.push(await timed(`127.0.0.1:${port}`, `127.0.0.1:${port}`, 'local'));
  for (let i = 0; i < 3; i++) goo.push(await timed('hola mundo', 'google.com/search', 'google'));
  res.local = median(loc); res.google = median(goo); res.localAll = loc; res.googleAll = goo;

  await app.close().catch(() => {});
  srv.close();
  res.errors = errs.slice(0, 5);
  console.log(JSON.stringify(res));
  process.exit(res.local === null ? 2 : 0);
})().catch(e => { console.error('[nav] ERROR', String(e.message).split('\n')[0]); process.exit(1); });
