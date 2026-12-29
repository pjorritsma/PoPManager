// Small web server for this computer: npm start. It can only be reached from this computer.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const folder = path.resolve(import.meta.dirname, '../dist'), port = Number(process.env.PORT) || 8377;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };

createServer(async (request, response) => {
  try {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname), file = path.join(folder, name.endsWith('/') ? name + 'index.html' : name);
    if (!file.startsWith(folder + path.sep)) throw new Error('outside dist');
    const content = await readFile(file);
    response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(content);
  } catch { response.writeHead(404).end('Not found'); }
}).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. PoP Manager may already be running.` : e.message);
  process.exit(1);
}).listen(port, '127.0.0.1', () => {
  console.log(`PoP Manager runs on http://localhost:${port}/\nAdd to Alt1: alt1://addapp/http://localhost:${port}/appconfig.json\nKeep this window open while you use the app. Stop: Ctrl+C.`);
});
