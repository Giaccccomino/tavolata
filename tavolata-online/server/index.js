'use strict';
// Tavolata — server HTTP + WebSocket, nessuna dipendenza esterna (solo Node.js >= 18).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { attach } = require('./ws');
const { RoomManager } = require('./rooms');

const PORT = Number(process.env.PORT || 3000);
const PUB = path.join(__dirname, '..', 'public');
const CFG = {
  siteName: process.env.SITE_NAME || 'Tavolata',
  adsenseClient: process.env.ADSENSE_CLIENT || '',       // es. ca-pub-1234567890123456
  slots: {
    home: process.env.AD_SLOT_HOME || '',
    lobby: process.env.AD_SLOT_LOBBY || '',
    game: process.env.AD_SLOT_GAME || '',
  },
  contact: process.env.CONTACT_EMAIL || '',
};
const ADS_HEAD = CFG.adsenseClient
  ? `<meta name="google-adsense-account" content="${CFG.adsenseClient}">\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CFG.adsenseClient)}" crossorigin="anonymous"></script>\n`
  : '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml' };
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

const mgr = new RoomManager();

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/config.js') {
    res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-cache', ...SEC });
    return res.end('window.TAVOLATA_CONFIG=' + JSON.stringify(CFG) + ';');
  }
  if (url === '/ads.txt') {
    if (!CFG.adsenseClient) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES['.txt'] });
    return res.end(`google.com, ${CFG.adsenseClient.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`);
  }
  if (url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, ...mgr.stats() }));
  }
  let file = path.normalize(path.join(PUB, url === '/' ? 'index.html' : url));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // le pagine sconosciute tornano alla home (link d'invito /?t=CODICE)
      file = path.join(PUB, 'index.html');
    }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600', ...SEC });
    if (ext === '.html' && CFG.adsenseClient) {
      // codice AdSense nel <head> di ogni pagina: serve per la verifica del sito e per il banner dei cookie
      return fs.readFile(file, 'utf8', (e, html) => res.end(e ? '' : html.replace('</head>', ADS_HEAD + '</head>')));
    }
    fs.createReadStream(file).pipe(res);
  });
});

attach(server, '/ws', conn => mgr.onConnection(conn));
server.listen(PORT, () => console.log(`Tavolata in ascolto su http://localhost:${PORT}`));
