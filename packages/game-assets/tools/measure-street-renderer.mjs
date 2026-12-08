import { spawn } from 'node:child_process';
import { launchChrome, sleep } from '../../../scripts/browser/cdp.mjs';

const root = new URL('../', import.meta.url).pathname.replace(/^\//, '');
const port = Number(process.env.PORT ?? 4173);
const baseUrl = `http://127.0.0.1:${port}/library/street.html`;

function waitForServer(server) {
  return new Promise((resolve, reject) => {
    const timer = setInterval(async () => {
      try {
        const response = await fetch(baseUrl);
        if (response.ok) {
          clearInterval(timer);
          resolve();
        }
      } catch {
        return;
      }
    }, 100);
    const timeout = setTimeout(() => {
      clearInterval(timer);
      reject(new Error('library server did not start'));
    }, 15000);
    server.once('exit', (code) => {
      clearInterval(timer);
      clearTimeout(timeout);
      reject(new Error(`library server exited with ${code}`));
    });
  });
}

const server = spawn(process.execPath, ['tools/serve-library.mjs'], {
  cwd: root,
  env: { ...process.env, PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let browser;
try {
  await waitForServer(server);
  browser = await launchChrome({ width: 1400, height: 850 });
  const measurements = {};
  for (const assembly of ['clones', 'instanced']) {
    const url = `${baseUrl}?assembly=${assembly}&spin=0`;
    await browser.openPage(url);
    await browser.waitFor('window.__streetReady === true');
    await sleep(1000);
    measurements[assembly] = await browser.evaluate('window.__streetMetrics()');
  }
  console.log(JSON.stringify({ baseUrl, measurements }, null, 2));
} catch (error) {
  if (browser?.stderr) console.error(browser.stderr);
  throw error;
} finally {
  await browser?.close();
  server.kill();
}
