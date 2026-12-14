import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { networkInterfaces } from 'node:os';
import { createBackupHandler } from './local-backup.mjs';
import { githubBackupStatus } from './github-backup.mjs';
const mobile = process.argv.includes('--phone');
const backup = mobile ? null : createBackupHandler(undefined, undefined, githubBackupStatus);
const addrs = Object.entries(networkInterfaces()).flatMap(([name, entries]) =>
  (entries ?? []).map((e) => ({ ...e, name })),
);
const local = addrs.filter(
  (e) =>
    !e.internal &&
    e.family === 'IPv4' &&
    /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(e.address) &&
    !/^utun|^tun|^docker|^bridge/.test(e.name),
);
const host = mobile ? (local.find((e) => e.name === 'en0') ?? local[0])?.address : '127.0.0.1';
if (!host) {
  console.error('未找到局域网地址。请先让电脑和 iPhone 连到同一个可信 Wi-Fi。');
  process.exit(1);
}
const root = resolve('dist'),
  port = Number(process.env.PORT || (mobile ? 5175 : 5173)),
  types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.css': 'text/css',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2',
  };
createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname === '/api/local-backup') {
      if (!backup) return res.writeHead(404).end();
      return await backup(req, res);
    }
    const file = resolve(
      root,
      '.' + decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname),
    );
    if (!file.startsWith(root + sep)) {
      res.writeHead(404).end();
      return;
    }
    const data = await readFile(file);
    res
      .writeHead(200, {
        'Content-Type': types[extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, host, () =>
  console.log(
    mobile
      ? '在同一 Wi-Fi 的 iPhone 上用 Safari 打开：http://' +
          host +
          ':' +
          port +
          '/\n按 Ctrl+C 停止手机预览。手记只存于各自浏览器，不会同步。'
      : '节律：http://' + host + ':' + port + '/',
  ),
);
