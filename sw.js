/*
 * SIP — Service Worker
 * Guarda a aplicação no telemóvel para funcionar sem internet.
 *
 * - index.html: tenta sempre a versão mais recente (rede primeiro, com limite
 *   de tempo); sem rede ou com rede muito lenta, usa a cópia guardada.
 * - Restantes ficheiros (ícone, manifesto, biblioteca de PDF): cópia guardada
 *   primeiro, atualizada em segundo plano.
 *
 * Ao alterar ficheiros que não sejam o index.html, aumentar a versão abaixo.
 */
const VERSAO_CACHE = 'sip-cache-v280';
const FICHEIROS_APP = [
  './',
  './index.html',
  './manifest.json',
  './images.png',
  './icone-192.png',
  './icone-512.png',
  './vendor/jspdf.umd.min.js',
  './vendor/jsQR.js',
  './vendor/qrcode.js',
  './modelos/act-1.jpg',
  './modelos/act-2.jpg',
  './modelos/act-3.jpg',
  './modelos/act-4.jpg',
  './modelos/rvd-1.png',
  './modelos/rvd-2.png',
  './modelos/rvd-3.png',
  './modelos/rvd-4.png',
  './modelos/rvd-5.png',
  './modelos/rvd-6.png',
  './modelos/rvd-7.png',
  './modelos/rvd-8.png',
  './modelos/rvd-9.png',
  './modelos/rvd-10.png',
  './vendor/firebase/firebase-app-compat.js',
  './vendor/firebase/firebase-auth-compat.js',
  './vendor/firebase/firebase-firestore-compat.js',
  './audio/en/a.mp3',
  './audio/en/b.mp3',
  './audio/en/c.mp3',
  './audio/en/d.mp3',
  './audio/en/e.mp3',
  './audio/en/f.mp3',
  './audio/en/g.mp3',
  './audio/en/h.mp3',
  './audio/en/i.mp3',
  './audio/en/j.mp3',
  './audio/en/k.mp3',
  './audio/en/l.mp3',
  './audio/en/m.mp3',
  './audio/en/n.mp3',
  './audio/en/o.mp3',
  './audio/en/p.mp3',
  './audio/en/q.mp3',
  './audio/en/r.mp3',
  './audio/en/s.mp3',
  './audio/en/t.mp3',
  './audio/en/u.mp3',
  './audio/en/v.mp3',
  './audio/en/w.mp3',
  './audio/en/x.mp3',
  './audio/en/y.mp3',
  './audio/en/z.mp3',
  './audio/en/0.mp3',
  './audio/en/1.mp3',
  './audio/en/2.mp3',
  './audio/en/3.mp3',
  './audio/en/4.mp3',
  './audio/en/5.mp3',
  './audio/en/6.mp3',
  './audio/en/7.mp3',
  './audio/en/8.mp3',
  './audio/en/9.mp3',
  './audio/en/dash.mp3',
  './audio/en/slash.mp3',
  './audio/en/decimal.mp3',
  './audio/en/comma.mp3',
  './audio/en/at.mp3',
  './audio/en/plus.mp3',
  './audio/en/break.mp3'
];
const LIMITE_REDE_MS = 3500;

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(VERSAO_CACHE)
      .then((cache) => cache.addAll(FICHEIROS_APP))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(
        nomes.filter((n) => n.startsWith('sip-cache-') && n !== VERSAO_CACHE).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

async function paginaRedePrimeiro(pedido) {
  const cache = await caches.open(VERSAO_CACHE);
  const redePromessa = fetch(pedido).then((resp) => {
    if (resp && resp.ok) cache.put('./index.html', resp.clone());
    return resp;
  });
  try {
    return await Promise.race([
      redePromessa,
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), LIMITE_REDE_MS))
    ]);
  } catch (_) {
    const guardada = await cache.match('./index.html');
    if (guardada) return guardada;
    return redePromessa; // sem cópia guardada: esperar pela rede
  }
}

async function cachePrimeiro(pedido) {
  const cache = await caches.open(VERSAO_CACHE);
  const guardada = await cache.match(pedido);
  // Bibliotecas grandes (leitor de documentos, transcrição): não voltar a descarregar se já estiverem guardadas
  if (guardada && new URL(pedido.url).pathname.includes('/vendor/')) return guardada;
  const atualizar = fetch(pedido).then((resp) => {
    if (resp && resp.ok) cache.put(pedido, resp.clone());
    return resp;
  }).catch(() => null);
  return guardada || (await atualizar) || Response.error();
}

// "Partilhar → SIP" (Android): o telemóvel envia o email / ficheiro para ./partilhar.
// Guarda-o por momentos numa cache própria e abre a app, que o passa logo para o Arquivo (encriptado) e apaga esta cópia.
async function receberPartilha(pedido) {
  try {
    const fd = await pedido.formData();
    const cache = await caches.open('sip-partilha');
    for (const k of await cache.keys()) await cache.delete(k);
    const ficheiros = fd.getAll('ficheiros').filter((f) => f && typeof f === 'object' && f.size > 0);
    const meta = { title: String(fd.get('title') || ''), text: String(fd.get('text') || ''), url: String(fd.get('url') || ''), ficheiros: [], quando: Date.now() };
    for (let i = 0; i < ficheiros.length; i++) {
      const f = ficheiros[i];
      meta.ficheiros.push({ nome: f.name || ('ficheiro' + (i + 1)), tipo: f.type || 'application/octet-stream' });
      await cache.put('./__partilha/f' + i, new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream' } }));
    }
    await cache.put('./__partilha/meta', new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
  } catch (_) {}
  return Response.redirect(new URL('./index.html?partilha=1', self.location.href).href, 303);
}

self.addEventListener('fetch', (ev) => {
  const pedido = ev.request;
  if (pedido.method === 'POST' && new URL(pedido.url).pathname.endsWith('/partilhar')) {
    ev.respondWith(receberPartilha(pedido));
    return;
  }
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  // Só ficheiros da própria app; pedidos externos (ex.: moradas OpenStreetMap) seguem normalmente
  if (url.origin !== self.location.origin) return;

  if (pedido.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    ev.respondWith(paginaRedePrimeiro(pedido));
    return;
  }
  ev.respondWith(cachePrimeiro(pedido));
});
