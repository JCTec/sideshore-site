/**
 * Serves _site/ locally for previews and the browser tests. No dependencies.
 * Mirrors Cloudflare's asset handling where it matters: /dir/ serves /dir/index.html,
 * /dir redirects to /dir/, and /dir/index.html redirects to /dir/.
 * Usage: npm run serve   (builds first)   PORT=8080 node scripts/serve.mjs
 */
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { dirname, extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '_site');
const PORT = Number(process.env.PORT) || 4173;
const HOST = '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

const statOrNull = (path) => { try { return statSync(path); } catch { return null; } };

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', ...headers });
  res.end(body);
};

createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { return send(res, 405, 'Method not allowed'); }

  const url = new URL(req.url, `http://${HOST}`);
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad request'); }

  // _headers is configuration for Cloudflare, not a page.
  if (pathname === '/_headers') { return send(res, 404, 'Not found'); }

  if (pathname.endsWith('/index.html')) {
    return send(res, 307, '', { location: pathname.slice(0, -'index.html'.length) + url.search });
  }

  const file = join(root, pathname);
  if (file !== root && !file.startsWith(root + sep)) { return send(res, 404, 'Not found'); }

  let target = file;
  let stat = statOrNull(target);
  if (stat && stat.isDirectory()) {
    if (!pathname.endsWith('/')) { return send(res, 307, '', { location: `${pathname}/${url.search}` }); }
    target = join(target, 'index.html');
    stat = statOrNull(target);
  }
  if (!stat || !stat.isFile()) { return send(res, 404, 'Not found'); }

  res.writeHead(200, {
    'content-type': TYPES[extname(target).toLowerCase()] || 'application/octet-stream',
    'content-length': stat.size
  });
  if (req.method === 'HEAD') { return res.end(); }
  createReadStream(target).pipe(res);
}).listen(PORT, HOST, () => {
  console.log(`Serving _site/ at http://${HOST}:${PORT}/`);
});
