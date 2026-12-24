// Local dev server. On Vercel, public/ and api/ are served directly and this file is unused.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import calendar from '../api/calendar.js';

const root = path.resolve(import.meta.dirname, '../public');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const port = process.env.PORT || 5180;

http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/api/calendar') return await calendar(req, res);
    const file = path.join(root, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(root + path.sep)) throw new Error('outside');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Git Summit: http://localhost:${port}`));
