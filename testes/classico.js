// Confirma que o aspeto Clássico está igual ao da v215 (regra do projeto: "sem alterar uma vírgula"), exceto o cabeçalho e o ícone (mudaram na v307, a pedido do dono) e a linha «✨ Tema SIP» das Definições (v343, exceção pedida pelo dono).
// Tira prints das Definições e do Registo na v215 (tirada do git para testes/v215/) e na versão atual, sem o cabeçalho, e compara-os.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const sessao = require('./sessao.js'), SAIDA = sessao.SAIDA;
const RAIZ = path.join(__dirname, '..'), V215 = path.join(__dirname, 'v215'), COMMIT_V215 = '7d24cd1';
if (!fs.existsSync(path.join(V215, 'index.html'))) {
  fs.mkdirSync(V215, { recursive: true });
  execSync(`git -C "${RAIZ}" archive ${COMMIT_V215} | tar -x -C "${V215}"`);
}
async function capturar(raiz, pref, tv) {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
  await p.clock.setFixedTime(new Date('2026-12-06T10:00:00'));
  await sessao(p, raiz);
  await p.addInitScript((tv) => { try { localStorage.setItem('sip_aviso_uso_ok','1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: tv })); localStorage.setItem('sip_dp_aviso', String(Date.now())); } catch(_){} }, tv);
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m=>m.classList.remove('open')); fecharAvisoCentral();
    abrirAba('definicoes'); definirCardRecolhivel('boxConta', true); const l = document.getElementById('linhaAspeto'); if (l) l.remove(); const lt = document.getElementById('linhaTemaSip'); if (lt) lt.remove(); document.getElementById('contaVersao').textContent = 'X'; document.querySelectorAll('img').forEach(i => i.style.visibility = 'hidden'); const cab = document.querySelector('.topbar'); if (cab) cab.remove(); window.scrollTo(0,0); });
  await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'}); await p.waitForTimeout(500);
  const f1 = path.join(SAIDA, `${pref}_definicoes.png`), f2 = path.join(SAIDA, `${pref}_registo.png`);
  await p.screenshot({ path: f1, fullPage: true });
  await p.evaluate(() => { abrirAba('registo'); window.scrollTo(0,0); }); await p.waitForTimeout(400); await p.screenshot({ path: f2, fullPage: true });
  await b.close(); return [f1, f2];
}
(async () => {
  // A versão dos Termos aceite tem de ser a da app (senão aparece a janela dos Termos por cima e o print muda)
  const termosAtual = (fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8').match(/const TERMOS_VERSAO = '([^']+)'/) || [])[1] || '1.0';
  const a = await capturar(V215, 'classico_v215', '1.2'), b = await capturar(RAIZ, 'classico_atual', termosAtual);
  const iguais = ['Definições', 'Registo'].map((n, i) => [n, fs.readFileSync(a[i]).equals(fs.readFileSync(b[i]))]);
  iguais.forEach(([n, ok]) => console.log(`${ok ? 'IGUAL    ' : 'DIFERENTE'} ${n}`));
  console.log(iguais.every(x => x[1]) ? 'CLASSICO IGUAL À v215 (sem o cabeçalho)' : 'ATENÇÃO: o Clássico mudou (ver os prints em testes/saida/)');
  process.exitCode = iguais.every(x => x[1]) ? 0 : 1;
})();
