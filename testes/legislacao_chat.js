// 💬 Perguntar à Legislação (leg_chat.js + functions/ia.js), com dados inventados e sem Internet:
// (1) troca dos dados pessoais por marcas e reposição; (2) escolha dos artigos a enviar (palavras do dia a dia,
// artigos citados, natureza); (3) pedido e resposta do servidor (ia.js: limites, instruções, leitura do JSON);
// (4) ecrã nos dois aspetos com o servidor simulado: botão, pré-visualização das marcas, resposta, artigos que abrem
// o leitor e voltam ao chat, segundo pedido com os artigos em falta, erros e Carreira e disciplina.
// Tem de acabar em «LEGISLACAO_CHAT: sem erros». Uso: node testes/legislacao_chat.js
const path = require('path');
const fs = require('fs');
const RAIZ = path.join(__dirname, '..');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };

global.window = global;
const LISTA = require(path.join(RAIZ, 'leis/lista.js'));
LISTA.filter((l) => !l.ce).forEach((l) => require(path.join(RAIZ, 'leis', l.id + '.js')));
const M = require(path.join(RAIZ, 'legislacao.js'));
const C = require(path.join(RAIZ, 'leg_chat.js'));
const IA = require(path.join(RAIZ, 'functions/ia.js'));
const B = M.indexar(Object.assign({}, global.SIP_LEIS), LISTA.filter((l) => !l.ce));

// ---------------- 1) Dados pessoais → marcas (dados inventados) ----------------
{
  const mapa = C.novoMapa();
  const t = C.anonimizar('Ontem o João Manuel Silva, NIF 123456789, partiu o vidro do carro AA-12-BB da Maria Costa na Rua das Flores, n.º 12, 2.º esq., 1100-123 Lisboa. Telemóvel 912 345 678, email ze.teste@exemplo.pt, CC 12345678 9 ZZ1.', mapa);
  ['João', 'Silva', '123456789', 'AA-12-BB', 'Maria Costa', 'Flores', '1100-123', '912 345 678', 'ze.teste@exemplo.pt', '12345678 9 ZZ1'].forEach((d) => ok(!t.includes(d), 'Marcas: ficou à vista «' + d + '» → ' + t));
  ['[NOME 1]', '[NIF 1]', '[MATRÍCULA 1]', '[NOME 2]', '[MORADA 1]', '[CÓDIGO POSTAL 1]', '[TELEFONE 1]', '[EMAIL 1]', '[DOCUMENTO 1]'].forEach((m) => ok(t.includes(m), 'Marcas: falta ' + m + ' → ' + t));
  ok(/partiu o vidro do carro/.test(t) && /^Ontem o /.test(t), 'Marcas: tirou palavras que não são dados pessoais → ' + t);
  const t2 = C.anonimizar('Pedro bateu no João Manuel Silva. O suspeito chama-se Rui e conduzia o 12-AB-34.', mapa);
  ok(t2.startsWith('[NOME 3] bateu no [NOME 1].'), 'Marcas: o mesmo nome devia ter a mesma marca e o nome no início da frase devia ser trocado → ' + t2);
  ok(/chama-se \[NOME 4\]/.test(t2) && /\[MATRÍCULA 2\]/.test(t2), 'Marcas: nome a meio da frase / matrícula → ' + t2);
  const t3 = 'Furto de 200 euros numa loja em Setembro, segundo o Código Penal e o artigo 203.º. O Ministério Público e a Polícia Judiciária?';
  const t4 = 'Um homem furtou no supermercado artigos no valor de 10 Euros e 3 Kg de carne.';
  ok(C.anonimizar(t4, mapa) === t4, 'Marcas: «10 Euros» / «3 Kg» trocados por marcas → ' + C.anonimizar(t4, mapa));
  ok(C.anonimizar(t3, mapa) === t3, 'Marcas: trocou palavras que não são dados pessoais → ' + C.anonimizar(t3, mapa));
  ok(C.repor('O [NOME 1] e a [NOME 2] no [MATRÍCULA 1]; [NOME 99]', mapa) === 'O João Manuel Silva e a Maria Costa no AA-12-BB; [NOME 99]', 'Marcas: repor → ' + C.repor('O [NOME 1] e a [NOME 2] no [MATRÍCULA 1]; [NOME 99]', mapa));
}

// ---------------- 2) Artigos a enviar ----------------
{
  const ids = (q, f, extra) => C.recolher(B, M, q, f, extra).map((a) => a.lei + ':' + a.k);
  const furto = ids('um indivíduo partiu o vidro de um carro e levou uma mala que estava lá dentro');
  ok(furto.includes('cp:203') && furto.includes('cp:212'), 'Artigos: furto/dano sem o CP 203.º ou 212.º: ' + furto.join(' '));
  ok(furto.includes('cp:207'), 'Artigos: furto sem a norma da natureza (CP 207.º): ' + furto.join(' '));
  ok(ids('chamou-lhe ladrão em frente aos vizinhos').includes('cp:181'), 'Artigos: injúria sem o CP 181.º');
  ok(ids('encontrei uma navalha no bolso de um indivíduo')[0] === 'armas:86', 'Artigos: navalha sem a Lei das Armas 86.º em primeiro');
  ok(ids('o marido bateu na mulher em casa').includes('cp:152'), 'Artigos: violência doméstica sem o CP 152.º');
  // Veículos (v445): matrícula estrangeira, chapa gasta, seguro e inspeção
  {
    const q1 = 'Um carro com matrícula de importação pode andar quanto tempo em Portugal?', r1 = ids(q1, null, C.extrasCaso(q1));
    ok(['cisv:30', 'cisv:31', 'cisv:22', 'cisv:20'].every((x) => r1.includes(x)), 'Matrícula estrangeira sem os artigos do CISV: ' + r1.join(' '));
    const q2 = 'Carro com matrículas vermelhas quase não visíveis, muito desgastadas. O condutor não tinha prova da inspeção nem documento do seguro', r2 = ids(q2, null, C.extrasCaso(q2));
    ok(['matriculas:5', 'matriculas:7', 'seguro:28', 'inspecoes:9'].every((x) => r2.includes(x)), 'Chapa gasta, seguro e inspeção: ' + r2.join(' '));
    ok(!C.extrasCaso('o marido bateu na mulher em casa').some((x) => /CISV|DL 54|DL 291|DL 144/.test(x)) && !C.extrasVeic('burla com um seguro de saúde').length, 'Artigos de veículos sem motivo');
  }
  // Condução sem habilitação legal (DL 2/98) e quem facultou o veículo; «pai» sem agressão e «20 anos» não trazem a violência doméstica nem a idade
  {
    const q = 'Jovem com 20 anos apanhado a conduzir um carro ligeiro sem estar habilitado, o carro é do pai que vem ao lado no passageiro, qual o crime e natureza';
    const ex = C.extrasCaso(q), r = ids(q, null, ex);
    ok(ex.includes('DL 2/98 3.º') && ex.includes('CP 27.º') && !ex.includes('CP 152.º') && !ex.includes('CP 19.º'), 'Sem habilitação: extras errados: ' + ex.join(' '));
    ok(r[0] === 'dl2:3' && r.includes('cp:27') && !r.includes('cp:152') && !r.some((x) => /^vd:/.test(x)) && !r.includes('cp:19'), 'Sem habilitação: artigos errados: ' + r.join(' '));
    ok(B.leis.dl2 && !JSON.stringify(B.leis.dl2.arts.map((a) => a.txt)).includes('TÍTULO I'), 'DL 2/98: o anexo antigo (Código da Estrada de 1998) não devia estar no texto');
    ok(C.semHab('o filho de 15 anos ia a conduzir a mota sem carta') && !C.semHab('conduzia com a carta válida'), 'Sem habilitação: deteção');
    ok(C.extrasCaso('o filho bateu na mãe').includes('CP 152.º'), 'Violência doméstica deixou de ser detetada');
  }
  ok(ids('o que diz o 255 do CPP?')[0] === 'cpp:255', 'Artigos: artigo citado («255 do CPP») não vem primeiro');
  ok(ids('um caso qualquer', null, ['CP 204.º'])[0] === 'cp:204', 'Artigos: artigo pedido pela resposta («CP 204.º») não entra');
  const env = C.paraEnvio(B, M, C.recolher(B, M, 'um indivíduo partiu o vidro de um carro e levou uma mala', null, []));
  ok(env.length >= 8 && env.reduce((t, a) => t + a.texto.length, 0) <= 80000 && env.every((a) => a.id && a.ref && a.texto), 'Artigos: envio sem artigos, demasiado grande ou incompleto');
  ok(env.some((a) => a.id === 'cp:203' && /^CP art\.º 203\.º$/.test(a.ref) && /coisa móvel/.test(a.texto)), 'Artigos: CP 203.º mal preparado para envio');
  // Natureza calculada pela app e enviada junto do artigo
  const nc = (id) => !B.leis[id].info.carreira;
  const nat = (k) => C.natApp(B, M, M.artigo(B, 'cp', k), nc);
  ok(nat('204').cls === 'publico' && nat('190').cls === 'semi' && /198/.test(nat('190').refs) && nat('203').cls === 'acusacao' && nat('143').cls === 'semi', 'Natureza (app): 204 público, 190 semipúblico (198), 203 com acusação particular, 143 semipúblico');
  const env2 = C.paraEnvio(B, M, [M.artigo(B, 'cp', '204'), M.artigo(B, 'cp', '2')], nc);
  ok(/crime público/.test(env2[0].nat || '') && !env2[1].nat, 'Natureza (app): não vai com o artigo para envio');
  // Artigos citados na resposta
  const ad = (t) => { const r = C.artigoDe(B, M, t, nc); return r ? r.a.lei + ':' + r.a.k + '/' + r.n : ''; };
  ok(ad('CP 204.º n.º 2 al. e)') === 'cp:204/2' && ad('CP art.º 203.º') === 'cp:203/' && ad('artigo 143.º do Código Penal') === 'cp:143/' && ad('CP 190.º n.º 3') === 'cp:190/3', 'Artigo citado na resposta mal lido');
  // Tentativa: pena especialmente atenuada (23.º, n.º 2, e 73.º)
  const tent = (k, n) => (C.tentativa(M, M.artigo(B, 'cp', k), n) || {}).texto || '';
  ok(/prisão de 1 mês a 5 anos e 4 meses/.test(tent('204', '2')), 'Tentativa do 204.º n.º 2: ' + tent('204', '2'));
  ok(/prisão de 1 ano, 7 meses e 6 dias a 10 anos e 8 meses/.test(tent('131', '')), 'Tentativa do homicídio (131.º): ' + tent('131', ''));
  ok(/não é punível/.test(tent('143', '')) && /prisão de 1 mês a 2 anos/.test(tent('203', '')), 'Tentativa: 143.º não punível; 203.º punível (n.º 2) até 2 anos: ' + tent('143', '') + ' | ' + tent('203', ''));
  ok(C.extrasCaso('levou uma coluna de 110 euros').includes('CP 202.º') && C.extrasCaso('o rapaz de 15 anos partiu o vidro').includes('CP 19.º') && C.extrasCaso('chamou-lhe nomes').length === 0, 'Casos: valor / idade não juntam os artigos 202.º / 19.º e 113.º');
  ok(/reiterado ou não/.test(IA.INSTRUCOES) && /dependência económica/.test(IA.INSTRUCOES) && /CP 145\.º/.test(IA.INSTRUCOES) && /não perguntes se houve queixa/.test(IA.INSTRUCOES), 'Servidor: regras dos elementos do crime / formas qualificadas / queixa');
  const p30 = IA.verificarPedido({ mensagens: Array.from({ length: 31 }, (_, i) => ({ papel: i % 2 ? 'ia' : 'u', texto: 'm' + i })), artigos: [{ id: 'cp:143', ref: 'CP 143.º', texto: 'Quem...', conferir: 'Formas agravadas: CP 145.º' }] });
  ok(p30.mensagens.length === 30 && /CONFERIR \(lista da app, tirada da lei\):\nFormas agravadas: CP 145\.º/.test(IA.montarPedido(p30).contents[29].parts[0].text) && /4-H/.test(IA.INSTRUCOES) && /4-I/.test(IA.INSTRUCOES), 'Servidor: conversa toda (30) / lista CONFERIR / regras 4-H e 4-I');
  ok(/IDADE/.test(IA.INSTRUCOES) && /VALOR/.test(IA.INSTRUCOES), 'Servidor: regras do valor e da idade');
  // Agressão entre familiares (caso do print do dono): ofensa simples, qualificada (145.º → 132.º) e violência doméstica
  const ag = 'o filho que vive junto com a mãe bateu nela\nNão, a mãe é saudável e tem 40 anos. A agressão foi só hoje';
  const agIds = ids(ag, nc, C.extrasCaso(ag));
  ok(['cp:143', 'cp:145', 'cp:132', 'cp:152'].every((x) => agIds.includes(x)), 'Agressão em família: faltam artigos (143, 145, 132, 152): ' + agIds.join(' '));
  ok(nat('145').cls === 'publico' && nat('152').cls === 'publico', 'Natureza (app): 145.º e 152.º deviam ser públicos');
  const cfa = C.conferir({ B, M, eCarr: (id) => !nc(id), naoCarr: nc }, [{ crime: 'Ofensa à integridade física simples', artigo: 'CP 143.º', natureza: 'semipúblico — depende de queixa (CP 143.º, n.º 3)' }], ag);
  ok(cfa[0].some((c) => /violência doméstica/.test(c.x) && /dependência económica/.test(c.x) && /145/.test(c.x)), 'Conferência: ofensa simples entre familiares sem o aviso da violência doméstica / ofensa qualificada');
  ok(C.refsNoTexto(B, M, 'Os artigos fornecidos nao contem o crime de ofensa simples (CP 143.o)', nc).map((a) => a.lei + ':' + a.k).join() === 'cp:143', 'Artigos citados num «não encontrei» mal lidos');
  // O que conferir, tirado da lei (todas as leis): alíneas, formas agravadas / qualificadas / privilegiadas, remissões, natureza
  const fo = (l, k) => C.formas(B, M, M.artigo(B, l, k), nc).map((a) => a.lei + ':' + a.k);
  ok(fo('cp', '143').includes('cp:145') && fo('cp', '143').includes('cp:146'), 'Formas: 143.º sem 145.º / 146.º: ' + fo('cp', '143'));
  ok(fo('cp', '203').includes('cp:204') && fo('cp', '131').includes('cp:132') && fo('cp', '131').includes('cp:133') && fo('cp', '153').includes('cp:155') && fo('cp', '181').includes('cp:184'), 'Formas: 203→204, 131→132/133, 153→155, 181→184');
  ok(fo('droga', '21').includes('droga:24') && fo('droga', '21').includes('droga:25'), 'Formas: tráfico (DL 15/93, 21.º) sem 24.º / 25.º: ' + fo('droga', '21'));
  const v152 = C.verificar(B, M, M.artigo(B, 'cp', '152'), nc).texto;
  ok(/dependência económica, que com ele coabite/.test(v152), 'Conferir: 152.º sem a al. d) inteira');
  ok(/207\.º, n\.º 2/.test(C.verificar(B, M, M.artigo(B, 'cp', '203'), nc).texto), 'Conferir: 203.º sem as condições do 207.º');
  ok(C.paraEnvio(B, M, [M.artigo(B, 'cp', '143')], nc)[0].conferir.includes('CP 145.º'), 'Conferir: não vai com o artigo para envio');
  const cff = C.conferir({ B, M, eCarr: (id) => !nc(id), naoCarr: nc }, [{ crime: 'Furto', artigo: 'CP 203.º', natureza: 'Semipúblico' }]);
  ok(cff[0].some((c) => c.t === 'formas' && c.arts.some((a) => a.k === '204')), 'Conferência: furto simples sem «Confirme também: CP 204.º»');
  ok(C.MAX_CONV === 30, 'Conversa: devia enviar até 30 mensagens');
  ok(C.RX_TENT.test('saltaram o muro mas fugiram sem levar nada') && C.RX_TENT.test('tentou furtar') && !C.RX_TENT.test('levou a coluna'), 'Tentativa: deteção no texto');
  ok(ids('tentou furtar uma coluna', nc, ['CP 22.º', 'CP 23.º', 'CP 73.º']).filter((x) => ['cp:22', 'cp:23', 'cp:73'].includes(x)).length === 3, 'Tentativa: artigos 22.º, 23.º e 73.º não entram');
  // Conferência da resposta (casos dos prints do dono, com dados inventados)
  global.lgChatCtx = () => ({ B, M, eCarr: (id) => !nc(id), naoCarr: nc });
  const cf = C.conferir(lgChatCtx(), [
    { crime: 'Furto qualificado (tentado)', artigo: 'CP 204.º n.º 2 al. e)', natureza: 'Semipúblico (depende de queixa)', pena: 'Prisão de 2 a 8 anos' },
    { crime: 'Violação de domicílio agravada', artigo: 'CP 190.º n.º 3', natureza: 'Depende de queixa ou participação (CP 198.º)' },
    { crime: 'Furto', artigo: 'CP 203.º', natureza: 'Semipúblico (depende de queixa)' }]);
  ok(cf[0].some((c) => c.t === 'nat' && /crime público/.test(c.x)) && cf[0].some((c) => c.t === 'tent' && /5 anos e 4 meses/.test(c.x)), 'Conferência: 204.º semipúblico sem aviso ou sem a pena da tentativa');
  ok(cf[1].some((c) => c.t === 'conc' && /absorvida/.test(c.x)) && !cf[1].some((c) => c.t === 'nat'), 'Conferência: 190.º com o 204.º sem a nota do concurso (ou com aviso a mais)');
  ok(cf[2].length === 0, 'Conferência: aviso a mais no 203.º semipúblico');
  ok(C.conferir(lgChatCtx(), [{ crime: 'Ofensa à integridade física simples', artigo: 'CP 143.º', natureza: 'Público' }])[0].some((c) => c.t === 'nat'), 'Conferência: 143.º «público» sem aviso');
  ok(C.conferir(lgChatCtx(), [{ crime: 'Furto qualificado', artigo: 'CP 204.º', natureza: 'Público' }])[0].length === 0, 'Conferência: aviso a mais no 204.º público');
}

// ---------------- 3) Servidor (ia.js) ----------------
{
  ok(IA.verificarPedido({}).erro === 'pedido' && IA.verificarPedido({ mensagens: [{ papel: 'ia', texto: 'x' }] }).erro === 'pedido', 'Servidor: aceita pedido sem pergunta');
  ok(IA.verificarPedido({ mensagens: [{ papel: 'u', texto: 'x'.repeat(IA.MAX_MSG + 1) }] }).erro === 'grande', 'Servidor: aceita pergunta demasiado grande');
  const p = IA.verificarPedido({ modo: 'x', mensagens: [{ papel: 'u', texto: 'Furto?' }], artigos: [{ id: 'cp:203<b>', ref: 'CP art.º 203.º', tit: 'Furto', texto: 'Quem...' }, { id: 'x', texto: 'y'.repeat(IA.MAX_CONTEXTO + 10) }], leis: ['CP = Código Penal'] });
  ok(!p.erro && p.modo === 'geral' && p.artigos.length === 2 && p.artigos[0].id === 'cp:203b' && p.artigos[1].texto.length === 8000, 'Servidor: verificação dos artigos');
  const corpo = IA.montarPedido(p);
  ok(/natureza/i.test(corpo.systemInstruction.parts[0].text) && /APENAS/.test(corpo.systemInstruction.parts[0].text) && /português de Portugal/.test(corpo.systemInstruction.parts[0].text), 'Servidor: instruções sem as regras principais');
  ok(corpo.contents.length === 1 && /\[cp:203b\] CP art\.º 203\.º — Furto/.test(corpo.contents[0].parts[0].text) && /PERGUNTA DO UTILIZADOR:\nFurto\?/.test(corpo.contents[0].parts[0].text), 'Servidor: pedido mal montado');
  ok(!corpo.generationConfig.thinkingConfig && IA.montarPedido(p, { pensarPouco: true }).generationConfig.thinkingConfig.thinkingBudget > 0, 'Servidor: opção de pouco «pensamento»');
  ok(corpo.generationConfig.responseMimeType === 'application/json' && corpo.generationConfig.responseSchema.required.includes('precisa'), 'Servidor: resposta não pedida em JSON');
  const r = IA.lerResposta({ candidates: [{ content: { parts: [{ text: JSON.stringify({ tipo: 'resposta', texto: 'Furto simples.', enquadramento: [{ crime: 'Furto', artigo: 'CP 203.º', natureza: 'Semipúblico' }], artigos: ['cp:203'] }) }] } }] });
  ok(r && r.tipo === 'resposta' && r.enquadramento[0].natureza === 'Semipúblico' && Array.isArray(r.precisa) && Array.isArray(r.perguntas), 'Servidor: leitura da resposta');
  const pn = IA.verificarPedido({ mensagens: [{ papel: 'u', texto: 'x' }], artigos: [{ id: 'cp:204', ref: 'CP 204.º', texto: 'Quem...', nat: 'crime público' }] });
  ok(/NATUREZA \(calculada pela app\): crime público/.test(IA.montarPedido(pn).contents[0].parts[0].text) && /CP 204\.º, que é crime público/.test(IA.INSTRUCOES) && /23\.º, n\.º 2, e 73\.º/.test(IA.INSTRUCOES) && /absorvida/.test(IA.INSTRUCOES), 'Servidor: natureza da app / regras novas não vão no pedido');
  const rl = IA.lerResposta({ candidates: [{ content: { parts: [{ text: JSON.stringify({ tipo: 'resposta', texto: 'x', enquadramento: [{ crime: 'Furto', artigo: 'CP 204.º', natureza: 'Público', pena: 'Prisão de 2 a 8 anos e multa se aplicável. Corrigindo: pena de prisão de 2 a 8 anos. Atualizando notas.' }] }) }] } }] });
  ok(rl.enquadramento[0].pena === 'Prisão de 2 a 8 anos e multa se aplicável.', 'Servidor: rascunho no campo da pena não foi cortado: ' + rl.enquadramento[0].pena);
  const rc = IA.lerResposta({ candidates: [{ content: { parts: [{ text: JSON.stringify({ tipo: 'resposta', texto: 'x', caminho: [{ artigo: 'CP 143.º', passo: 'Bateu → ofensa' }, { artigo: 'CP 145.º' }] }) }] } }] });
  ok(rc.caminho.length === 1 && rc.caminho[0].artigo === 'CP 143.º' && IA.ESQUEMA.required.includes('caminho') && /"caminho"/.test(IA.INSTRUCOES), 'Servidor: caminho até à resposta');
  ok(IA.verificarFormal({ texto: 'x'.repeat(IA.MAX_FORMAL + 1) }).erro === 'grande' && IA.verificarFormal({}).erro === 'pedido' && /português de Portugal/.test(IA.INSTRUCOES_FORMAL) && /repetir palavras/.test(IA.INSTRUCOES_FORMAL) && /Não inventes factos/.test(IA.INSTRUCOES_FORMAL), 'Servidor: Tornar formal (verificação / regras)');
  const lf = IA.lerFormal({ candidates: [{ content: { parts: [{ text: JSON.stringify({ texto: ' Texto formal. ', alteracoes: ['a', 'b'] }) }] } }] });
  ok(lf && lf.texto === 'Texto formal.' && lf.alteracoes.length === 2 && IA.lerFormal({}) === null, 'Servidor: leitura do texto formal');
  ok(IA.lerResposta({}) === null && IA.lerResposta({ candidates: [{ content: { parts: [{ text: 'texto solto' }] } }] }).texto === 'texto solto', 'Servidor: resposta vazia ou sem JSON');
}

// ---------------- 4) Ecrã (servidor simulado) ----------------
(async () => {
  const { chromium, devices } = require('playwright');
  const sessao = require('./sessao.js');
  const SAIDA = sessao.SAIDA;
  const b = await chromium.launch();
  for (const novo of [true, false]) {
    const tag = novo ? 'NOVO' : 'CLASSICO';
    const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', (e) => falhas.push(tag + ' pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') falhas.push(tag + ' console: ' + m.text().slice(0, 150)); });
    await sessao(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_legislacao', '1'); localStorage.setItem('sip_ia_chave', '1'); localStorage.setItem('sip_chat', '1'); localStorage.setItem('sip_formal', '1'); localStorage.setItem('sip_chat_marcas', '1'); localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach((m) => m.classList.remove('open')); fecharAvisoCentral(); });
    await p.evaluate(() => abrirAba('legislacao'));
    await p.waitForFunction(() => lgEstado().estado === 'ok', null, { timeout: 15000 }).catch(() => falhas.push(tag + ': as leis não abriram'));
    ok(await p.locator('#lgRaiz .lg-chat').count() === 1, tag + ': falta o botão «💬 Perguntar à Legislação»');
    await p.locator('#lgRaiz .lg-chat').click();
    await p.waitForFunction(() => !!window.LegChat && !!document.getElementById('lgChatQ'), null, { timeout: 10000 }).catch(() => falhas.push(tag + ': o chat não abriu'));
    ok(/confirme sempre no texto da lei/.test(await p.locator('#lgRaiz').textContent()), tag + ': chat sem o aviso');
    // Servidor simulado: 1.º pedido pede o CPP 255.º; 2.º responde
    await p.evaluate(() => {
      window.__pedidos = [];
      LegChat.pedir = async (corpo) => {
        window.__pedidos.push(JSON.parse(JSON.stringify(corpo)));
        if (window.__pedidos.length === 1) return { tipo: 'resposta', texto: '', perguntas: [], enquadramento: [], procedimento: [], artigos: [], precisa: ['CPP 255.º'] };
        return { tipo: 'resposta', texto: 'O [NOME 1] cometeu, em princípio, furto e dano.', perguntas: [], procedimento: ['Identificar o [NOME 1].', 'Informar a [NOME 2] do direito de queixa.'],
          enquadramento: [{ crime: 'Furto', artigo: 'CP 203.º', natureza: 'Semipúblico — depende de queixa (art.º 203.º, n.º 3)', pena: 'Prisão até 3 anos ou multa', notas: '' }], artigos: ['cp:203', 'cp:207', 'cp:999'], precisa: [], caminho: [{ artigo: 'CP 203.º', passo: 'Levou a mala que não era dele → furto.' }, { artigo: 'CP 999.º', passo: 'Passo inventado.' }] };
      };
    });
    // Pré-visualização das marcas enquanto escreve
    await p.fill('#lgChatQ', 'O João Manuel Silva partiu o vidro do carro AA-12-BB da Maria Costa e levou uma mala.');
    await p.waitForTimeout(500);
    const prev = await p.locator('#lgChatPrev').textContent();
    ok(/\[NOME 1\]/.test(prev) && /\[MATRÍCULA 1\]/.test(prev) && !/João/.test(prev), tag + ': pré-visualização das marcas: ' + prev);
    await p.locator('#lgRaiz button', { hasText: '📨 Enviar' }).click();
    await p.waitForFunction(() => !LegChat.estado().aEnviar && LegChat.estado().msgs.length === 2, null, { timeout: 10000 }).catch(() => falhas.push(tag + ': sem resposta no ecrã'));
    const ped = await p.evaluate(() => window.__pedidos);
    ok(ped.length === 2, tag + ': devia fazer 2 pedidos (o 2.º com o artigo em falta): ' + ped.length);
    ok(ped.every((c) => !JSON.stringify(c).match(/João|Maria Costa|AA-12-BB/)), tag + ': dados pessoais enviados ao servidor');
    ok(ped[0] && /\[NOME 1\]/.test(ped[0].mensagens[0].texto) && ped[0].artigos.some((a) => a.id === 'cp:203'), tag + ': 1.º pedido sem marcas ou sem o CP 203.º');
    ok(ped[1] && ped[1].artigos[0].id === 'cpp:255', tag + ': 2.º pedido sem o artigo pedido (CPP 255.º) em primeiro');
    const txt = await p.locator('#lgRaiz').textContent();
    ok(/O João Manuel Silva cometeu/.test(txt) && /Informar a Maria Costa/.test(txt), tag + ': os dados reais não foram repostos na resposta');
    ok(/Natureza: Semipúblico/.test(txt) && /Prisão até 3 anos/.test(txt), tag + ': falta a natureza ou a pena');
    ok(/Enviado assim:/.test(txt), tag + ': falta «Enviado assim»');
    ok(/Como chegou à resposta \(2 passos\)/.test(txt) && /Levou a mala que não era dele/.test(txt) && /não foi encontrado nas leis da app/.test(txt), tag + ': falta o caminho até à resposta ou o aviso do artigo que não existe');
    ok(await p.locator('#lgRaiz .lgc-ia .lg-chips').first().locator('.lg-chip').count() === 2, tag + ': artigos em que se baseou (2 existem; o cp:999 não existe)');
    await p.screenshot({ path: path.join(SAIDA, `legislacao_chat_${tag.toLowerCase()}.png`), fullPage: true });
    // Abrir o artigo e voltar ao chat (a conversa continua)
    await p.locator('#lgRaiz .lgc-ia .lg-chip').first().click(); await p.waitForTimeout(500);
    let e = await p.evaluate(() => lgEstado().ecra);
    ok(e.tipo === 'lei' && e.lei === 'cp', tag + ': o artigo não abriu no leitor');
    await p.evaluate(() => lgVoltar()); await p.waitForTimeout(400);
    e = await p.evaluate(() => lgEstado().ecra);
    ok(e.tipo === 'chat' && /O João Manuel Silva cometeu/.test(await p.locator('#lgRaiz').textContent()), tag + ': voltar do artigo não regressou à conversa');
    // Erro do servidor: mensagem e a pergunta volta para a caixa
    await p.evaluate(() => { LegChat.pedir = async () => { throw new Error('limitepessoal'); }; });
    await p.fill('#lgChatQ', 'E se a mala valia 50 euros?');
    await p.locator('#lgRaiz button', { hasText: '📨 Enviar' }).click(); await p.waitForTimeout(500);
    ok(/limite de perguntas de hoje/.test(await p.locator('#lgRaiz').textContent()) && (await p.inputValue('#lgChatQ')) === 'E se a mala valia 50 euros?', tag + ': erro do limite / pergunta perdida');
    ok(await p.evaluate(() => LegChat.estado().msgs.length) === 2, tag + ': a pergunta falhada ficou na conversa');
    ok(!(await p.locator('#lgRaiz button', { hasText: '🔁 Tentar de novo' }).count()), tag + ': limite pessoal não devia mostrar «Tentar de novo»');
    // Serviço sobrecarregado (v428): mensagem em português, sem código em inglês, e «🔁 Tentar de novo» envia a mesma pergunta
    await p.evaluate(() => { window.__rep = []; LegChat.pedir = async () => { throw Object.assign(new Error('sobrecarregado'), { detalhe: '503 UNAVAILABLE high demand' }); }; });
    await p.locator('#lgRaiz button', { hasText: '📨 Enviar' }).click(); await p.waitForTimeout(500);
    { const t = await p.locator('#lgRaiz').textContent();
      ok(/sobrecarregado neste momento \(não é um problema da app\)/.test(t) && !/UNAVAILABLE|código:/.test(t), tag + ': mensagem do serviço sobrecarregado'); }
    await p.evaluate(() => { LegChat.pedir = async (c) => { window.__rep.push(c.mensagens[c.mensagens.length - 1].texto); throw new Error('limitepessoal'); }; });
    await p.locator('#lgRaiz button', { hasText: '🔁 Tentar de novo' }).click(); await p.waitForTimeout(500);
    ok((await p.evaluate(() => window.__rep.join('|'))) === 'E se a mala valia 50 euros?' && /limite de perguntas de hoje/.test(await p.locator('#lgRaiz').textContent())
      && (await p.evaluate(() => LegChat.estado().msgs.length)) === 2, tag + ': «Tentar de novo» não enviou a mesma pergunta');
    // 💾 Guardar a conversa (só no telemóvel, encriptada)
    await p.locator('#lgRaiz button', { hasText: '💾 Guardar conversa' }).click();
    await p.waitForFunction(() => !!LegChat.estado().id, null, { timeout: 5000 }).catch(() => falhas.push(tag + ': a conversa não ficou guardada'));
    const gd = await p.evaluate(async () => { const v = await idbLer('conversasChat'); const l = await carregarConversasChat(); return { env: eEnvelope(v), claro: JSON.stringify(v || '').includes('João'), n: l.length, tit: l[0] && l[0].titulo, msgs: l[0] && l[0].msgs.length }; });
    ok(gd.env && !gd.claro, tag + ': a conversa guardada não está encriptada');
    ok(gd.n === 1 && gd.msgs === 2 && /^O João Manuel Silva partiu/.test(gd.tit || ''), tag + ': conversa guardada errada: ' + JSON.stringify(gd));
    ok(/Guardada: «O João/.test(await p.locator('#lgRaiz').textContent()) && await p.locator('#lgRaiz button', { hasText: '💾 Guardar conversa' }).count() === 0, tag + ': depois de guardar devia mostrar «Guardada»');
    // Partilhar como texto (com os dados reais) e como PDF
    await p.evaluate(() => { window.__part = null; window.partilharTextoSimples = async (t, x) => { window.__part = x; }; window.__pdf = null; window.entregarFicheiroGerado = async (b, n) => { window.__pdf = { tam: b.size, n }; }; });
    await p.locator('#lgRaiz button', { hasText: '📤 Partilhar' }).click(); await p.waitForTimeout(200);
    await p.locator('#lgRaiz .lgc-menu button', { hasText: 'Texto' }).click(); await p.waitForTimeout(300);
    const pt = await p.evaluate(() => window.__part) || '';
    ok(/O João Manuel Silva cometeu/.test(pt) && /Natureza: Semipúblico/.test(pt) && /CP 203\.º/.test(pt) && /confirmar sempre no texto da lei/.test(pt), tag + ': texto partilhado errado: ' + pt.slice(0, 200));
    await p.locator('#lgRaiz button', { hasText: '📤 Partilhar' }).click(); await p.waitForTimeout(200);
    await p.locator('#lgRaiz .lgc-menu button', { hasText: 'PDF' }).click();
    await p.waitForFunction(() => !!window.__pdf, null, { timeout: 8000 }).catch(() => {});
    const pdf = await p.evaluate(() => window.__pdf);
    ok(pdf && pdf.tam > 1500 && /^conversa_legislacao_\d{4}-\d\d-\d\d\.pdf$/.test(pdf.n), tag + ': PDF da conversa: ' + JSON.stringify(pdf));
    // Uma resposta nova numa conversa guardada também fica guardada
    await p.evaluate(() => { LegChat.pedir = async () => ({ tipo: 'resposta', texto: 'Continua a ser furto.', perguntas: [], enquadramento: [], procedimento: [], artigos: [], precisa: [], reserva: true }); });
    await p.fill('#lgChatQ', 'E se a mala valia 50 euros?');
    await p.locator('#lgRaiz button', { hasText: '📨 Enviar' }).click();
    await p.waitForFunction(async () => { const l = await carregarConversasChat(); return l[0] && l[0].msgs.length === 4; }, null, { timeout: 5000 }).catch(() => falhas.push(tag + ': a resposta nova não ficou guardada'));
    ok(/modo de reserva/.test(await p.locator('#lgRaiz .lgc-ia').last().textContent()), tag + ': falta a nota do modo de reserva');
    // Cópia de segurança: leva as conversas guardadas
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), p.evaluate(() => exportarBackup())]);
    if (!dl) falhas.push(tag + ': o backup não foi descarregado');
    else {
      const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      const nb = await p.evaluate(async (o) => { const d = await abrirBackupProtegido(o, 'Abc12345'); return (d.conversasChat || []).length; }, bk);
      ok(nb === 1, tag + ': a cópia de segurança não tem a conversa guardada: ' + nb);
    }
    // Nova conversa
    await p.locator('#lgRaiz button', { hasText: 'Nova conversa' }).click(); await p.waitForTimeout(300);
    ok(await p.evaluate(() => LegChat.estado().msgs.length === 0 && !LegChat.estado().id), tag + ': «Nova conversa» não limpou');
    // «Não encontrei» a citar um artigo que não foi enviado: a app junta-o e pergunta outra vez
    const ne = await p.evaluate(async () => {
      window.__pedidos = [];
      LegChat.pedir = async (c) => { window.__pedidos.push(JSON.parse(JSON.stringify(c)));
        return window.__pedidos.length === 1 ? { tipo: 'nao_encontrei', texto: 'Os artigos fornecidos não contêm o crime de ofensa à integridade física (CP 143.o).', perguntas: [], enquadramento: [], procedimento: [], artigos: [], precisa: [] }
          : { tipo: 'resposta', texto: 'Dano.', perguntas: [], enquadramento: [], procedimento: [], artigos: ['cp:143'], precisa: [] }; };
      await LegChat.enviar('Ele riscou a porta da vizinha com uma chave');
      const r = { n: window.__pedidos.length, primeiro: window.__pedidos[1] && window.__pedidos[1].artigos[0].id };
      LegChat.limpar(); lgRenderizar(); return r;
    });
    ok(ne.n === 2 && ne.primeiro === 'cp:143', tag + ': «não encontrei» com artigo citado devia pedir o artigo: ' + JSON.stringify(ne));
    // 🔒 desligado (o padrão): o texto vai tal como está; o cadeado aparece desligado
    const sm = await p.evaluate(async () => {
      LegChat.alternarMarcas(false);
      const cad = document.querySelector('#lgRaiz .lgc-cad input');
      window.__pc = null; LegChat.pedir = async (c) => { window.__pc = c; return { tipo: 'resposta', texto: 'Ok.', perguntas: [], enquadramento: [], procedimento: [], artigos: [], precisa: [] }; };
      await LegChat.enviar('O Rui Tavares bateu no vizinho');
      const r = { cad: cad && !cad.checked, txt: window.__pc && window.__pc.mensagens[window.__pc.mensagens.length - 1].texto };
      LegChat.limpar(); LegChat.alternarMarcas(true); lgRenderizar(); return r;
    });
    ok(sm.cad && sm.txt === 'O Rui Tavares bateu no vizinho', tag + ': com o 🔒 desligado o texto devia ir tal como está: ' + JSON.stringify(sm));
    const padrao = await p.evaluate(() => { localStorage.removeItem('sip_chat_marcas'); const r = LegChat.marcasLigadas(); localStorage.setItem('sip_chat_marcas', '1'); return r; });
    ok(padrao === false, tag + ': o 🔒 devia vir desligado por defeito');
    // 📁 Conversas guardadas: mudar o nome, abrir e continuar, apagar
    await p.locator('#lgRaiz button', { hasText: '📁 Conversas guardadas (1)' }).click(); await p.waitForTimeout(400);
    ok(await p.locator('#lgRaiz .lgc-g').count() === 1, tag + ': a lista das conversas guardadas não mostra a conversa');
    await p.locator('#lgRaiz .lgc-g button', { hasText: '✏️ Nome' }).click(); await p.waitForTimeout(200);
    await p.fill('#lgcNome', 'Furto no carro'); await p.locator('#lgRaiz button', { hasText: 'Guardar nome' }).click(); await p.waitForTimeout(400);
    ok(/Furto no carro/.test(await p.locator('#lgRaiz .lgc-g').textContent()), tag + ': o nome não mudou');
    await p.screenshot({ path: path.join(SAIDA, `legislacao_chat_guardadas_${tag.toLowerCase()}.png`) });
    await p.locator('#lgRaiz .lgc-g button', { hasText: 'Abrir e continuar' }).click(); await p.waitForTimeout(400);
    const ab = await p.evaluate(() => ({ n: LegChat.estado().msgs.length, id: !!LegChat.estado().id, t: document.getElementById('lgRaiz').textContent }));
    ok(ab.n === 4 && ab.id && /O João Manuel Silva cometeu/.test(ab.t) && /Guardada: «Furto no carro»/.test(ab.t), tag + ': abrir a conversa guardada falhou');
    await p.locator('#lgRaiz button', { hasText: '📁 Conversas guardadas' }).click(); await p.waitForTimeout(300);
    await p.locator('#lgRaiz .lgc-g button', { hasText: '🗑️ Apagar' }).click(); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.modal-bg.open button')].find((x) => /^Apagar$/.test(x.textContent.trim())); if (b) b.click(); });
    await p.waitForTimeout(500);
    ok(await p.evaluate(async () => (await carregarConversasChat()).length === 0), tag + ': a conversa não foi apagada');
    // Regras de apagar: modo só preencher (prazo) e registos antigos (dias)
    const ap = await p.evaluate(async () => {
      const ag = Date.now();
      await gravarConversasChat([{ id: 'a', titulo: 'A', msgs: [], criadoEm: ag, spAte: ag - 1000 }, { id: 'b', titulo: 'B', msgs: [], criadoEm: ag - 40 * 86400000 }, { id: 'c', titulo: 'C', msgs: [], criadoEm: ag - 5 * 86400000 }]);
      localStorage.setItem('sip_apagar_regra', JSON.stringify({ modo: 'obrigatorio', max: 30 }));
      const n = await limparConversasChat();
      localStorage.removeItem('sip_apagar_regra');
      const l = await carregarConversasChat(); await gravarConversasChat([]);
      return { n, ficam: l.map((c) => c.id).join(',') };
    });
    ok(ap.n === 2 && ap.ficam === 'c', tag + ': regras de apagar nas conversas: ' + JSON.stringify(ap));
    await p.locator('#lgRaiz button', { hasText: 'Voltar ao chat' }).click(); await p.waitForTimeout(300);
    // ✍️ Tornar formal (📝 Notas): nomes trocados por marcas antes de enviar, repostos no fim; as fotografias ficam
    const fm = await p.evaluate(async () => {
      novaNota();
      const ed = document.getElementById('notaEditor');
      ed.innerHTML = '<p>fui ao local e o Rui Tavares disse que o vizinho la bateu-lhe, depois fui falar com o vizinho e depois fui embora</p><figure class="nota-fig" contenteditable="false"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></figure>';
      const botao = getComputedStyle(document.getElementById('nbFormal')).display !== 'none';
      window.__pf = null;
      LegChat.pedir = async (c) => { window.__pf = JSON.parse(JSON.stringify(c)); return { texto: 'Desloquei-me ao local, onde o [NOME 1] referiu ter sido agredido pelo vizinho. De seguida, contactei o vizinho e, posteriormente, abandonei o local.', alteracoes: ['evitada a repetição de «depois»'] }; };
      abrirFormalNota();
      await new Promise((r) => { const t0 = Date.now(); (function v() { if (document.getElementById('fmNovo').value || Date.now() - t0 > 5000) r(); else setTimeout(v, 100); })(); });
      const novo = document.getElementById('fmNovo').value, alt = document.getElementById('fmAlt').textContent, aberto = document.getElementById('modalFormalNota').classList.contains('open');
      usarFormalNota();
      const r = { botao, aberto, modo: window.__pf && window.__pf.modo, env: window.__pf && window.__pf.texto, novo, alt, html: ed.innerHTML };
      fecharEditorNota(true); return r;
    });
    ok(fm.botao && fm.aberto, tag + ': Tornar formal: botão ✍️ ou janela não aparecem');
    ok(fm.modo === 'formal' && /\[NOME 1\]/.test(fm.env || '') && !/Rui Tavares/.test(fm.env || ''), tag + ': Tornar formal: o nome devia ir trocado por marca: ' + fm.env);
    ok(/onde o Rui Tavares referiu/.test(fm.novo) && /repetição/.test(fm.alt) && /trocados por marcas/.test(fm.alt), tag + ': Tornar formal: dados não repostos ou sem «o que mudou»');
    ok(/<p>Desloquei-me ao local, onde o Rui Tavares/.test(fm.html) && /<figure class="nota-fig"/.test(fm.html) && !/fui ao local/.test(fm.html), tag + ': Tornar formal: o texto não foi trocado ou a fotografia perdeu-se: ' + fm.html.slice(0, 200));
    await p.evaluate(async () => { novaNota(); document.getElementById('notaEditor').innerHTML = '<p>fui ao local e o Rui Tavares disse que o vizinho lhe bateu e depois fui embora</p>';
      LegChat.pedir = async () => ({ texto: 'Desloquei-me ao local, onde o [NOME 1] referiu ter sido agredido pelo vizinho. Posteriormente, abandonei o local.', alteracoes: ['evitada a repetição de «depois»', 'corrigida a pontuação'] });
      abrirFormalNota(); await new Promise((r) => setTimeout(r, 600)); });
    await p.screenshot({ path: path.join(SAIDA, `legislacao_formal_${tag.toLowerCase()}.png`) });
    await p.evaluate(() => { el('modalFormalNota').classList.remove('open'); fecharEditorNota(true); });
    // 📋 Copiar / ✂️ Cortar / 📥 Colar entre os dois textos
    const cl = await p.evaluate(async () => {
      el('fmMeu').value = 'abc def'; el('fmNovo').value = 'XYZ';
      const a = el('fmMeu'); a.setSelectionRange(4, 7); await fmClip('cortar', 'fmMeu');
      const b = el('fmNovo'); b.setSelectionRange(3, 3); await fmClip('colar', 'fmNovo');
      return { meu: el('fmMeu').value, novo: el('fmNovo').value };
    });
    ok(cl.meu === 'abc ' && cl.novo === 'XYZdef', tag + ': cortar / colar entre os textos: ' + JSON.stringify(cl));
    // Carreira e disciplina: só os documentos da instituição
    await p.evaluate(() => { cfg.dadosProf = Object.assign({}, cfg.dadosProf, { instituicao: 'Polícia' }); lgVoltar(); lgCarreira(); });
    await p.waitForFunction(() => lgEstado().estado === 'ok' && lgEstado().ecra.tipo === 'carreira', null, { timeout: 15000 }).catch(() => falhas.push(tag + ': a Carreira não abriu'));
    await p.waitForTimeout(300);
    await p.locator('#lgRaiz .lg-chat').click(); await p.waitForTimeout(400);
    await p.evaluate(() => { window.__pc = null; LegChat.pedir = async (c) => { window.__pc = c; return { tipo: 'resposta', texto: 'Ok.', perguntas: [], enquadramento: [], procedimento: [], artigos: [], precisa: [] }; }; });
    await p.fill('#lgChatQ', 'Quantos dias de férias tenho?');
    await p.locator('#lgRaiz button', { hasText: '📨 Enviar' }).click();
    await p.waitForFunction(() => !!window.__pc, null, { timeout: 10000 }).catch(() => falhas.push(tag + ': Carreira: sem pedido'));
    const pc = await p.evaluate(() => window.__pc);
    const carr = await p.evaluate(() => lgEstado().B.ordem.filter((id) => lgEstado().B.leis[id].info.carreira));
    ok(pc && pc.modo === 'carreira' && pc.artigos.length > 0 && pc.artigos.every((a) => carr.includes(a.id.split(':')[0])), tag + ': Carreira: pedido com artigos de fora dos documentos da instituição');
    ok(/Carreira e disciplina \(PSP\)/.test(await p.locator('#lgRaiz .card-title').first().textContent()), tag + ': Carreira: título do chat');
    await p.close();
  }
  // Conta sem acesso ao chat: não vê o botão, nem a linha nas Definições; o pedido é recusado
  {
    const p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
    await sessao(p);
    await p.addInitScript(() => { localStorage.setItem('sip_legislacao', '1'); localStorage.setItem('sip_ia_chave', '1'); localStorage.setItem('sip_chat', '0'); localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); });
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1000);
    await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach((m) => m.classList.remove('open')); fecharAvisoCentral(); abrirAba('legislacao'); });
    await p.waitForFunction(() => lgEstado().estado === 'ok', null, { timeout: 15000 }).catch(() => falhas.push('Sem acesso: as leis não abriram'));
    ok(await p.locator('#lgRaiz .lg-chat').count() === 0, 'Sem acesso: vê o botão do chat');
    const semFormal = await p.evaluate(() => { novaNota(); const v = getComputedStyle(document.getElementById('nbFormal')).display === 'none'; fecharEditorNota(true); return v; });
    ok(semFormal, 'Sem acesso: o botão ✍️ Tornar formal não devia aparecer nas Notas');
    // Acesso próprio: com o chat ligado mas sem «formal», o botão ✍️ não aparece e o pedido formal é recusado; só com «formal» aparece
    const sep = await p.evaluate(async () => {
      localStorage.setItem('sip_chat', '1'); localStorage.setItem('sip_formal', '0');
      novaNota(); const a = getComputedStyle(document.getElementById('nbFormal')).display === 'none'; fecharEditorNota(true);
      localStorage.setItem('sip_chat', '0'); localStorage.setItem('sip_formal', '1');
      novaNota(); const b = getComputedStyle(document.getElementById('nbFormal')).display !== 'none'; fecharEditorNota(true);
      localStorage.setItem('sip_formal', '0'); return [a, b];
    });
    ok(sep[0] && sep[1], 'Acesso ao ✍️ Tornar formal devia ser separado do chat: ' + JSON.stringify(sep));
    const linha = await p.evaluate(() => { atualizarExt(); return /Perguntar à Legislação/.test((document.getElementById('linhasExt') || {}).textContent || ''); });
    ok(!linha, 'Sem acesso: vê a linha do chat nas Definições');
    const e = await p.evaluate(async () => { await new Promise((r) => { const s = document.createElement('script'); s.src = 'leg_chat.js'; s.onload = r; document.head.appendChild(s); }); try { await LegChat.pedir({}); return 'sem erro'; } catch (e) { return e.message; } });
    ok(e === 'semacesso', 'Sem acesso: o pedido devia ser recusado: ' + e);
    const ef = await p.evaluate(async () => { localStorage.setItem('sip_chat', '1'); localStorage.setItem('sip_formal', '0'); try { await LegChat.pedir({ modo: 'formal', texto: 'x' }); return 'sem erro'; } catch (e) { return e.message; } finally { localStorage.setItem('sip_chat', '0'); } });
    ok(ef === 'semacesso', 'Sem acesso ao formal: o pedido devia ser recusado: ' + ef);
    // Com acesso, a linha aparece também no aspeto Clássico
    const linhaCla = await p.evaluate(() => { localStorage.setItem('sip_chat', '1'); atualizarExt(); const l = [...document.querySelectorAll('#linhasExt label')].find((x) => /Perguntar à Legislação/.test(x.textContent)); return !!l && getComputedStyle(l).display !== 'none'; });
    ok(linhaCla, 'Com acesso: a linha do chat não aparece nas Definições do Clássico');
    await p.close();
  }
  // Sem a chave: o pedido real avisa que falta a configuração
  {
    const p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
    await sessao(p);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(800);
    const e = await p.evaluate(async () => { await new Promise((r) => { const s = document.createElement('script'); s.src = 'leg_chat.js'; s.onload = r; document.head.appendChild(s); }); localStorage.removeItem('sip_ia_chave'); try { await LegChat.pedir({}); return 'sem erro'; } catch (e) { return e.message; } });
    ok(e === 'semchave', 'Pedido sem a chave configurada: ' + e);
    await p.close();
  }
  await b.close();
  if (falhas.length) { console.log('FALHAS:\n - ' + falhas.join('\n - ')); console.log('LEGISLACAO_CHAT: ' + falhas.length + ' erro(s)'); process.exit(1); }
  console.log('LEGISLACAO_CHAT: sem erros');
})();
