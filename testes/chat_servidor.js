// Servidor do chat (função «perguntar»): modelo de reserva. Testa a passagem para o modelo de reserva no handler «perguntar», com o Firebase e a Google simulados
const Module = require('module');
const path = require('path');
const RAIZ = path.join(__dirname, '..', 'functions');
process.env.SIP_ESPERA_503 = '1';
let geral = {}, escritas = [], perfil = { ativo: true, chat: true, nome: 'Teste' };
const doc = (p) => ({ get: async () => {
  if (p === 'config/segredos') return { exists: true, data: () => ({ iaChave: 'chave_teste' }) };
  if (p === 'config/geral') return { exists: true, data: () => geral };
  if (p.startsWith('utilizadores/')) return { exists: true, data: () => perfil };
  return { exists: false, data: () => ({}) };
}, set: async (v) => { escritas.push([p, v]); } });
const fakeAdmin = { initializeApp() {}, firestore: Object.assign(() => ({ doc }), { FieldValue: { serverTimestamp: () => 'TS', increment: (n) => ({ inc: n }) } }), auth: () => ({ verifyIdToken: async () => ({ uid: 'u1' }) }) };
const handlers = {};
const fakeFns = { onRequest: (o, h) => h };
const orig = Module._load;
Module._load = function (req, ...r) {
  if (req === 'firebase-admin') return fakeAdmin;
  if (req === 'firebase-functions/v2/https') return fakeFns;
  if (/firebase-functions/.test(req)) return {};
  return orig.call(this, req, ...r);
};
const F = require(path.join(RAIZ, 'index.js'));
const resposta = { candidates: [{ content: { parts: [{ text: JSON.stringify({ tipo: 'resposta', texto: 'Ok', perguntas: [], enquadramento: [], procedimento: [], artigos: [], precisa: [] }) }] } }] };
let chamadas = [];
function google(porModelo) {
  global.fetch = async (url) => { const m = decodeURIComponent(url.match(/models\/([^:]+):/)[1]); chamadas.push(m); const v = porModelo[m]; const st = Array.isArray(v) ? (v.length > 1 ? v.shift() : v[0]) : (v || 200);
    return { status: st, ok: st === 200, json: async () => (st === 200 ? resposta : { error: { status: 'X', message: 'erro ' + st } }) }; };
}
async function correr(corpo) {
  let out; const res = { set() {}, status(s) { return { json: (c) => { out = { s, c }; }, send() {} }; } };
  const req = { method: 'POST', get: (h) => (h === 'authorization' ? 'Bearer x' : ''), body: corpo || { modo: 'geral', mensagens: [{ papel: 'u', texto: 'Pergunta de teste' }], artigos: [{ id: 'cp:203', ref: 'CP 203.º', tit: 'Furto', texto: 'Quem...' }], leis: ['CP'] } };
  chamadas = []; escritas = [];
  await F.perguntar(req, res);
  return out;
}
const falhas = []; const ok = (c, m) => { if (!c) falhas.push(m); };
(async () => {
  google({}); let o = await correr();
  ok(o.c.ok && !o.c.reserva && chamadas.join() === 'gemini-flash-latest', 'normal: ' + JSON.stringify([o, chamadas]));
  google({ 'gemini-flash-latest': 429 }); o = await correr();
  ok(o.c.ok && o.c.reserva && o.c.modelo === 'gemini-flash-lite-latest' && chamadas.join() === 'gemini-flash-latest,gemini-flash-lite-latest', '429 → reserva: ' + JSON.stringify([o, chamadas]));
  ok(escritas.every(([, v]) => v.reserva && v.reserva.inc === 1 && v.perguntas.inc === 1), 'contador reserva: ' + JSON.stringify(escritas));
  google({ 'gemini-flash-latest': 503 }); o = await correr();
  ok(o.c.ok && o.c.reserva && chamadas.join() === 'gemini-flash-latest,gemini-flash-latest,gemini-flash-lite-latest', '503 → repete uma vez e passa à reserva: ' + JSON.stringify(chamadas));
  google({ 'gemini-flash-latest': [503, 200] }); o = await correr();
  ok(o.c.ok && !o.c.reserva && chamadas.join() === 'gemini-flash-latest,gemini-flash-latest', '503 momentâneo → a 2.ª tentativa responde: ' + JSON.stringify(chamadas));
  google({ 'gemini-flash-latest': 503, 'gemini-flash-lite-latest': [503, 200] }); o = await correr();
  ok(o.c.ok && o.c.reserva && chamadas.length === 4, 'reserva com 503 momentâneo → repete a reserva: ' + JSON.stringify(chamadas));
  google({ 'gemini-flash-latest': 503, 'gemini-flash-lite-latest': 503 }); o = await correr();
  ok(!o.c.ok && o.c.erro === 'sobrecarregado' && chamadas.length === 4, 'os dois sobrecarregados → «sobrecarregado»: ' + JSON.stringify([o, chamadas]));
  google({ 'gemini-flash-latest': 429, 'gemini-flash-lite-latest': 503 }); o = await correr();
  ok(!o.c.ok && o.c.erro === 'sobrecarregado' && chamadas.length === 3, '429 + reserva 503 → «sobrecarregado»: ' + JSON.stringify([o, chamadas]));
  google({ 'gemini-flash-latest': 429, 'gemini-flash-lite-latest': 429 }); o = await correr();
  ok(!o.c.ok && o.c.erro === 'ocupado', 'os dois sem limite → ocupado: ' + JSON.stringify(o));
  geral = { iaReserva: false }; google({ 'gemini-flash-latest': 429 }); o = await correr();
  ok(!o.c.ok && o.c.erro === 'ocupado' && chamadas.length === 1, 'reserva desligada: ' + JSON.stringify([o, chamadas]));
  geral = { iaReserva: 'modelo-errado' }; google({ 'gemini-flash-latest': 429, 'modelo-errado': 404 }); o = await correr();
  ok(!o.c.ok && o.c.erro === 'ocupado', 'reserva com nome errado → ocupado: ' + JSON.stringify(o));
  geral = { iaModelo: 'outro' }; google({ outro: 404 }); o = await correr();
  ok(o.c.ok && !o.c.reserva && chamadas.join() === 'outro,gemini-flash-latest', '404 → padrão: ' + JSON.stringify(chamadas));
  geral = {}; google({ 'gemini-flash-latest': 400 }); o = await correr();
  ok(!o.c.ok && chamadas.length === 1, '400 não passa para a reserva');
  // ✍️ Tornar formal: o mesmo servidor, outro pedido
  // acesso próprio: conta só com o chat → recusado; com «formal» ou «formalTodos» → aceite; só com «formal» o chat é recusado
  geral = {}; o = await correr({ modo: 'formal', texto: 'fui ao local' });
  ok(!o.c.ok && o.c.erro === 'semacesso', 'formal sem acesso devia ser recusado: ' + JSON.stringify(o));
  perfil = { ativo: true, formal: true, nome: 'Teste' }; o = await correr();
  ok(!o.c.ok && o.c.erro === 'semacesso', 'só com formal o chat devia ser recusado: ' + JSON.stringify(o));
  perfil = { ativo: true, chat: true, formal: true, nome: 'Teste' };
  geral = {}; global.fetch = async (url) => { chamadas.push('f'); return { status: 200, ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ texto: 'Desloquei-me ao local.', alteracoes: ['x'] }) }] } }] }) }; };
  o = await correr({ modo: 'formal', texto: 'fui ao local' });
  ok(o.c.ok && o.c.resposta.texto === 'Desloquei-me ao local.' && escritas.length === 2, 'formal: ' + JSON.stringify(o));
  perfil = { ativo: true, nome: 'Teste' }; geral = { formalTodos: true }; o = await correr({ modo: 'formal', texto: 'fui ao local' });
  ok(o.c.ok, 'formal ligado para todos devia ser aceite: ' + JSON.stringify(o));
  perfil = { ativo: true, chat: true, formal: true, nome: 'Teste' }; geral = {};
  o = await correr({ modo: 'formal', texto: '' });
  ok(!o.c.ok && o.s === 400, 'formal sem texto devia dar erro');
  console.log(falhas.length ? 'FALHAS:\n' + falhas.join('\n') : 'RESERVA: sem erros');
})();
