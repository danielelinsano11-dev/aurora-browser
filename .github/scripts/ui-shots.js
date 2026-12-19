// Abre Aurora desde el codigo fuente con varias combinaciones de ajustes y hace capturas.
// Las capturas se vuelcan al registro en base64 (SHOT-BEGIN/SHOT-DATA/SHOT-END) para poder revisarlas.
const { _electron: electron } = require(process.env.PW_MODULE);
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');

const dump = (name, buf) => {
  const b = buf.toString('base64');
  console.log('SHOT-BEGIN ' + name);
  for (let i = 0; i < b.length; i += 200) console.log('SHOT-DATA ' + b.slice(i, i + 200));
  console.log('SHOT-END');
};

(async () => {
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); const n = decodeURIComponent(q.url.slice(1)) || 'Página de prueba'; r.end('<title>' + n + '</title><body style="font:20px sans-serif;padding:40px"><h1>' + n + '</h1><p>Contenido de una página web normal para probar la búsqueda dentro de la página.</p>'); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const exe = require(path.join(process.cwd(), 'node_modules', 'electron'));
  const app = await electron.launch({ executablePath: exe, args: ['.', '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'aurora-ui-'))], cwd: process.cwd(), timeout: 60000 });
  const win = await app.firstWindow();
  const errs = [];
  win.on('pageerror', e => { errs.push(e.message); console.log('PAGEERROR', e.message); });
  await win.setViewportSize({ width: 1280, height: 800 }).catch(() => {});

  async function scenario(name, settings, extra) {
    await win.evaluate(s => { localStorage.setItem('settings', JSON.stringify(s)); localStorage.removeItem('session'); }, settings);
    if (settings.__img) await win.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 800; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 1280, 800); g.addColorStop(0, '#2b5876'); g.addColorStop(1, '#c9a0dc'); x.fillStyle = g; x.fillRect(0, 0, 1280, 800);
      localStorage.setItem('homebg', JSON.stringify(c.toDataURL('image/jpeg', .8)));
    });
    await win.reload();
    await win.waitForFunction(() => document.title.includes('\u2014'), null, { timeout: 30000 });
    await win.waitForFunction(() => document.querySelector('#twt').textContent.length >= 9 || document.body.classList.contains('nophr'), null, { timeout: 15000 });
    if (extra) await extra();
    await win.waitForTimeout(500);
    dump(name + '.jpg', await win.screenshot({ type: 'jpeg', quality: 78 }));
    console.log('OK ' + name);
  }

  // 1) por defecto: dos pestanas (una con pagina, otra con la portada)
  await scenario('1-defecto', {}, async () => {
    await win.fill('#url', `127.0.0.1:${port}`); await win.press('#url', 'Enter', { noWaitAfter: true });
    await win.waitForTimeout(1500);
    await win.evaluate(() => document.querySelector('#newtab').click());
    await win.waitForSelector('#home.on');
    await win.waitForFunction(() => document.querySelector('#twt').textContent.length >= 9, null, { timeout: 15000 });
  });
  // 2) ajustes (arriba, medio y abajo)
  await scenario('2-ajustes', {}, async () => {
    await win.evaluate(() => openPanel('settings')); await win.waitForTimeout(500);
  });
  for (const [n, y] of [['2b-ajustes', 640], ['2c-ajustes', 1300], ['2d-ajustes', 99999]]) {
    await win.evaluate(v => { document.querySelector('#plist').scrollTop = v; }, y); await win.waitForTimeout(250);
    dump(n + '.jpg', await win.screenshot({ type: 'jpeg', quality: 78 })); console.log('OK ' + n);
  }
  // 3) variantes de aspecto
  await scenario('3-claro-pildora', { theme: 'snow', tabs: 'pill', accent: 'mono', bg: 'gradient', radius: '3', name: 'Daniel' });
  await scenario('4-papel-linea', { theme: 'paper', tabs: 'line', font: 'serif', bg: 'grid', dens: '2', fs: '14', accent: '#ff7a45', radius: '0' });
  await scenario('5-noche-aurora', { theme: 'night', bg: 'aurora', accent: '#ff6fa5', dens: '0', btns: false, hs: '1.3', phrases: 'Hola, Daniel\nQue tengas un gran dia' });
  await scenario('6-claro-defecto', { theme: 'snow', name: 'Daniel' });
  // 7) pestanas (una fijada), sugerencias, menu, buscar en la pagina y error
  await scenario('7-pestanas', { name: 'Daniel' }, async () => {
    await win.evaluate(p => { ['Documentación del proyecto', 'Noticias de hoy', 'Mi repositorio en GitHub', 'Receta de paella', 'Mapa de la ciudad con un título muy largo'].forEach(n => newTab('127.0.0.1:' + p + '/' + encodeURIComponent(n))); }, port);
    await win.waitForTimeout(3500);
    await win.evaluate(() => pinTab(tabs[1], true)); await win.waitForTimeout(500);
  });
  await scenario('8-sugerencias', { name: 'Daniel' }, async () => {
    await win.click('#url'); await win.waitForTimeout(300); await win.keyboard.type('git', { delay: 30 }); await win.waitForTimeout(600);
  });
  await scenario('9-menu', { name: 'Daniel' }, async () => { await win.click('#menubtn'); await win.waitForTimeout(600); });
  await scenario('10-buscar', { name: 'Daniel' }, async () => {
    await win.fill('#url', `127.0.0.1:${port}/Guía de uso`); await win.press('#url', 'Enter', { noWaitAfter: true }); await win.waitForTimeout(2200);
    await win.evaluate(() => openFind()); await win.fill('#fq', 'página'); await win.waitForTimeout(700);
  });
  await scenario('11-error', { name: 'Daniel' }, async () => {
    await win.fill('#url', '127.0.0.1:9'); await win.press('#url', 'Enter', { noWaitAfter: true }); await win.waitForTimeout(3000);
  });
  await scenario('12-descargas', { theme: 'night' }, async () => { await win.evaluate(() => openPanel('history')); await win.waitForTimeout(600); });
  // 7) estilo Video: comprobar que se reproduce, medir CPU, y mirarlo con una web abierta
  const cpu = async ms => { await app.evaluate(({ app }) => app.getAppMetrics()); await win.waitForTimeout(ms); return app.evaluate(({ app }) => Math.round(app.getAppMetrics().reduce((a, m) => a + (m.cpu.percentCPUUsage || 0), 0) * 10) / 10); };
  const vinfo = () => win.evaluate(() => { const v = document.querySelector('#bgv'); return v ? { paused: v.paused, t: Math.round(v.currentTime * 100) / 100, ready: v.readyState, w: v.videoWidth, err: v.error && v.error.code } : null; });
  await scenario('0-sin-video-cpu', {}, async () => { console.log('CPU-SIN-VIDEO ' + await cpu(4000) + '%'); });
  await scenario('v1-video', { theme: 'video', bg: 'video', name: 'Daniel' }, async () => {
    await win.waitForTimeout(2500);
    const a = await vinfo(); await win.waitForTimeout(1500); const b = await vinfo();
    console.log('VIDEO ' + JSON.stringify({ a, b, avanza: !!(a && b && b.t > a.t) }));
    console.log('CPU-CON-VIDEO ' + await cpu(4000) + '%');
  });
  await scenario('v2-video-con-web', { theme: 'video', bg: 'video' }, async () => {
    await win.fill('#url', `127.0.0.1:${port}`); await win.press('#url', 'Enter', { noWaitAfter: true });
    await win.waitForTimeout(2500);
    console.log('VIDEO-CON-WEB ' + JSON.stringify(await vinfo()));
    console.log('CPU-VIDEO-PAUSADO ' + await cpu(4000) + '%');
  });
  await scenario('v3-nieve-con-video', { theme: 'snow', bg: 'video', tstyle: 'cards', dim: 45 }, async () => { await win.waitForTimeout(2500); });
  await scenario('v4-video-ajustes', { theme: 'video', bg: 'video' }, async () => {
    await win.evaluate(() => openPanel('settings')); await win.waitForTimeout(2000);
  });
  await scenario('v5-video-sin-animaciones', { theme: 'video', bg: 'video', anim: false }, async () => {
    await win.waitForTimeout(1500);
    console.log('VIDEO-SIN-ANIM ' + JSON.stringify(await vinfo()));
  });
  console.log('ERRORS ' + JSON.stringify(errs));
  await app.close().catch(() => {});
  srv.close();
  process.exit(0);
})().catch(e => { console.log('FATAL', String(e.message).split('\n')[0]); process.exit(1); });
