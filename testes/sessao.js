// Prepara uma página de teste: serve os ficheiros da app diretamente do disco (sem servidor nem Firebase)
// e simula uma sessão já confirmada. Uso: await require('./sessao.js')(pagina[, pastaDaApp])
// Dá também uma pasta de saída para os prints (testes/saida/, que não vai para o GitHub).
const fs = require('fs'), path = require('path');
const TIPOS = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.traineddata': 'application/octet-stream', '.gz': 'application/gzip', '.wasm': 'application/wasm' };
const SAIDA = path.join(__dirname, 'saida');
fs.mkdirSync(SAIDA, { recursive: true });
module.exports = async (p, raizApp) => {
  const RAIZ = path.resolve(raizApp || process.env.RAIZ || path.join(__dirname, '..'));
  await p.route('http://localhost:8765/**', r => {
    if (/vendor\/firebase\//.test(r.request().url())) return r.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    const u = new URL(r.request().url());
    const f = path.join(RAIZ, decodeURIComponent(u.pathname));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: TIPOS[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const c = document.getElementById('boxConta'); if (c) c.classList.add('open'); }));
  // Por defeito os testes deixam escolher o aspeto (a app real começa em "Só Novo")
  await p.addInitScript(() => { try { localStorage.setItem('sip_acesso_v1', JSON.stringify({ uid: 't', utilizador: 'teste', nome: 'Teste', admin: false, verificadoEm: Date.now(), diasOffline: 7 })); localStorage.setItem('sip_versao_vista', '2.0.0'); if (!localStorage.getItem('sip_transito')) localStorage.setItem('sip_transito', '1'); if (!localStorage.getItem('sip_aspeto_regra')) localStorage.setItem('sip_aspeto_regra', 'escolha_classico'); } catch (_) {} });
};
module.exports.SAIDA = SAIDA;
