// server.mjs — QD Paper Watch 独立通用网站服务（零外部依赖，可完全脱离 GitHub 运行）
// 功能：
//   1. 静态站点托管（docs/）+ 自动 Gzip 压缩 + 安全防目录穿越
//   2. 内置定时抓取调度器（设置 AUTO_UPDATE_HOURS=24 即可脱离 GitHub Actions 自动每日更新）
//   3. 运维接口：GET /api/health、GET /api/status、POST /api/refresh（支持 ADMIN_TOKEN 鉴权）

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.join(ROOT, 'docs');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);

function isLoopback(addr) {
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function sendJson(res, status, data) {
  const body = Buffer.from(JSON.stringify(data, null, 2));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': body.length,
  });
  res.end(body);
}

/**
 * 创建独立网站 HTTP 服务（导出供测试与自定义启动复用）。
 */
export function createAppServer({
  docsDir = DOCS,
  adminToken = process.env.ADMIN_TOKEN || '',
  autoUpdateHours = Number(process.env.AUTO_UPDATE_HOURS || 0),
  updateDays = Number(process.env.UPDATE_DAYS || 14),
  noLlm = process.env.UPDATE_NO_LLM === 'true',
  log = console.log,
} = {}) {
  const resolvedDocs = path.resolve(docsDir);
  const startedAt = Date.now();

  const job = {
    running: false,
    lastStartedAt: null,
    lastFinishedAt: null,
    lastExitCode: null,
    lastError: null,
    nextRunAt: null,
    recentLogs: [],
  };

  function pushLog(line) {
    const clean = String(line).trimEnd();
    if (!clean) return;
    job.recentLogs.push(clean);
    if (job.recentLogs.length > 60) job.recentLogs.shift();
  }

  function triggerBuild({ days = updateDays, skipLlm = noLlm } = {}) {
    if (job.running) return { started: false, reason: 'already-running' };
    job.running = true;
    job.lastStartedAt = new Date().toISOString();
    job.lastError = null;
    job.recentLogs = [];

    const args = [path.join(ROOT, 'src/build.mjs'), `--days=${days}`];
    if (skipLlm) args.push('--no-llm');

    log(`[server] 启动后台文献更新：node ${args.join(' ')}`);
    const child = spawn(process.execPath, args, {
      cwd: ROOT,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (buf) => {
      for (const line of String(buf).split(/\r?\n/)) pushLog(line);
    });
    child.stderr.on('data', (buf) => {
      for (const line of String(buf).split(/\r?\n/)) pushLog(`[stderr] ${line}`);
    });
    child.on('error', (err) => {
      job.running = false;
      job.lastFinishedAt = new Date().toISOString();
      job.lastExitCode = -1;
      job.lastError = err.message;
      log(`[server] 后台更新启动失败：${err.message}`);
    });
    child.on('close', (code) => {
      job.running = false;
      job.lastFinishedAt = new Date().toISOString();
      job.lastExitCode = code;
      if (code !== 0) job.lastError = `build exited with code ${code}`;
      log(`[server] 后台文献更新结束（exit=${code}）`);
    });

    return { started: true };
  }

  let timer = null;
  if (autoUpdateHours > 0 && Number.isFinite(autoUpdateHours)) {
    const intervalMs = Math.max(1, autoUpdateHours) * 3600 * 1000;
    const scheduleNext = () => {
      job.nextRunAt = new Date(Date.now() + intervalMs).toISOString();
      timer = setTimeout(() => {
        triggerBuild();
        scheduleNext();
      }, intervalMs);
      timer.unref?.();
    };
    scheduleNext();
    log(`[server] 已启用独立定时更新：每 ${autoUpdateHours} 小时自动同步最新见刊论文`);
  }

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const pathname = decodeURIComponent(urlObj.pathname);

      // 安全头
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

      if (pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          mode: 'standalone-server',
          uptime_s: Math.floor((Date.now() - startedAt) / 1000),
          updating: job.running,
          last_finished_at: job.lastFinishedAt,
          last_exit_code: job.lastExitCode,
          next_run_at: job.nextRunAt,
        });
      }

      if (pathname === '/api/status') {
        const metaRaw = await fs.readFile(path.join(resolvedDocs, 'data/meta.json'), 'utf8').catch(() => null);
        const meta = metaRaw ? JSON.parse(metaRaw) : null;
        return sendJson(res, 200, {
          mode: 'standalone-server',
          auto_update_hours: autoUpdateHours,
          job,
          meta,
        });
      }

      if (pathname === '/api/refresh') {
        if (req.method !== 'POST') {
          return sendJson(res, 405, { ok: false, error: 'Method Not Allowed, use POST' });
        }
        const authHeader = String(req.headers.authorization || '');
        const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        const provided = bearer || String(req.headers['x-admin-token'] || '').trim();
        const allowed = adminToken
          ? provided === adminToken
          : isLoopback(req.socket?.remoteAddress || '');

        if (!allowed) {
          return sendJson(res, 401, {
            ok: false,
            error: adminToken
              ? 'Unauthorized: invalid ADMIN_TOKEN'
              : 'Forbidden: set ADMIN_TOKEN to allow remote refresh',
          });
        }

        const days = Math.min(90, Math.max(1, Number(urlObj.searchParams.get('days') || updateDays) || updateDays));
        const skipLlm = urlObj.searchParams.get('no_llm') === 'true' || noLlm;
        const result = triggerBuild({ days, skipLlm });
        return sendJson(res, result.started ? 202 : 409, { ok: result.started, ...result, job });
      }

      // 静态文件托管（docs/）
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      let target = path.resolve(resolvedDocs, rel);

      if (target !== resolvedDocs && !target.startsWith(resolvedDocs + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('403 Forbidden');
        return;
      }

      let stat = await fs.stat(target).catch(() => null);
      if (stat?.isDirectory()) {
        target = path.join(target, 'index.html');
        stat = await fs.stat(target).catch(() => null);
      }

      if (!stat) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
        return;
      }

      const ext = path.extname(target).toLowerCase();
      const raw = await fs.readFile(target);
      const acceptGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
      const cacheControl = ext === '.html' || ext === '.json'
        ? 'no-cache, must-revalidate'
        : 'public, max-age=3600';

      const headers = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': cacheControl,
        'Vary': 'Accept-Encoding',
      };

      if (acceptGzip && COMPRESSIBLE.has(ext) && raw.length > 1024) {
        const zipped = zlib.gzipSync(raw);
        headers['Content-Encoding'] = 'gzip';
        headers['Content-Length'] = zipped.length;
        res.writeHead(200, headers);
        res.end(zipped);
      } else {
        headers['Content-Length'] = raw.length;
        res.writeHead(200, headers);
        res.end(raw);
      }
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err?.message ?? String(err) });
    }
  });

  server.on('close', () => {
    if (timer) clearTimeout(timer);
  });

  return server;
}

// 直接运行入口：`node server.mjs`
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const host = process.env.HOST || '0.0.0.0';
  const port = Number(process.env.PORT || 8080);
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`QD Paper Watch 独立服务已启动：http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/`);
    console.log(`健康检查：http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/api/health`);
  });
}
