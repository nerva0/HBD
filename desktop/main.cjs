const { app, BrowserWindow, Menu, protocol, session } = require('electron');
const { readFile } = require('node:fs/promises');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, extname } = require('node:path');
const smoke = process.argv.includes('--hbd-smoke');
// Hosted runners do not expose the player's GPU. This switch is never set in regular play.
if (smoke && process.platform === 'win32' && process.env.GITHUB_ACTIONS === 'true') app.commandLine.appendSwitch('use-angle', 'swiftshader');
const entry = 'hbd://game/v4/index.html';
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json', '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml',
  '.glb':'model/gltf-binary', '.woff2':'font/woff2', '.ogg':'audio/ogg', '.mp3':'audio/mpeg'
};
app.setName('HBD IV');
app.setPath('userData', smoke ? mkdtempSync(join(tmpdir(), 'hbd-test-')) : join(app.getPath('appData'), 'HBD-IV'));
protocol.registerSchemesAsPrivileged([
  { scheme:'hbd', privileges:{ standard:true, secure:true, supportFetchAPI:true, corsEnabled:true } }
]);

let missing = 0;
async function serve({ url }) {
  const { host, pathname } = new URL(url);
  if (host === 'game' && /^\/v4\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+$/.test(pathname)) {
    const mime = types[extname(pathname)];
    if (mime) {
      try {
        const data = await readFile(join(__dirname, pathname));
        return new Response(data, { headers:{
          'Content-Type':mime,
          'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'none'"
        } });
      } catch (error) { console.error(error.message); }
    }
  }
  missing++;
  console.error('Resource unavailable', url);
  return new Response(null, { status:404 });
}

async function check(win) {
  const result = await win.webContents.executeJavaScript(`(async () => {
    const game = window.__HBD__;
    if (!game) throw Error(document.getElementById('fatal-error').textContent || 'Boot failed');
    await game.ensureAssets();
    document.getElementById('btn-start').click();
    const tick = () => new Promise(resolve => setTimeout(resolve, 100));
    for (let i=0; i<80 && !game.run; i++) { game.skipCinematic(); await tick(); }
    game.skipCinematic();
    await tick();
    const fatal = document.getElementById('fatal-error');
    if (!game.run || game.state !== 'playing' || !game.world || !fatal.classList.contains('hidden') || game.engine.renderer.getContext().isContextLost())
      throw Error(fatal.textContent || 'No active scene');
    if (!Object.keys(localStorage).some(k => k.startsWith('hbd:v4:'))) throw Error('Missing v4 storage');
    return [location.href, game.state, game.run.zone, game.engine.renderer.info.render.calls];
  })()`, true);
  console.log('HBD smoke', result, 'missing resources:', missing);
  app.exit(missing ? 1 : 0);
}

async function launch() {
  const win = new BrowserWindow({
    title:'HBD IV', width:1440, height:900, minWidth:860, minHeight:540,
    show:!smoke, backgroundColor:'#0b0907', autoHideMenuBar:true,
    webPreferences:{ sandbox:true, contextIsolation:true, nodeIntegration:false, backgroundThrottling:!smoke }
  });
  win.webContents.setWindowOpenHandler(() => ({ action:'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.on('before-input-event', (event, key) => {
    if (key.type === 'keyDown' && !key.isAutoRepeat && (key.code === 'F11' || (key.alt && key.code === 'Enter'))) {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });
  if (smoke) win.webContents.on('console-message', details => {
    if (details.level === 'error') console.error(details.message);
  });
  await win.loadURL(entry);
  if (smoke) await check(win);
}

function fail(error) { console.error(error); app.exit(1); }
app.whenReady().then(async () => {
  protocol.handle('hbd', serve);
  session.defaultSession.setPermissionRequestHandler((_, permission, reply) => reply(permission === 'pointerLock' || permission === 'fullscreen'));
  Menu.setApplicationMenu(process.platform === 'darwin'
    ? Menu.buildFromTemplate([{ role:'appMenu' }, { role:'windowMenu' }]) : null);
  await launch();
}).catch(fail);
app.on('window-all-closed', () => app.quit());
