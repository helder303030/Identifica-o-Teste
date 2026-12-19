// Ficha RVD-1L: confere a cotação (Secção E) com as regras e as tabelas do modelo RVD-1L revisto.
// As tabelas estão aqui escritas à parte, tal como aparecem no modelo (faixas de pontos), para não depender do código da app.
// Correr: node testes/rvd.js — tem de acabar em «RVD: sem erros».
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const ini = html.indexOf('const RVD_RESP = '), fim = html.indexOf('function diasMaxRvd(');
if (ini < 0 || fim < ini) { console.log('RVD: não encontrei o código da cotação'); process.exit(1); }
const ctx = {}; vm.createContext(ctx);
vm.runInContext(html.slice(ini, fim) + '\nthis.F = RVD_FATORES; this.calc = calcularRvd; this.T = RVD_TABELAS; this.DIAS = RVD_DIAS;', ctx);
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };

// ---- Modelo: fatores, fatores com (+1), máximos ----
const PLUS1 = ['A1', 'B2', 'B3', 'B4', 'B5', 'C1.1', 'C1.3', 'C1.5'];
const IDS = { A: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'], B: ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9'],
  C1: ['C1.1', 'C1.2', 'C1.3', 'C1.4', 'C1.5'], C2: ['C2.1', 'C2.2', 'C2.3', 'C2.4', 'C2.5'], C3: ['C3.1', 'C3.2', 'C3.3', 'C3.4', 'C3.5'] };
Object.keys(IDS).forEach(s => ok(JSON.stringify(ctx.F[s].map(f => f.id)) === JSON.stringify(IDS[s]), `Secção ${s}: fatores ${ctx.F[s].map(f => f.id)}`));
Object.values(ctx.F).flat().forEach(f => ok(!!f.mais1 === PLUS1.includes(f.id), `${f.id}: indicação (+1) errada`));

// ---- Tabelas de cotação do modelo (N/A+S/I = 0..10): faixas Baixo | Médio | Elevado | Extremo ----
const TAB = {
  C1: { max: 28, baixo: ['0-7', '0-6', '0-6', '0-6', '0-6', '0-5', '0-5', '0-5', '0-5', '0-4', '0-4'],
    medio: ['8-14', '7-13', '7-13', '7-12', '7-12', '6-11', '6-11', '6-10', '6-10', '5-9', '5-9'],
    elevado: ['15-19', '14-18', '14-18', '13-17', '13-16', '12-16', '12-15', '11-14', '11-14', '10-13', '10-12'],
    extremo: [20, 19, 19, 18, 17, 17, 16, 15, 15, 14, 13] },
  C2: { max: 25, baixo: ['0-6', '0-6', '0-5', '0-5', '0-5', '0-5', '0-4', '0-4', '0-4', '0-4', '0-4'],
    medio: ['7-12', '7-12', '6-11', '6-11', '6-10', '6-10', '5-9', '5-9', '5-8', '5-8', '5-7'],
    elevado: ['13-17', '13-16', '12-16', '12-15', '11-14', '11-14', '10-13', '10-12', '9-11', '9-11', '8-10'],
    extremo: [18, 17, 17, 16, 15, 15, 14, 13, 12, 12, 11] },
  OUTRA: { max: 20, baixo: ['0-5', '0-4', '0-4', '0-4', '0-4', '0-3', '0-3', '0-3', '0-3', '0-2', '0-2'],
    medio: ['6-10', '5-9', '5-9', '5-8', '5-8', '4-7', '4-7', '4-6', '4-6', '3-5', '3-5'],
    elevado: ['11-14', '10-13', '10-12', '9-11', '9-11', '8-10', '8-9', '7-9', '7-8', '6-7', '6-7'],
    extremo: [15, 14, 13, 12, 12, 11, 10, 10, 9, 8, 8] }
};
TAB.C3 = TAB.C2; // no modelo, A+B+C2 e A+B+C3 têm a mesma tabela
const dentro = (faixa, pt) => { const [a, b] = faixa.split('-').map(Number); return pt >= a && pt <= b; };
function nivelModelo(comb, pt, nasi) {
  const t = TAB[comb];
  if (dentro(t.baixo[nasi], pt)) return 'Baixo';
  if (dentro(t.medio[nasi], pt)) return 'Médio';
  if (dentro(t.elevado[nasi], pt)) return 'Elevado';
  if (pt >= t.extremo[nasi]) return 'Extremo';
  return '?';
}
// as faixas do modelo não têm buracos nem sobreposições
Object.keys(TAB).forEach(comb => { for (let n = 0; n <= 10; n++) for (let pt = 0; pt <= TAB[comb].max; pt++) ok(nivelModelo(comb, pt, n) !== '?', `Tabela ${comb}, N/A+S/I=${n}, ${pt} pontos sem faixa`); });
// máximos do modelo: S em todos os fatores (os +1 valem 2)
Object.keys(TAB).forEach(comb => {
  const ids = IDS.A.concat(IDS.B, comb === 'OUTRA' ? [] : IDS[comb]);
  const max = ids.reduce((s, id) => s + (PLUS1.includes(id) ? 2 : 1), 0);
  ok(max === TAB[comb].max, `Máximo ${comb}: ${max} (modelo ${TAB[comb].max})`);
  ok(ctx.T[comb].max === TAB[comb].max, `Máximo ${comb} na app: ${ctx.T[comb].max}`);
});

// ---- Regras de cotação do modelo ----
// S = 1 valor (2 nos fatores com +1); N = 0; N/A e S/I = 0 valores, mas somam-se pelo número de respostas.
function esperado(a) {
  const comb = a.tip;
  const ids = IDS.A.concat(IDS.B, comb === 'OUTRA' ? [] : IDS[comb]);
  let pt = 0, nasi = 0;
  ids.forEach(id => { const v = a.r[id]; if (v === 'S') pt += PLUS1.includes(id) ? 2 : 1; else if (v === 'NA' || v === 'SI') nasi += 1; });
  const hom = a.r.A1 === 'S' && (a.esp.A1 || []).some(k => k === 'htent' || k === 'hcons');
  const nivel = hom ? 'Extremo' : nasi > 10 ? 'Médio' : nivelModelo(comb, pt, nasi);
  return { pt, nasi, nivel };
}
const RESP = ['S', 'N', 'NA', 'SI'];
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
let casos = 0;
function conferir(a, nome) {
  const e = esperado(a), c = ctx.calc(a); casos++;
  ok(c.completo, `${nome}: cotação incompleta`);
  ok(c.pontos === e.pt, `${nome}: pontos ${c.pontos} (modelo ${e.pt})`);
  ok(c.nasi === e.nasi, `${nome}: N/A+S/I ${c.nasi} (modelo ${e.nasi})`);
  ok(c.nivel === e.nivel, `${nome}: nível ${c.nivel} (modelo ${e.nivel}; ${e.pt} pontos, N/A+S/I=${e.nasi})`);
}
function caso(tip, r, esp) { return { tip, r, esp: esp || {} }; }
function todos(tip, v) { const r = {}; IDS.A.concat(IDS.B, tip === 'OUTRA' ? [] : IDS[tip]).forEach(id => { r[id] = v; }); return r; }

// casos ao acaso (com pesos diferentes para cobrir as colunas 0..10 e mais de 10)
['C1', 'C2', 'C3', 'OUTRA'].forEach(tip => {
  for (let i = 0; i < 6000; i++) {
    const r = {}, pNasi = rnd() * 0.6, pS = rnd();
    IDS.A.concat(IDS.B, tip === 'OUTRA' ? [] : IDS[tip]).forEach(id => { const x = rnd(); r[id] = x < pNasi ? (rnd() < 0.5 ? 'NA' : 'SI') : rnd() < pS ? 'S' : 'N'; });
    const esp = r.A1 === 'S' && rnd() < 0.1 ? { A1: [rnd() < 0.5 ? 'htent' : 'hcons'] } : { A1: ['vd'] };
    conferir(caso(tip, r, esp), `${tip} ao acaso #${i}`);
  }
});
// todas as combinações de pontos e colunas, uma a uma (fatores sem +1 para o S/I, +1 para pontos)
['C1', 'C2', 'C3', 'OUTRA'].forEach(tip => {
  const ids = IDS.A.concat(IDS.B, tip === 'OUTRA' ? [] : IDS[tip]);
  for (let n = 0; n <= Math.min(10, ids.length); n++) {
    const resto = ids.slice(n); // os primeiros n ficam S/I
    for (let pt = 0; pt <= TAB[tip].max; pt++) {
      const r = {}; ids.slice(0, n).forEach(id => { r[id] = 'SI'; });
      let falta = pt; const um = resto.filter(id => !PLUS1.includes(id)), dois = resto.filter(id => PLUS1.includes(id));
      dois.forEach(id => { if (falta >= 2) { r[id] = 'S'; falta -= 2; } else r[id] = 'N'; });
      um.forEach(id => { if (falta >= 1) { r[id] = 'S'; falta -= 1; } else r[id] = 'N'; });
      if (falta === 0) conferir(caso(tip, r, { A1: ['vd'] }), `${tip} ${pt} pontos com ${n} S/I`);
    }
  }
});

// ---- Casos concretos (+1) ----
{ // S num fator +1 vale 2
  const r = todos('C1', 'N'); r.B5 = 'S'; const c = ctx.calc(caso('C1', r));
  ok(c.pontos === 2 && c.nasi === 0, `B5=S deve dar 2 pontos e N/A+S/I=0 (deu ${c.pontos} / ${c.nasi})`);
}
{ // S/I e N/A num fator +1 contam 1 (não 2)
  const r = todos('C1', 'N'); r.A1 = 'SI'; r.B2 = 'NA'; r['C1.5'] = 'SI'; const c = ctx.calc(caso('C1', r));
  ok(c.pontos === 0 && c.nasi === 3, `A1=S/I, B2=N/A, C1.5=S/I devem dar N/A+S/I=3 (deu ${c.nasi})`);
  ok(c.partes.A.si === 1 && c.partes.B.na === 1 && c.partes.C.si === 1, 'Nº N/A e Nº S/I por secção devem ser 1');
}
{ // exemplo explicado ao dono: 13 pontos e S/I em 2 fatores +1 → Médio (com a conta antiga dava Elevado)
  const r = todos('C1', 'N'); r.A1 = 'SI'; r.B3 = 'SI';
  ['B2', 'B4', 'B5', 'C1.1', 'C1.3'].forEach(id => { r[id] = 'S'; }); ['A2', 'A3', 'B1'].forEach(id => { r[id] = 'S'; }); // 5×2 + 3 = 13
  const c = ctx.calc(caso('C1', r));
  ok(c.pontos === 13 && c.nasi === 2 && c.nivel === 'Médio', `13 pontos + 2 S/I em fatores +1: ${c.pontos} / ${c.nasi} / ${c.nivel} (modelo 13 / 2 / Médio)`);
}
{ // homicídio no A1 → sempre Extremo
  const r = todos('OUTRA', 'N'); r.A1 = 'S'; const c = ctx.calc(caso('OUTRA', r, { A1: ['hcons'] }));
  ok(c.nivel === 'Extremo' && c.homicidio, 'A1 com homicídio consumado deve dar Extremo');
  const c2 = ctx.calc(caso('OUTRA', r, { A1: ['htent', 'vd'] }));
  ok(c2.nivel === 'Extremo', 'A1 com homicídio tentado deve dar Extremo');
}
{ // mais de 10 N/A+S/I → Médio; exatamente 10 → tabela
  const r = todos('C1', 'SI'); const c = ctx.calc(caso('C1', r));
  ok(c.nasi === 20 && c.maisDe10 && c.nivel === 'Médio', `20 S/I: ${c.nasi} / ${c.nivel}`);
  const r2 = todos('C1', 'N'); ['A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'B6', 'B7', 'B8', 'B9'].forEach(id => { r2[id] = 'NA'; }); r2.A1 = 'S';
  const c2 = ctx.calc(caso('C1', r2));
  ok(c2.nasi === 10 && !c2.maisDe10, `10 N/A: ${c2.nasi} deve usar a tabela`);
  r2.B2 = 'SI'; const c3 = ctx.calc(caso('C1', r2));
  ok(c3.nasi === 11 && c3.maisDe10 && c3.nivel === 'Médio', `11 N/A+S/I (um num fator +1): ${c3.nasi} / ${c3.nivel}`);
}
// prazos de reavaliação do modelo
ok(JSON.stringify(ctx.DIAS) === JSON.stringify({ Extremo: 3, Elevado: 7, 'Médio': 30, Baixo: 60 }), 'Prazos: Extremo 3, Elevado 7, Médio 30, Baixo 60 dias');

console.log(`Casos conferidos: ${casos}`);
if (erros.length) { console.log(`RVD: ${erros.length} erro(s)`); erros.slice(0, 30).forEach(e => console.log(' - ' + e)); process.exit(1); }
console.log('RVD: sem erros');
