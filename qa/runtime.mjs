import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../financial-literacy-backend/server.mjs';

const publicDir = process.env.BASELINE_DIR || fileURLToPath(new URL('../public/',import.meta.url));
export async function withBrowser(test) {
  const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
  try {
    await test(browser);
  } finally { await browser.close(); }
}

export async function withServer(test,options = {}) {
  const server = createApp(':memory:', { publicDir, ...options });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    await test('http://127.0.0.1:' + server.address().port,server);
  } finally {
    server.close();
    await once(server,'close');
  }
}
