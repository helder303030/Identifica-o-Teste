/*
 * SIP — Service Worker
 * Guarda a aplicação no telemóvel para funcionar sem internet.
 *
 * - index.html: tenta sempre a versão mais recente (rede primeiro, com limite
 *   de tempo); sem rede ou com rede muito lenta, usa a cópia guardada.
 * - transito.js, transito_qa.js (perguntas e respostas), transito_lei.js (artigos
 *   da lei), transito_codigos.js e transito_codigos_rst.js (codificação das infrações do CE e do RST) e codigo_estrada.js
 *   (texto do Código da Estrada): também rede
 *   primeiro, para nunca ficar uma versão antiga do Trânsito com um index.html novo.
 * - legislacao.js e as leis (leis/*.js, um ficheiro por lei): também rede primeiro.
 * - Restantes ficheiros (ícone, manifesto, biblioteca de PDF): cópia guardada
 *   primeiro, atualizada em segundo plano.
 *
 * Ao alterar ficheiros que não sejam o index.html, aumentar a versão abaixo.
 */
const VERSAO_CACHE = 'sip-cache-v446';
const FICHEIROS_APP = [
  './',
  './index.html',
  './transito.js',
  './rvd2.js',
  './boletim_word.js',
  './transito_qa.js',
  './transito_lei.js',
  './transito_codigos.js',
  './transito_codigos_rst.js',
  './codigo_estrada.js',
  './legislacao.js',
  './leg_chat.js',
  './leis/lista.js',
  './leis/carreira/lista.js',   // os documentos da Carreira e disciplina não vão aqui: cada telemóvel só descarrega os da sua instituição
  './leis/crp.js',
  './leis/cp.js',
  './leis/cpp.js',
  './leis/rgco.js',
  './leis/droga.js',
  './leis/consumo.js',
  './leis/armas.js',
  './leis/vd.js',
  './leis/lsi.js',
  './leis/loic.js',
  './leis/ident.js',
  './leis/lpcjp.js',
  './leis/lte.js',
  './leis/vitima.js',
  './leis/vigilancia.js',
  './leis/estrangeiros.js',
  './leis/mde.js',
  './leis/ruido.js',
  './leis/dl2.js',
  './leis/cisv.js',
  './leis/matriculas.js',
  './leis/seguro.js',
  './leis/inspecoes.js',
  './leis/alcool.js',
  './leis/desporto.js',
  './leis/jogo.js',
  './leis/segpriv.js',
  './leis/ciber.js',
  './leis/testemunhas.js',
  './manifest.json',
  './images.png',
  './icone-192.png',
  './icone-512.png',
  './icone-tatica.png',
  './icone-cab.png',
  './vendor/jspdf.umd.min.js',
  './vendor/pdf-lib.min.js',
  './vendor/pdfjs/pdf.min.js',
  './vendor/pdfjs/pdf.worker.min.js',
  './vendor/jsQR.js',
  './vendor/qrcode.js',
  './vendor/leaflet/leaflet.js',
  './vendor/leaflet/leaflet.css',
  './modelos/boletim-armas.png',
  './modelos/boletim-lado.jpg',
  './modelos/boletim-fundo.jpg',
  './modelos/boletim-assin.png',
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
  './modelos/rvd2-1.png',
  './modelos/rvd2-2.png',
  './modelos/rvd2-3.png',
  './modelos/rvd2-4.png',
  './modelos/rvd2-5.png',
  './modelos/rvd2-6.png',
  './modelos/rvd2-7.png',
  './modelos/rvd2-8.png',
  './modelos/boletim.pdf',
  './modelos/danos.png',
  './modelos/brasao-lisboa.png',
  './vendor/firebase/firebase-app-compat.js',
  './vendor/firebase/firebase-auth-compat.js',
  './vendor/firebase/firebase-firestore-compat.js',
  './audio/en/a.wav',
  './audio/en/b.wav',
  './audio/en/c.wav',
  './audio/en/d.wav',
  './audio/en/e.wav',
  './audio/en/f.wav',
  './audio/en/g.wav',
  './audio/en/h.wav',
  './audio/en/i.wav',
  './audio/en/j.wav',
  './audio/en/k.wav',
  './audio/en/l.wav',
  './audio/en/m.wav',
  './audio/en/n.wav',
  './audio/en/o.wav',
  './audio/en/p.wav',
  './audio/en/q.wav',
  './audio/en/r.wav',
  './audio/en/s.wav',
  './audio/en/t.wav',
  './audio/en/u.wav',
  './audio/en/v.wav',
  './audio/en/w.wav',
  './audio/en/x.wav',
  './audio/en/y.wav',
  './audio/en/z.wav',
  './audio/en/0.wav',
  './audio/en/1.wav',
  './audio/en/2.wav',
  './audio/en/3.wav',
  './audio/en/4.wav',
  './audio/en/5.wav',
  './audio/en/6.wav',
  './audio/en/7.wav',
  './audio/en/8.wav',
  './audio/en/9.wav',
  './audio/en/dash.wav',
  './audio/en/slash.wav',
  './audio/en/decimal.wav',
  './audio/en/comma.wav',
  './audio/en/at.wav',
  './audio/en/plus.wav',
  './audio/en/break.wav',
  './audio/pt/a.wav',
  './audio/pt/b.wav',
  './audio/pt/c.wav',
  './audio/pt/d.wav',
  './audio/pt/e.wav',
  './audio/pt/f.wav',
  './audio/pt/g.wav',
  './audio/pt/h.wav',
  './audio/pt/i.wav',
  './audio/pt/j.wav',
  './audio/pt/k.wav',
  './audio/pt/l.wav',
  './audio/pt/m.wav',
  './audio/pt/n.wav',
  './audio/pt/o.wav',
  './audio/pt/p.wav',
  './audio/pt/q.wav',
  './audio/pt/r.wav',
  './audio/pt/s.wav',
  './audio/pt/t.wav',
  './audio/pt/u.wav',
  './audio/pt/v.wav',
  './audio/pt/w.wav',
  './audio/pt/x.wav',
  './audio/pt/y.wav',
  './audio/pt/z.wav',
  './audio/pt/0.wav',
  './audio/pt/1.wav',
  './audio/pt/2.wav',
  './audio/pt/3.wav',
  './audio/pt/4.wav',
  './audio/pt/5.wav',
  './audio/pt/6.wav',
  './audio/pt/7.wav',
  './audio/pt/8.wav',
  './audio/pt/9.wav',
  './audio/pt/dash.wav',
  './audio/pt/slash.wav',
  './audio/pt/decimal.wav',
  './audio/pt/comma.wav',
  './audio/pt/at.wav',
  './audio/pt/plus.wav',
  './audio/pt/break.wav'
];
const LIMITE_REDE_MS = 3500;

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(VERSAO_CACHE)
      .then((cache) => cache.addAll(FICHEIROS_APP.map((f) => new Request(f, { cache: 'reload' }))))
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

// Trânsito: rede primeiro (com limite de tempo); sem rede, a cópia guardada
async function ficheiroRedePrimeiro(pedido) {
  const cache = await caches.open(VERSAO_CACHE);
  // Chave pelo caminho dentro da app (ex.: ./transito.js, ./leis/cp.js)
  const base = new URL(self.registration ? self.registration.scope : self.location.href).pathname;
  const caminho = new URL(pedido.url).pathname;
  const chave = './' + (caminho.startsWith(base) ? caminho.slice(base.length) : caminho.split('/').pop());
  const redePromessa = fetch(pedido, { cache: 'no-cache' }).then((resp) => {
    if (resp && resp.ok) cache.put(chave, resp.clone());
    return resp;
  });
  try {
    return await Promise.race([
      redePromessa,
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), LIMITE_REDE_MS))
    ]);
  } catch (_) {
    const guardada = await cache.match(chave);
    if (guardada) return guardada;
    return redePromessa;
  }
}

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
  if (/\/(transito(_qa|_lei|_codigos|_codigos_rst)?|codigo_estrada(_pdf)?|rvd2|legislacao|leg_chat)\.js$/.test(url.pathname) || /\/leis\/(carreira\/)?[a-z0-9_]+\.js$/.test(url.pathname)) {
    ev.respondWith(ficheiroRedePrimeiro(pedido));
    return;
  }
  ev.respondWith(cachePrimeiro(pedido));
});
