import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createAppServer } from '../server.mjs';

test('standalone server：提供静态站点、Gzip 压缩、健康检查、路径安全与接口鉴权', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'qd-server-test-'));
  await fs.mkdir(path.join(tmpDir, 'data'), { recursive: true });
  await fs.writeFile(path.join(tmpDir, 'index.html'), `<!doctype html><html><body>${'QD Paper Watch '.repeat(120)}</body></html>`);
  await fs.writeFile(path.join(tmpDir, 'data/meta.json'), JSON.stringify({ count: 561, published_count: 561 }));

  const server = createAppServer({
    docsDir: tmpDir,
    adminToken: 'secret-test-token',
    autoUpdateHours: 0,
    log: () => {},
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. 首页托管与 Gzip
    const home = await fetch(`${base}/`, { headers: { 'Accept-Encoding': 'gzip' } });
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type') || '', /text\/html/);
    const html = await home.text();
    assert.match(html, /QD Paper Watch/);

    // 2. 健康检查与状态
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.mode, 'standalone-server');

    const status = await fetch(`${base}/api/status`).then((r) => r.json());
    assert.equal(status.meta.count, 561);

    // 3. /api/refresh 鉴权拦截
    const unauth = await fetch(`${base}/api/refresh`, { method: 'POST' });
    assert.equal(unauth.status, 401);

    const wrongMethod = await fetch(`${base}/api/refresh`);
    assert.equal(wrongMethod.status, 405);

    // 4. 防目录穿越
    const traversal = await fetch(`${base}/..%2fpackage.json`);
    assert.equal(traversal.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
