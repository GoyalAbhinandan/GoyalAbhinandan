// Local preview of README.md in GitHub's light and dark themes, at profile README width.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const firstPort = Number(process.env.PORT ?? 4173);

const PICTURE = /<picture><source media="\(prefers-color-scheme: dark\)" srcset="([^"]+)"><img src="([^"]+)"([^>]*)><\/picture>/g;
const panel = (readme, mode) =>
  readme.replace(PICTURE, (_, dark, light, rest) => `<img src="${mode === 'dark' ? dark : light}"${rest}>`);

const page = (readme) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README preview</title>
<style>
  body { margin: 0; font: 16px/1.5 "Segoe UI", Helvetica, Arial, sans-serif; background: #d1d9e0; color: #1f2328; }
  header { padding: 14px 24px; background: #fff; border-bottom: 1px solid #d1d9e0; }
  header a { margin-right: 14px; }
  main { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 24px; padding: 24px; }
  section { width: 846px; padding: 24px; border: 1px solid; border-radius: 6px; }
  h2 { margin: 0 0 16px; font-size: 14px; letter-spacing: .08em; text-transform: uppercase; }
  p { margin: 0 0 16px; }
  img { max-width: 100%; }
  .light { background: #fff; border-color: #d1d9e0; }
  .dark { background: #0d1117; border-color: #3d444d; color: #f0f6fc; }
  .light a { color: #0969da; }
  .dark a { color: #4493f8; }
</style>
<header>GitHub profile README width (846px). <a href="#light">Light</a><a href="#dark">Dark</a><a href="/">Replay animations</a></header>
<main>
  <section class="light" id="light"><h2>Light</h2>${panel(readme, 'light')}</section>
  <section class="dark" id="dark"><h2>Dark</h2>${panel(readme, 'dark')}</section>
</main>
</html>`;

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const send = (status, type, body) => {
    response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    response.end(body);
  };
  try {
    if (pathname === '/') return send(200, 'text/html; charset=utf-8', page(await readFile(path.join(root, 'README.md'), 'utf8')));
    const card = /^\/profile\/cards\/([\w-]+\.svg)$/.exec(pathname);
    if (card) return send(200, 'image/svg+xml', await readFile(path.join(root, 'profile', 'cards', card[1])));
    send(404, 'text/plain', 'Not found');
  } catch (error) {
    send(error.code === 'ENOENT' ? 404 : 500, 'text/plain', `${error.message}\nRun "npm run render" first.`);
  }
});

// Use the next free port if the usual one is taken.
let port = firstPort;
server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE' || port >= firstPort + 20) throw error;
  server.listen(++port, '127.0.0.1');
});
server.on('listening', () => console.log(`Preview: http://localhost:${port}`));
server.listen(port, '127.0.0.1');
