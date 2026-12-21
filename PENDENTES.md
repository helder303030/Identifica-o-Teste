# Caderno de ideias e notas da SIP

Ideias, pedidos e notas combinados com o dono da app, para não se perderem entre conversas.
**Cada sessão nova lê este ficheiro ao começar.** Quando se discute uma ideia que fica para depois, acrescenta-se aqui;
quando fica feita, passa para "Feito" (com a versão).

## Como começar uma conversa nova
1. Abrir o Claude Code (claude.ai/code ou a app) e carregar em **nova sessão**.
2. Escolher o repositório **helder303030/Identifica-o-Teste**.
3. Se pedir um ambiente, escolher o mesmo de sempre.
4. Primeira mensagem, por exemplo:
   > "Lê o CLAUDE.md, o PENDENTES.md e o CONTEXTO.md. Trabalha no ramo `claude/index-code-changes-k8cjg3`. Hoje quero: …"

   (Dizer o ramo é importante: uma sessão nova costuma criar outro ramo e aí as mudanças não aparecem na app de testes.)
- Para guardar uma ideia para depois: dizer **"guarda no PENDENTES"**.
- Para mudar uma regra de trabalho: dizer **"acrescenta ao CLAUDE.md"**.

## Por esclarecer pelo dono (PDF de 12-12-2026)
Enviado ao dono o PDF «SIP — O que falta fazer e esclarecer». Quando responder, acertar e passar para «Feito».
1. **Decisões rápidas:** (a) ofícios, circulares e acórdãos ficam ou saem das notas; (b) corrigir já o texto «Atenção» da Ajuda (fala em «Orientação» e «auto de detenção») ou na revisão geral; (c) revisão da Ajuda do trânsito toda de uma vez; (d) menor sem cinto: −2 pontos (lei) e não 3 (codificação); (e) uso incorreto de cinto/capacete pelo menor = leve; (f) condutor ausente: também não se apreende na inspeção (reinspeção/extraordinária).
2. **Só o dono pode trazer:** codificações completas (teste «qual é a infração para…» adiado); tabela dos códigos das entidades autuantes (Madeira); prints em falta — 1.90.082.01.15/16, moto imobilizada em autoestrada (mg, 146.º c), art.º 58.º n.º 5, táxi 1.90.055.05.01; respostas às 46 dúvidas do PDF «dúvidas por esclarecer (atualizado)»; avisos de apresentação com vários documentos.
3. **«A confirmar» na calculadora** (lista no PDF, por temas): carta cassada/revogada/aprendizagem/estrangeira (STJ 13/2025 com 60+ anos, outros países, UE), guias (15 dias, guia de condução 30 dias), listas OCDE/CPLP; estupefacientes crime ou não; omissão de auxílio + 89.º; triângulo em AE; STOP (€120–600 ou €500–2500); M12, M17; gravidades de sinais de mudança de direção; autocaravanas; carregamento de elétricos; cintos instalados (titular?); fotocópia da ficha de inspeção; inspeção extraordinária de motos; quem responde na carga; pontos do seguro; bicicletas e trotinetas (6 pontos); radares (arredondamento, tripé); veículo histórico; avisos das mercadorias e da competição.
4. **Textos à espera do «sim»:** 23 «Dúvidas rápidas» (`ok: false`); ~200 perguntas e respostas «em revisão»; triagem e informações ao infrator (`TRANSITO_REGRAS.md` secções 11 e 12); Termos pontos 11 e 12 e Guia.
5. **Trabalho por fazer (quando o dono pedir):** «Descrição para o auto» nas infrações antigas (2.ª fase); apreensão do DUA nos motociclos (art.os 62.º e 161.º) no motor das apreensões; resto do RST; certificados profissionais (CAM, táxi, TVDE); códigos que faltam; atalho no Início.

## Codificação das infrações (v419) — por esclarecer pelo dono
- Feito na v419 (pedido do dono, 21-12-2026): tabela da codificação (`transito_codigos.js`, 1716 infrações do Código da Estrada, gerada por `codificacao/gerar.js`), códigos da velocidade, rotunda leve, «🔢 Procurar código da infração» com a frase da tabela. O documento enviado pelo dono **não está no projeto** (tem o nome do autor); guardar o PDF para a próxima troca.
- **Por esclarecer pelo dono:**
  1. ✅ **Resolvido na v420 (pedido do dono: «corrige de acordo com as leis mais atualizadas»):** velocidade com limite próprio, outros veículos, dentro das localidades e coexistência → grave / muito grave pela lei (art.º 145.º n.º 1 c), «sem prejuízo», e art.º 146.º i)); usam-se os códigos do quadro da codificação (2.86.027.03.16/20, 3.86.027.03.17/21, 2.86.027.04.40, 3.86.027.04.41/45), que ficam «a confirmar» porque a lista diz outro; 1.86.027.04.44 fica grave com o código «a confirmar».
  2. ✅ **Resolvido na v420:** 2.86.036.01.02 (velocípede) com a coima da lei, €125–€625; 027.03.24/25 — a lei confirma a lista (o quadro estava errado); art.º 49.º n.º 2 (1.90.049.02.145 a 168) — muito grave confirmado pela lei (art.º 146.º a)), só o código fica «a confirmar».
  3. ✅ **Resolvido na v420:** os artigos alterados depois da codificação (70.º, 71.º, 77.º, 117.º, 119.º) foram conferidos com o texto atual: gravidade e coima iguais; no 70.º o artigo que pune passou a ser o n.º 5; no 77.º os motociclos e triciclos podem usar as vias reservadas (n.º 3). Deixaram de aparecer «a confirmar».
  4. **Códigos preenchidos na v419 a partir da tabela** (iguais em artigo, gravidade e coima): álcool (2.90.081.01.01, 3.90.081.01.02/03/07; probatório 2.90.081.03.01, 3.90.081.03.02/03; velocípede 2.90.081.01.04, 3.90.081.01.05/06/08), detetor de radar 1.90.084.03.01, seguro 2.86.150.01.01/02, documentos do velocípede 1.90.085.03.01, estacionamento (3.90.049.02.175, 2.86.072.02.08, 3.86.072.02.09, 2.90.050.01.107, 1.86.070.01.01, 1.86.071.01.01/04), desbloqueamento 1.86.164.05.01, carga 1.86.056.01.01 e 02.01. Confirmar.
  5. **Infrações da calculadora ainda sem código** (167): a codificação separa mais casos do que a calculadora (ex.: telemóvel tem 7 códigos — equipamento/aparelho, utilização/manuseamento; documentos um código por documento e por veículo; paragem e estacionamento separados). Por agora usa-se o «🔢 Procurar código». Decidir se se juntam perguntas à calculadora para escolher o código certo.
  6. **v421 — cedência e ultrapassagem:** (a) ✅ **Resolvido na v422 (dono: «esclarece na lei mais atualizada»):** art.º 29.º n.º 2 e art.º 32.º n.º 4 são **graves** pela lei (art.º 145.º n.º 1 f), secção «Cedência de passagem»); o código fica «a confirmar» (a codificação diz leve). (b) Códigos «a confirmar» (a codificação não os tem): velocípede no art.º 29.º n.º 1 (recuar), art.º 33.º n.º 2 e art.º 38.º n.º 2 e); em autoestrada, as ultrapassagens sem código «3.» (ex.: art.º 41.º, art.º 37.º, art.º 38.º n.º 2 e), art.º 39.º para a esquerda). (c) ✅ v423: posição de marcha e mudança de direção feitos. Próximos grupos: distância entre veículos (art.º 18.º), transportes coletivos (art.º 20.º), luzes, autoestradas, peões (art.º 103.º n.os 1 e 2), bicicletas, veículo e matrícula — à espera do «sim».
  7. **v423 — sentido proibido:** ✅ **v424:** a codificação do RST usa o RST para o sinal C1 (art.º 26.º n.º 1, €60–€300, grave; código 2.89.024.01.01), como a app. O D4 (rotunda ao contrário) não tem código na codificação do RST: continua sem código. Também: «não seguia pelo lado direito» (art.º 13.º n.º 1) com código a confirmar.
  8. **v424 — codificação do RST:** (a) O sinal C15a (autocaravanas, Lei n.º 66/2021) não tem código no documento. (b) Sinais sem código próprio para a autoestrada: B5, C11b, C12 (e C1/D4 em vias com mais de uma via em cada sentido) — «código a confirmar». (c) Faltam na calculadora os sinais D7a a D7f (pistas obrigatórias) e as luzes dos velocípedes (S1 em pista especial); os códigos já estão no 🔎 Procurar código. (d) ✅ v425: RHLC art.º 3.º e TVDE art.º 10.º completos (`codificacao/lei_texto.js`).
  9. **21-12-2026 — análise dos documentos do dono (dísticos TVDE, seguro dos velocípedes, táxis, tacógrafos); nada mudou na app, à espera do «sim»:**
     (a) **Seguro de bicicletas e trotinetas:** confere com a app (art.º 112.º CE e DL 291/2007 art.º 1.º-A, desde 19-05-2025). Fora dos limites: só auto do art.º 112.º n.º 6/8 + apreensão + auto de apreensão, e enviar os dois autos no momento ou em 48 h, haja ou não depósito (RGCO art.os 22.º e 25.º). Propostas: tirar o «a confirmar» do seguro/matrícula/carta nesses casos; juntar a nota das 48 h; pôr os códigos 2.90.112.06.01–11 e 2.90.112.08.01–06.
     (b) **TVDE (Lei 59/2026, art.º 12.º n.os 10, 13–15):** o dístico novo depende de portaria (não encontrada no Diário da República até 21-12-2026); até lá continua obrigatório o dístico antigo (CPA art.º 145.º n.º 2). Coima: art.º 25.º n.º 2 o), €250–€4500 / €5000–€44 000. A calculadora ainda não tem infrações TVDE.
     (c) **Táxis:** DL 101/2023 art.º 35.º/36.º confere com a lei. Lei 6/2013 (motorista: art.os 21.º–23.º) confere, mas não está na app; diferença: a contratação de motorista sem CMT (art.º 21.º n.º 2) é de quem contrata, não do motorista. Tabaco (Lei 37/2007): fumar no táxi é **leve, art.º 25.º n.º 1 a)** (a tabela diz n.º 2 a)); falta do dístico de proibição é grave, n.º 2 a). Taxímetro (DL 29/2022), preços (DL 138/90) e extintor (RCE, multa em escudos): processo de outras entidades; o extintor fica «a confirmar».
     (d) **Tacógrafos (DL 84/2026, em vigor desde 12-07-2026):** as 31 alíneas do art.º 16.º conferem com o Diário da República (coimas e quem responde); medidas do art.º 61.º (apreensão de cartões e documentos; imobilização nos tempos de condução). A parte dos tempos de condução e repouso (art.os 35.º–60.º, coimas em UC, processo laboral) é muito extensa: proposta para uma 2.ª fase.
- **Como se troca a codificação (ex.: 2027):** `node codificacao/gerar.js novo.pdf` mostra o relatório (códigos novos, retirados, alterados; códigos da calculadora que deixaram de existir e o novo sugerido; coimas que não batem com a lei). Só depois do «sim» do dono: `node codificacao/gerar.js novo.pdf --gravar` e `node testes/transito.js`. Sem PDF novo, `node codificacao/gerar.js --conferir` confere a tabela atual com a lei em vigor.

## Combinado (por fazer)

- **Ideia futura: contas especiais** (sem ser administrador) com separadores/funções extra, marcados pelo administrador no Painel. Se o separador usar dados do servidor, ajustar também as regras do Firebase. Falta decidir que separadores.
- **Decidido: o mínimo de dados fora do telemóvel.** Cabeçalho, cores e registos ficam só no telemóvel de cada utilizador (separados por conta); não vão para o servidor.
- **Relatório em curso sem cifra**: como a patrulha em curso, o relatório do turno em curso fica no telemóvel sem cifra (os terminados ficam encriptados com o cofre).
- **Patrulha e rota — a pensar**: a patrulha em curso fica no telemóvel sem cifra (as anteriores já ficam encriptadas com o cofre).
- **Patrulha com o ecrã bloqueado**: numa página aberta no navegador não é possível (feito o modo bolso, v287). Fica a opção de uma app Android à parte (APK grátis, sem Play Store) com GPS em segundo plano — trabalho grande; no iPhone obrigaria a conta paga da Apple.
- **Área Tática — ideia extra** (só se o dono quiser): contacto de emergência também nas Definições do aspeto Clássico (obriga a atualizar a comparação com a v215).
- **Escala "Personalizada"** — tipo de escala à medida (ciclo e horários escolhidos pelo utilizador), além de 8 h, 12 h e segunda a sexta. Ficou como opcional.
- **"Limpar Registo" também no aspeto Clássico** (hoje o nome novo só aparece no Novo) — só se o dono confirmar, por causa da regra do Clássico igual à v215.
- **Notas longas que abrem e fecham** (expandir / recolher).
- **Ícones de linha no aspeto Novo** (em vez de emojis, onde fizer sentido).
- **Termos: textos revistos e aplicados na v323** (pontos 1 a 10 acertados). Ainda por rever: pontos 11 e 12 e o Guia de utilização. `TERMOS_VERSAO` está em 1.0 (sem utilizadores); só sobe quando o dono disser (ver CLAUDE.md).
- **App Check (Firebase) — adiado (decidido com o dono):** o reCAPTCHA clássico foi descontinuado pelo Google e o App Check passaria a usar o Fraud Defense (até 10 000 avaliações/mês grátis; acima disso, custo se houver faturação, plano Blaze). Ficou para quando houver muitos utilizadores e se justificar o custo. Ao retomar: mudar o fornecedor para o Fraud Defense, registar a app no Firebase, observar e só depois «Impor».
- **Guias** — guia do administrador no Painel e "ℹ️ Ajuda e segurança" nas Definições. Apontamentos em `GUIA_NOTAS.md`.
- **Tornar o repositório privado** — só quando a app estiver quase concluída (decisão do dono). GitHub → Settings → General → Danger Zone → Change visibility → Make private. Nota: em privado a publicação automática tem 2000 minutos grátis por mês (chega bem).

- **Calculadora de procedimentos — contraordenações rodoviárias.** **1.ª fase feita na v344** (velocidade, álcool, telemóvel, cinto e crianças, seguro, documentos, inspeção), em `transito.js`. **v345:** várias infrações, sanções antigas, quadro «📋 O que preencher» personalizado. **v346:** regras do dono e fluxogramas dos art.os 173.º e 174.º (depósito, avisos, guias, veículo sobrepõe-se, um auto por criança). **Por confirmar com o dono:** a lista «Calculadora (v346), ainda por confirmar» da secção 10 do `TRANSITO_REGRAS.md` (carta estrangeira e revogada, guia de 15 dias, inibição com guia, documento ausente não entregue, criança à frente em táxi). **Próxima fase (o dono disse que sim, 12-12-2026): acrescentar as infrações novas** vistas nos PDF dele: capacete, detetores de radar (art.º 84.º n.º 3), veículo sem cintos instalados (art.º 114.º), estupefacientes. **E as infrações do RST** (Regulamento de Sinalização do Trânsito: sinais, semáforos, marcas) — pedido do dono, 12-12-2026. **Ainda por decidir:** carta revogada que traz — «provavelmente apreendida», a confirmar. **Próximas fases:** atalho no Início; resto do procedimento dos crimes; mais infrações (sinais, estacionamento, ultrapassagem…); códigos das infrações; consulta / «Dúvidas rápidas». Ideia original: Perguntas rápidas de sim/não (infração, condutor ou proprietário, pagamento ou depósito na hora, carta e DIV presentes, fiel depositário, documentos na app gov.pt, ano probatório…) e no fim os passos: autos, guias, documentos a apreender, artigo violado, artigo que pune, coima, gravidade, inibição e código da infração. Fica num separador próprio no «Mais»; mais tarde, atalho no Início. Feita por fases (1.ª: procedimento geral e infrações mais comuns). Pode usar nomes de entidades (exceção do trânsito no CLAUDE.md).
  - **Ajuda e notas do trânsito (pedido do dono, 12-12-2026):** nas próximas atualizações do trânsito (infrações novas, RST, habilitação) **não mexer na Ajuda**: guardar aqui a lista do que muda, e depois rever e acertar tudo com o dono de uma vez. Lista para rever:
    - v350: a Ajuda «Que infrações tem» ainda diz «Nesta 1.ª fase» e não tem as infrações novas (estupefacientes, detetor de radar, capacete, veículo sem cintos instalados, «Carta (habilitação legal)»);
    - v423: Ajuda «Que infrações tem»: juntar «🛣️ Posição de marcha e vias de trânsito» e «↪️ Mudança de direção» (e a pergunta «Onde foi?»).
    - v424: Ajuda do 🔎 Procurar código: também tem os códigos do RST (tabela própria) e o botão para ver o artigo do RST; nos 🛑 Sinais, as setas (D1, D2, D3, M15, S2, S4) são leves como na codificação.
    - v421: Ajuda «Que infrações tem»: juntar «🚦 Cedência de passagem» e «🚗 Ultrapassagem» (e a pergunta «Onde foi a ultrapassagem?»).
    - v419: Ajuda sobre o «🔢 Procurar código da infração» (palavras, artigo ou código; «a confirmar»), as perguntas novas da velocidade (limite geral / do sinal; instantânea / média) e o botão «ver» do código no resultado.
    - v377: Ajuda sobre o condutor ausente (auto indireto, destacável, reboque; nada se apreende).
    - v376: Ajuda — rever se fala em «Auto de detenção» ou na etiqueta «Orientação» (já não existem).
    - v374: Ajuda sobre capacete e cinto (novas perguntas: tipo de falta, menor/inimputável, tipo de veículo).
    - v373: Ajuda sobre a infração «Motociclos e ciclomotores»
    - v372: Ajuda sobre a infração «Tratores e máquinas agrícolas» e as listas de países da carta estrangeira
    - v369: Ajuda sobre a «Descrição para o auto», as rotundas e o telemóvel parado no trânsito.
    - v368: Ajuda sobre a infração «↩️ Marcha-atrás, inversão, início e marcha lenta» e os códigos das infrações.
    - v367: Ajuda sobre a nova infração «💥 Acidente, triângulo e colete».
    - v366: Ajuda sobre as novas infrações «🧍 Passageiros, portas e carga» (art.os 53.º, 54.º, 56.º) e «⚖️ Pesos, dimensões e transportes especiais» (art.os 57.º, 58.º);
    - v364: Ajuda sobre a nova infração «🅿️ Paragem e estacionamento» (46 situações, condutor ausente → auto ao titular, bloqueamento e remoção, câmara municipal nas leves);
    - v363: Ajuda sobre a carta estrangeira caducada (menos de 10 anos → contraordenação, Acórdão do STJ 13/2025);
    - v362: Ajuda (administrador) sobre «↩️ Voltar ao PDF anterior», «Repor» (guarda o anterior) e «🗑️ Apagar tudo» no separador «📖 Código»;
    - v361: Ajuda (administrador) sobre o aviso «A calculadora usa…» / «Regras da calculadora a rever» ao carregar o PDF do Código;
    - v360: Ajuda sobre o «📖 Código da Estrada» (pesquisa, sombreado, ▲▼, ir ao artigo, sem Internet) e, para o administrador, o separador «📖 Código» do Painel (carregar o PDF novo, ver o que mudou, publicar, repor);
    - v359: Ajuda sobre as bicicletas e trotinetas na calculadora (coimas a metade, só o documento de identificação, carta opcional, limites técnicos e apreensão da trotineta);
    - v358: Ajuda sobre as «💬 Perguntas e respostas» por frase (temas, artigos citados, «📖 Na lei», «a confirmar», «em revisão») e sobre os avisos de apresentação separados (apreensão / confirmação, com o número de documentos);
    - v356: Ajuda sobre as «🗂️ Ocorrências guardadas» do trânsito (guardar, ver, editar, apagar, PDF, partilhar, enviar, associar; quem recebe sem Trânsito ligado fica com ela guardada até o administrador ligar);
    - v355: Ajuda sobre a grelha dos sinais e as dúvidas «em revisão»;
    - v354: Ajuda (administrador) sobre dar o Trânsito a contas escolhidas e ligar para todos;
    - v353: Ajuda sobre a «🔎 Consulta» e as «Dúvidas rápidas»;
    - v351: Ajuda sobre a infração «Sinais, semáforos e agente (RST)» (artigos do RST no auto; gravidade pelos art.os 145.º e 146.º);
    - v350: explicar na Ajuda as situações novas da habilitação (cassada, inibido ou proibido, licença de aprendizagem, carta falsa ou ilegível, carta B em motociclo, carta estrangeira sem idade mínima ou sem validade).
  - **Ainda por fazer (pedido do dono, 12-12-2026):** certificados profissionais (CAM, motorista de táxi, TVDE): as coimas estão em leis próprias (DL 126/2009, Lei 6/2013, Lei 45/2018), fora do Código da Estrada; **RST: 1.ª parte feita na v351** (faltam os sinais de obrigação, os de prescrição específica, as outras marcas e a sinalização temporária).
  - Documentos do dono já lidos (1.ª entrega): Módulos 1, 2 e 3 de Rodoviária, Acessórios de segurança, Classificação de veículos, Inspeções, Seguro e Resumo LSR. **2.ª entrega:** Caso prático LSR I e II, Resumo do Módulo I, Módulo 6 (Inspeções), Módulo 7 (Seguro), Módulo 8 (Paragem e estacionamento), Módulo 10 (Habilitação legal), Resumo Álcool e Psicotrópicos, «Abordar veículos» e o Manual de LSR (texto do CE e legislação, atualizado a 15-03-2023).
  - **Já preenchido com o manual:** coima da falta de seguro (art.º 150.º), álcool (art.º 81.º, 145.º l, 146.º j, 152.º a 155.º), ano probatório (art.º 122.º, 130.º n.º 1 c), velocidade (art.º 27.º, 145.º, 146.º i), carta (sem carta, categoria errada, caducada), fiel depositário (art.º 162.º n.º 5, OP 6257).
  - **Avisos de apresentação — o dono vai confirmar melhor (12-12-2026):** regra atual (indicação do dono, v358): mesma finalidade → um aviso pode levar 2 ou mais documentos; finalidades diferentes (apreensão / confirmação) → um aviso por cada finalidade. Falta confirmar: se o mesmo aviso pode mesmo levar vários documentos, e o documento que é para apreender e também para verificar (hoje vai só no aviso de apreensão). Ver secção «v358» do `TRANSITO_REGRAS.md`.
  - **Perguntas e respostas (v358) — por confirmar com o dono:** todas as respostas estão «em revisão»; as que têm «a confirmar» estão na secção «v358» do `TRANSITO_REGRAS.md`. **Falta a tabela dos códigos das entidades autuantes** (pergunta do dono sobre a Madeira): não está nos documentos e o JORAM não é acessível daqui — pedir a tabela ao dono.
  - **Bicicletas e trotinetas (v359) — por confirmar com o dono:** (1) falta do documento de identificação: €60 a €300 (como na codificação ANSR) ou a metade, €30 a €150 (art.º 96.º); (2) velocidade: escalões de «outros veículos»; (3) ciclista sem carta que não presta o depósito: o que se apreende; (4) trotineta acima dos limites: se também se aplicam as regras dos veículos a motor (seguro, matrícula, carta) e se as outras coimas deixam de ser a metade; (5) apreensão da trotineta: quem se notifica e se vale o prazo de 90 dias do art.º 162.º; (6) ciclista com carta em regime probatório: se tem os limites de álcool mais baixos (a app não pergunta). Ver secção «v359» do `TRANSITO_REGRAS.md`.
  - **Código da Estrada no leitor (v360):** o aviso dos artigos alterados que a calculadora usa foi feito na v361 (pedido do dono). Quando o Painel mostrar «Regras da calculadora a rever», o dono traz a lista e revêem-se as regras desses artigos. Nota: o PDF atual (PGD) tem diferenças pequenas em relação ao texto do Diário da República em 19 artigos (grafia antiga «efectuar», «[Revogado.]», art.º 124.º só «[Revogado.]», art.º 27.º sem o quadro das velocidades, que no PDF também não aparece).
  - **Dúvidas para perguntar a quem de direito (12-12-2026):** 66 perguntas enviadas ao dono em PDF («Trânsito — dúvidas por esclarecer»). Quando trouxer as respostas, acertar a app e o `TRANSITO_REGRAS.md`.
  - **Pesquisa em fontes oficiais (12-12-2026):** 24 das 66 dúvidas com resposta (secção final do `TRANSITO_REGRAS.md`); enviado ao dono o PDF atualizado com as 46 que continuam abertas. **Feito na v363:** carta estrangeira caducada há menos de 10 anos → contraordenação (Acórdão STJ 13/2025). Motociclos: o dono decidiu não alterar (a inspeção ainda não está em vigor). **Ainda por decidir:** definição de veículo histórico; avisos de apresentação das mercadorias e da competição.
  - **Codificação ANSR de 2021 (enviada pelo dono, 50 páginas, 223 códigos):** conferida com a lei (art.os 23.º, 50.º-A, 55.º, 81.º a 85.º, 89.º, 112.º, 121.º, 123.º, 125.º, 130.º). Transcrição guardada fora do projeto, só para o teste das perguntas; enviada ao dono em PDF a 12-12-2026. **Adiado (dono, 12-12-2026):** a codificação de 2021 não tem todos os artigos; o dono vai tentar arranjar as codificações completas primeiro. Só depois se faz o teste «qual é a infração para…». Divergências a confirmar: art.º 50.º-A (autocaravanas: €120–600 nas zonas protegidas, n.º 4; 48 horas), art.º 85.º n.º 5 (pune pelo n.º 8, não pelo n.º 7), art.º 85.º n.º 3 em velocípedes (metade ou não), carta T em veículo de outro «tipo» (leve, não muito grave). **Os códigos ainda não entraram na app** (falta o teste e a confirmação do dono).
  - **Ainda em falta:** lista completa dos códigos das infrações (o dono só tem uma versão antiga e não encontrou outra gratuita; fica para mais tarde, sem pagar).
  - **Verificado no Diário da República (versões consolidadas, consulta de 11-12-2026):** o CE não teve alterações depois da Lei n.º 24/2025. Confirmados: art.º 48.º (coima no n.º 8), 81.º, 84.º, 85.º (o seguro é n.º 1 al. c) para todos os veículos), 117.º (coima no **n.º 8**: €600 a €3000; ciclomotor ou agrícola €300 a €1500), 125.º (com OCDE/CPLP), 130.º (coima no n.º 7), 145.º (telemóvel = al. n), 150.º, 173.º (depósito para todas as contraordenações, sem distinção).
  - **Psicotrópicos (resolvido pela lei):** só o exame positivo → contraordenação muito grave (CE art.º 81.º n.º 6 b), 146.º m); se, além disso, não estava em condições de conduzir com segurança → crime (CP art.º 292.º n.º 2), que prevalece. Confirmado pelo Acórdão do TC n.º 606/2018.
  - **Carta estrangeira (não é contradição):** 90 dias = obrigação de pedir a troca depois de fixar residência, para os títulos das al. d), e) e g) do art.º 125.º (senão coima de €300 a €1500); 2 anos = prazo para trocar sem exame (RHLC art.º 14.º n.º 1 c). Os títulos OCDE/CPLP não têm a obrigação dos 90 dias.
  - **Mudanças posteriores aos documentos do dono:** Lei n.º 25/2025 (em vigor a 13-03-2025) acabou com a inspeção periódica de motociclos e triciclos; Lei n.º 24/2025 (em vigor a 11-04-2025) mudou o estacionamento (art.º 70.º, coima passou para o n.º 5; 71.º; 77.º — confirmar o 77.º); DL n.º 114/2026 (em vigor a 09-06-2026) alterou o RHLC (art.os 2.º, 3.º, 14.º, 15.º, 16.º, 17.º, 24.º, 25.º, 32.º, 33.º, 35.º, 44.º e 63.º).
  - **Ainda por confirmar:** fotocópias autenticadas (não estão no CE: vêm do DL 178-A/2005, do Parecer 544/GAJ/2018 e da OP 2282); lista dos códigos das infrações. **Margens dos radares: resolvidas** (Portaria 352/2023, ver `TRANSITO_REGRAS.md`).
  - **3.ª entrega (11-12-2026):** circular sobre o triângulo e o V16 espanhol; acordo Portugal–Brasil sobre as cartas (Decreto 4/2026); derrogação dos tempos de condução (já caducada); nota do IMT sobre animação turística; dístico do livro de reclamações nos táxis; codificação ANSR dos art.os 70.º e 71.º (Lei 24/2025). Resumo em `TRANSITO_REGRAS.md`, ponto 9-C.
  - **Triagem (ordem das perguntas) e informações a dar ao infrator:** propostas em `TRANSITO_REGRAS.md`, secções 11 e 12. Falta a confirmação do dono.
  - **«Dúvidas rápidas» (v353): 23 em rascunho em `transito.js` (lista DUVIDAS, `ok: false`), à espera da confirmação do dono; ao confirmar, passar para `ok: true`.** Ideia original: perguntas e respostas curtas (ex.: criança no banco da frente, carta B e mota de 125 cc, fotocópias). Cada uma leva o artigo e a coima, e encontra-se pela pesquisa, com sinónimos e sem internet. Só entra o que o dono confirmar. Não usar inteligência artificial por agora: custa dinheiro, pode inventar e precisa de internet.
  - **Regras gerais do procedimento** (quem é responsável, pagar/depositar, o que se apreende, guias, documentos, notificação, pontos) estão em `TRANSITO_REGRAS.md` — é o guia comum a todas as infrações.
  - Antes de entrar na app: confirmar artigos e valores no texto atual da lei (Diário da República) e validar com o dono, infração a infração.


## Ideias

- **📚 Legislação + chat de pesquisa (conversa de 20-12-2026):** **Fase 1 feita na v397** (grupo 1: CRP, CP, CPP, RGCO, DL 15/93, Lei 30/2000, Lei 5/2006, Lei 112/2009 + Código da Estrada; pesquisa, remissões, natureza). **Próximo:** (a) o dono testar a fase 1; (b) **Painel para atualizar as leis** (ver a última alteração no site e gerar de novo, sem o Claude) — por agora atualiza-se com `node leis/gerar_lei.js todas`; (c) ~~**grupos 2 e 3**~~ **feitos na v399** (com a LOIC 49/2008): LPCJP 147/99, LTE 166/99, Estatuto da Vítima 130/2015, Lei 5/95 (identificação), Lei de Segurança Interna 53/2008, Lei de Estrangeiros 23/2007, Mandado de Detenção Europeu 65/2003, vigilância eletrónica 33/2010; Ruído DL 9/2007, álcool a menores DL 50/2013, espetáculos desportivos 39/2009, jogo ilícito DL 422/89, segurança privada 34/2013, cibercrime 109/2009, proteção de testemunhas 93/99; (d) **Fase 2 — chat: feita na v406** (`leg_chat.js` + função `perguntar`; Gemini, chave no Painel). **Falta: o dono criar a chave no Google AI Studio e colá-la no Painel; testar com casos inventados; ~~rever os Termos~~ (frase junta na v407, sem subir a versão, a pedido do dono). Linha de desligar o chat também no Clássico e acesso/limite por conta: feitos na v408.** **Guardar conversa (só no telemóvel, com cópia de segurança e partilhar): feito na v410.** Ideia por responder: aviso «mantenha a app aberta enquanto espera a resposta». **Feito na v415: a troca por marcas no chat passou a opcional (🔒, desligado por defeito).** **Feitos na v416: «🧭 Como chegou à resposta» e «✍️ Tornar formal» nas 📝 Notas (só contas com acesso; substitui só o texto, as fotografias ficam).** Pedido original: a app junta os artigos (pesquisa + `LEG.cadeia` + `LEG.natureza`) e só esses vão para a inteligência artificial; o chat pergunta ao utilizador os factos que faltam antes de responder; resposta sempre com crime, artigo, **natureza**, pena e procedimento, e a lista dos artigos lidos; diz «não encontrei» em vez de inventar. **Decidido (dono): antes de enviar um texto, a app troca os dados pessoais por marcas ([NOME 1], [NIF 1]…) e repõe-nos na resposta.** Por decidir: serviço de inteligência artificial — o Gemini gratuito tem limites diários pequenos e partilhados por toda a app (dez. 2026: cerca de 20 perguntas/dia no Flash e 500/dia no Flash-Lite), a confirmar no AI Studio; (e) ~~**Fase 3:** «✍️ Tornar formal»~~ **feita na v416, nas 📝 Notas**; (f) atalho no Início (o dono vê depois); (g) **«👮 Carreira e disciplina»** — **feita na v400** (15 documentos). **GNR e Código Deontológico feitos na v404** (página oficial do Diário da República, lida com o Chromium: `leis/gerar_dr_web.js`). **Regulamento Disciplinar da Polícia Marítima (DL 97/99) feito na v405** — já não há documentos em preparação. Nota antiga: GNR, Código Deontológico e Polícia Marítima não estão na PGD Lisboa (confirmado nas listas por área, 20-12-2026) e o Diário da República (versão consolidada) não se lê daqui; o gnr.pt foi junto aos sites permitidos (20-12-2026), mas o próprio site recusa os pedidos automáticos («Request Rejected») → **o dono envia os PDFs** (descarregados no telemóvel ou computador) e o Claude confere-os com o Diário da República. O chat próprio da secção vem com a fase 2. Despacho n.º 769/2026 (prémios de desempenho da PSP) junto na v402. Os PDFs da GNR entram com `leis/gerar_dr.js` (se forem do Diário da República) depois de conferidos. Pedido original (aprovado pelo dono, 20-12-2026; exceção no CLAUDE.md): secção à parte na Legislação, só com os documentos da instituição escolhida nos Dados profissionais (lei orgânica, estatuto, regime disciplinar — PSP Lei 53/2007, DL 243/2015, Lei 37/2019; GNR Lei 63/2007, DL 30/2017, Lei 145/99; PJ e as outras a confirmar), mais os comuns (LTFP 35/2014, Código Deontológico RCM 37/2002, SAD); pesquisa e chat próprios; ficheiros em `leis/carreira/`, o telemóvel só descarrega os da sua instituição; atualiza-se pelo `verificar.js` como as outras. A LOIC entrou no grupo 2 (v399); o Código Deontológico (RCM 37/2002) fica na «Carreira e disciplina» (não está na PGD Lisboa e só se aplica à PSP/GNR; texto a tirar do Diário da República). Ordem decidida pelo Claude (o dono deixou): grupos 2 e 3 → Carreira e disciplina → chat. **Verificação das leis:** feita na v398 (`node leis/verificar.js`; procedimento no CLAUDE.md). A vigiar: revisão do Código da Estrada anunciada para 2026.

- **Descrição para o auto — 2.ª fase:** escrever as descrições das infrações antigas (velocidade, álcool, telemóvel, cinto, documentos, seguro, inspeção, habilitação, sinais…). As da 1.ª fase (v369) estão «em revisão» até o dono as aprovar. para discutir
- **Textos de apoio editáveis no Painel**: os textos que mudam com mais frequência (lista de títulos de ocorrência, avisos legais, números úteis) poderiam ser editados pelo administrador no Painel, sem mexer no código — como foi feito com a lista telefónica do COMETLIS. As fichas (RVD, LTE, Estatuto, ACT) ficam no código: têm lógica e formato oficial, não compensa carregá-las. Discutir antes de fazer (mudanças nos Termos obrigam a aumentar `TERMOS_VERSAO`).
- **Calculadoras no Início**: TAS (álcool), velocidade, idade, prazos.
- **Dica do dia** no Início.
- **Novidades da app** no Início (o que mudou na última versão).
- **Alertas do Arquivo** no Início (ex.: documentos recentes ou por tratar).

## À espera de material do dono
- **Assistente da "Descrição dos factos"** — sugestões de texto conforme o título da ocorrência, mais o texto dos profissionais com o total. Faltam os textos de exemplo por título.
- **Ficha de Sinalização CPCJ** — falta o modelo em branco. Hoje a app só lembra que é preciso fazê-la.

## A confirmar pelo dono

## Mais técnico, para mais tarde
- Dividir o código em ficheiros mais pequenos (o `index.html` tem ~30 000 linhas).
- Passar a RVD-1L para um ficheiro próprio (`rvd1.js`), protegida pelos testes `rvd.js` e `fichas.js`. Decisão do dono (19-12-2026): fica como está por agora; fazer só quando for preciso mexer outra vez na RVD-1L (ex.: modelo oficial novo ou correção), aproveitando essa atualização.

## Notas importantes
- **Relatório Carro Patrulha (decisões do dono, v391):** com os km finais o relatório conta como terminado; «Novo relatório» é sempre um relatório novo e o que foi feito no outro fica no outro; um relatório de hoje não aceita ocorrências com outra data (folga de 2 h antes e 5 h depois do turno, decidida pelo dono na v393).
- **RVD-2L:** desde a v390 tem «📝 Por acabar» (rascunhos) como a RVD-1L. Desde a v389: no Clássico o aviso aparece no topo do Histórico; ao juntar a outra ocorrência as RVD-2L vão para 📋 Fichas e voltam ao desassociar.
- **Ponto de regresso do aspeto Clássico: v215 (commit 7d24cd1)**, a última versão antes do aspeto Novo. Com Clássico a app tem de ficar exatamente igual à v215, exceto o cabeçalho e o ícone, que desde a v307 são iguais aos do aspeto Novo (`node testes/classico.js`, que compara sem o cabeçalho). Se o dono pedir "volta a ter tudo como estava": retirar a camada do aspeto Novo (ou repor index.html e sw.js da v215 mantendo as funcionalidades feitas depois), subir a versão e publicar no teste.
- **Fichas novas (ex.: CPCJ)**: cada ficha tem no separador Fichas o seu histórico completo, venha de onde vier (Registo, Histórico, feita à parte ou por acabar), com 👁️ Ver, ✏️ Editar e 🗑️ Apagar, e entra em "Como fazer para sair já preenchida".
- **Voltar e deslizar (v313 a v318):** o voltar do telemóvel segue os separadores por onde passou e só no fim vai ao Início; no Início não faz nada (não sai da app). As bordas do ecrã (**32 px** de cada lado) ficam para o gesto voltar; o deslize entre separadores só começa fora delas. Se voltar a deslizar por engano ao fazer voltar, o primeiro ajuste é alargar as bordas (ex.: 36 ou 40 px), no `ligarDeslizarAbas` do index.html.
- **Ramo da app de testes: sempre `claude/index-code-changes-k8cjg3`** (ver CLAUDE.md). Se uma sessão disser que o ramo não existe, é o clone incompleto, não o ramo.
- A publicação da app oficial às vezes fica presa no GitHub ("Enfileirado" / "startup_failure"): cancelar e voltar a correr "Publicar no Firebase" no ramo main.

## Feito
- 📚 Verificador das leis (`node leis/verificar.js`) e «%» corrigido nas leis — v398.
- 📚 Legislação: grupos 2 e 3 (16 leis, lista por grupos, aviso dos quadros em imagem) — v399.
- 👮 Carreira e disciplina (15 documentos, só os da instituição do utilizador; GNR em preparação) — v400.
- 👮 Regulamento de férias da PSP (Despacho (extrato) 6231/2025) e `leis/gerar_dr.js` (texto do PDF do Diário da República) — v401.
- 👮 Regulamento dos prémios de desempenho da PSP (Despacho n.º 769/2026) — v402.
- 👮 Lei Orgânica da GNR (Lei 63/2007, PGD) — v403.
- 👮 GNR: Estatuto dos Militares (DL 30/2017), Regulamento de Disciplina (Lei 145/99, consolidado com a Lei 66/2014) e Código Deontológico do Serviço Policial (RCM 37/2002, PSP e GNR), da página oficial do Diário da República (`leis/gerar_dr_web.js`) — v404.
- 👮 Regulamento Disciplinar da Polícia Marítima (DL 97/99) — v405.
- 💬 Perguntar à Legislação (fase 2 do chat: marcas nos dados pessoais, resposta só com os artigos da app, natureza sempre; Gemini pelo servidor, limites no Painel) — v406.
- 📚 Legislação (fase 1): separador no «Mais» com 8 leis + Código da Estrada, pesquisa, remissões, «Seguir as remissões» e natureza do procedimento — v397.
- 📋 Relatório Carro Patrulha: «Terminar ocorrência» num relatório de outro dia pede a hora de fim (não põe a de agora) — v396.
- 📋 Relatório Carro Patrulha: «Diligências / Outras Situações» pode ficar sem hora — v395.
- 📋 Relatório Carro Patrulha: turno pela Escala ao mudar a data, km iniciais sem vir da última vez, vermelho com sombreado, «Nova ocorrência» sempre (fora do turno abre com as horas em branco), sem «➕ Ocorrência (outras horas)», corrigida a ocorrência que ia para um relatório anterior aberto — v394.
- 📋 Relatório Carro Patrulha: folga 2 h antes / 5 h depois, turno proposto pela Escala só se estiver perto (senão pelo relógio), pergunta ao gravar um turno que ainda não começou, aviso com «Corrigir a data e o turno» — v393.
- 📋 Relatório Carro Patrulha: nenhum período (ocorrência, visibilidade, preservação de imagens, diligência) pode ter horas em comum; pode começar quando outro acaba — v392.
- 📋 Relatório Carro Patrulha: relatório novo é sempre novo (o em curso passa a «Por terminar»), km finais = terminado, nada de ocorrências de outro dia, campos a vermelho/verde, «Ver o PDF antes de gerar», motivo sem «por» acrescentado, «📹 Notificação de Preservação de Imagens», «Diligências / Outras Situações» com hora de fim — v391.
- 🔁 Ficha RVD-2L: rascunhos em 📝 Por acabar (como a RVD-1L) e aviso «fora do prazo» ao abrir — v390.
- 🔁 Ficha RVD-2L: aviso no topo do Histórico no aspeto Clássico; ao juntar a outra ocorrência passa para 📋 Fichas e volta ao desassociar; corrigida a perda das RVD-2L ao editar a vítima no Registo — v389.
- 🔁 Ficha RVD-2L (reavaliação) no modelo oficial: em 📋 Fichas a seguir à RVD-1L e no Histórico; a partir da RVD-1L/RVD-2L do telemóvel, da recebida de outro utilizador ou em branco; nº da reavaliação, S mantido nos fatores marcados a partir da 2.ª, prazos da 1.ª e da 2.ª, prazo a contar da data da ficha, medidas adotadas / a adotar, aviso no Início com «Não sou eu a reavaliar», PDF; código em `rvd2.js` — v388.
- 📋 Ficha RVD-1L conferida com o modelo completo enviado pelo dono (RVD-1L revisto, abr. 2025): textos, opções, notas, Secção D, tabelas, regras e medidas iguais. Corrigida a contagem: nos fatores com +1 só o S vale 2; N/A e S/I contam 1 cada na soma N/A+S/I (o «+1» do modelo está por baixo das 4 caixas, incluindo o N). Teste novo `testes/rvd.js` — v387.
- 📷 Leitor do Cartão de Cidadão: «Leitura rigorosa (mais lenta)?» — 3 imagens, votação palavra a palavra no nome e na filiação, palavras em dúvida a amarelo — v386.
- 📷 Leitor do Cartão de Cidadão: botão «Ler Verso» / «Ler Frente» / «Ler de novo» conforme o lado detetado — v385.
- 📷 Leitor do Cartão de Cidadão: «Anexar fotografia?» passa a «Guardar fotografias?» — v384.
- 📷 Leitor do Cartão de Cidadão (modelo novo): linhas <<< já não ficam de fora do recorte; leitura falsa rejeitada; aviso sem as linhas <<< — v383.
- 📷 Leitor do Cartão de Cidadão (modelo novo): n.º do documento completo quando o início das linhas <<< é mal lido; nome cortado completado — v382.
- 📷 Leitor do Cartão de Cidadão (modelo novo): nome e n.º do documento já não vêm de uma leitura falsa das linhas <<<; apelidos/nomes, validade e n.º do documento lidos na frente — v381.
- 📷 Leitor do Cartão de Cidadão: «CITIZEN CARD» já não entra no nome do pai (modelo antigo); releitura do n.º da Segurança Social mais larga — v380.
- 📷 Leitor do Cartão de Cidadão: botão «Ler Cartão», Verso/Frente a vermelho e verde, «Guardar fotografias? Sim/Não», leitura melhorada no modelo novo (filiação sem rótulos, NIF/NISS/Utente na mesma linha, linhas <<<, cabeçalhos da frente), imagem mais nítida da câmara, nomes comuns com acentos — v379.
- 🚦 Trânsito — calculadora: carta estrangeira (reside / não reside), guia apreendida sem outra quando não pode conduzir, auto de €60 por não entregar o documento — v347.
- 🚦 Trânsito — calculadora: artigos sempre do Código da Estrada, «Informar o infrator» por infração, regra da guia de 15 dias confirmada — v348.
- 🚦 Trânsito — calculadora: documento no id.gov ou que não traz → só o aviso no local; apreensão e guia numa nota no fim — v349.
- 🚦 Trânsito — calculadora: «Carta (habilitação legal)» como infração, todas as situações da habilitação, estupefacientes, detetor de radar, capacete, veículo sem cintos instalados; cinto corrigido para o art.º 82.º n.º 7 — v350.
- 🚦 Trânsito — calculadora: sinais do RST (STOP, cedências, proibições, linha contínua, semáforos, agente) — v351.
- 🚦 Trânsito — calculadora: linha contínua (pisar leve / passar muito grave), C11 e C12 graves, primeiros códigos das infrações — v352.
- 🚦 Trânsito — consulta de infrações com pesquisa (mesmos dados da calculadora); C1 grave, com painel «exceto…» leve; aviso único com os documentos agrupados; quadro «Notas» para o que só se faz na entrega — v353.
- 🚦 Trânsito só para as contas escolhidas pelo administrador, com opção «Ligado para todos» — v354.
- Correção: o Trânsito ficava na versão antiga no telemóvel (sinais do RST não apareciam) — v357.
- 🚦 Trânsito — calculadora: bicicleta, bicicleta com motor e trotineta (coimas a metade, só o documento de identificação, carta opcional, limites técnicos com apreensão); texto a mais no fim de 4 artigos da lei — v359.
- 🚦 Trânsito — 📖 Código da Estrada completo com pesquisa (sombreado, ▲▼, contador, ir ao artigo), sem Internet; Painel → 📖 Código para carregar o PDF novo (lê, compara, publica para todos, repor) — v360.
- 🚦 Trânsito — ao carregar o PDF do Código, aviso dos artigos alterados que a calculadora (🧮) e as perguntas e respostas (💬) usam; lista «Regras da calculadora a rever» guardada no Painel — v361.
- 🚦 Trânsito — Painel «📖 Código»: «↩️ Voltar ao PDF anterior» e «🗑️ Apagar tudo» (como na lista telefónica); resposta da bicicleta elétrica sem corte corrigida para grave — v362.
- ✏️ Trânsito — nome «Auto de notícia por contraordenação indireto» (v378).
- 🅿️ Trânsito — condutor ausente também com seguro e inspeção: auto indireto, destacável, reboque se necessário, sem depósito nem apreensões (v377).
- 🚔 Trânsito — crime: «Auto de notícia por detenção pelo crime de: …» (com arguido, TIR e notificação), sem «Auto de detenção» à parte; tiradas as referências a fontes não oficiais (v376).
- 🚜 Trânsito — código 1.90.082.06.05 confirmado (v375).
- 🪖 Trânsito — capacete (32 códigos 1.90.082.03) e cinto/dispositivos de segurança (1.90.082.01) com perguntas e descrição para o auto (v374). A confirmar: 1.90.082.01.15/16 (menor/inimputável com uso incorreto de outro dispositivo; sem print).
- 🏍️ Trânsito — motociclos e ciclomotores (art.os 90.º a 95.º, 62.º e 63.º) — **v373**
- 🚜 Trânsito — tratores e máquinas agrícolas (40.º, 72.º, 75.º, 82.º n.º 6, 23.º n.º 4, 59.º, 114.º, 117.º, 118.º, RHLC 62.º) e países na pergunta da carta estrangeira — **v372**
- 🚦 Trânsito — crianças (art.º 55.º): banco da frente separado, deficiência (n.º 4), n.º 5 leve, códigos e descrição para o auto (v371)
- 🚦 Trânsito — piscas (art.º 21.º) na infração das manobras (v370)
- 🚦 Trânsito — «✍️ Descrição para o auto» (1.ª fase: infrações novas), rotundas (14.º-A), telemóvel parado no semáforo (v369)
- 🚦 Trânsito — nova infração «↩️ Marcha-atrás, inversão, início e marcha lenta»; códigos dos prints na calculadora; triângulo e colete acertados (proprietário; 88.º n.º 2 grave) (v368)
- 🚦 Trânsito — nova infração «💥 Acidente, triângulo e colete» (art.º 88.º e 89.º, crime de omissão de auxílio CP 200.º) (v367)
- 🚦 Trânsito — novas infrações «🧍 Passageiros, portas e carga» (53.º, 54.º, 56.º; um auto por pessoa e imobilização no 54.º) e «⚖️ Pesos, dimensões e transportes especiais» (57.º, 58.º; limites do DL 132/2017 na ajuda), a partir dos prints da codificação do dono — v366.
- 🚦 Trânsito — estacionamento acertado com as respostas do dono (passadeiras em 3 casos, lugar elétrico com e sem «em carga», autocaravanas pelo art.º 48.º n.º 6, crime de dano ao estragar o bloqueador, destacável do auto com o condutor ausente) e sinal M11 — v365.
- 🚦 Trânsito — nova infração «🅿️ Paragem e estacionamento» na calculadora (art.os 48.º, 49.º, 50.º, 50.º-A, 70.º, 71.º, 72.º, 78.º-A e 164.º n.º 5; gravidade pelos 145.º/146.º; remoção pelo 164.º; condutor ausente → auto ao titular, art.º 171.º n.º 2) e na Consulta — v364.
- 🚦 Trânsito — carta estrangeira caducada há menos de 10 anos (condutor com menos de 60) passa a contraordenação (art.º 125.º n.º 8), Acórdão do STJ n.º 13/2025 — v363.
- 🚦 Trânsito — perguntas e respostas por frase (~200, por temas, com fonte, artigos citados e «a confirmar»), pesquisa nos artigos da lei, sem Internet; avisos de apresentação separados para apreensão e para confirmação, com o número de documentos — v358.
- 🚦 Trânsito — ocorrências guardadas (lista com pesquisa, 👁️ ver, editar, apagar, partilhar, PDF, enviar a outro utilizador, associar a uma ocorrência do Histórico; condutor opcional; agente dos dados profissionais) — v356.
- 🚦 Trânsito — sinais do RST desenhados, por grupos (≈90); consulta a partir de qualquer pergunta; dúvidas rápidas visíveis «em revisão» — v355.
- 🚦 Trânsito — calculadora: regras do dono e fluxogramas dos art.os 173.º e 174.º (depósito no ato, aviso só nos 3 casos, guias, veículo apreendido sobrepõe-se, um auto por criança, relatório médico, carta caducada, reinspeção) — v346.
- 🚦 Trânsito — calculadora: várias infrações, sanções antigas (art.º 174.º) e quadro «📋 O que preencher» — v345.
- 🚦 Trânsito — calculadora de procedimentos, 1.ª fase (separador em ☰ Mais, ficheiro `transito.js`) — v344.
- Assinatura das Notas no fundo da página e a ocupar a largura toda (PDF e 👁️) — v338.
- Botão «Relatório de serviço» do Início com a cor da app (degradê, muda nas Definições) — v339.
- Metade de baixo do botão do relatório em curso com a cor da app (o vermelho de «Terminar ocorrência» mantém-se) — v340.
- Um só degradê nas 3 caixas do Início e janela «Cor da app» atualizada — v341.
- «Tema SIP» (noite e dourado, para todos, em todas as páginas) e «Cor da app» com 36 cores e barra de intensidade — v342.
- «Tema SIP» também no aspeto Clássico, a título excecional (só quando ligado) — v343.
- 👁️ do Relatório Carro Patrulha nas Fichas passa a mostrar o PDF (como nas outras fichas) — v337.
- Ajuste v336: só a metade de cima de «Completar relatório» dourada; risca dos atalhos com brilho.
- «Completar relatório» dourado quando ativo; atalhos do Início só com a risca dourada fina — v335.
- Linha dourada fina à volta de cada atalho do Início (tamanho e espaço iguais) — v334.
- Casinha do Início na barra de baixo dourada (aspeto Novo) — v333. Menu ☰ e moldura do Novo registo: ficaram como estavam.
- Painel de Administração em dourado (atalho nas Definições, acima de «A minha conta», e botão em «A minha conta») — v332.
- Atalho «Painel de Administração» com contorno e sombra dourados — v331.
- Atalho «Painel de Administração» nas Definições, logo a seguir a «A minha conta» (aspeto Novo, só administradores) — v330.
- Painel: ao tocar em «Gerir conta» / «Editar» a página deixa de subir ao topo — v329.
- Contas no Painel arrumadas no aspeto Novo («Editar» e «Gerir conta» com a lista) e mensagem para enviar a alteração de nome / utilizador à pessoa — v328.
- Editar nome e utilizador de uma conta no Painel (o utilizador antigo deixa de servir mas fica livre para voltar) — v327.
- Só o dono e o administrador ⭐ entram em vários telemóveis; os outros administradores ficam presos a um, como as contas normais — v326.
- Mais administradores: botões no Painel; só o dono e uma conta escolhida por ele dão ou tiram o papel; conta do dono protegida — v325 (regras do Firestore publicadas pela publicação automática).
- Termos revistos (pontos 1, 2, 3, 7 e 10) sem referências à instituição nem ao exercício de funções; versão dos Termos mantida em 1.3 — v323.
- Aviso de utilização pessoal sem «instituição» (deveres funcionais, responsabilidade do utilizador) e «(em branco se não houver)» nas deficiências do relatório — v322.
- Relatório de outro turno com um em curso: «Novo relatório» nas Fichas abre sempre um em branco («Por terminar» até ao Fim do turno), «Em curso» a vermelho na lista, nota «Como fazer» e Ajuda retificadas — v321.
- Relatório de serviço só nas Fichas (sai da Área Tática); «boletim» passa a «relatório» nos textos, mantendo o nome oficial do formulário — v320.
- Nas Definições, só fica aberta uma secção de cada vez — v319.
- Voltar sem deslizar por engano: bordas de 32 px e o voltar cancela ou desfaz um deslize que tenha acabado de acontecer — v318.
- Deslize entre separadores mais fluido (move só com transform, troca logo ao largar o dedo) — v317.
- Voltar segue os separadores por onde passou e só no fim vai ao Início — v316.
- Bordas do ecrã (25 px) reservadas ao gesto voltar: o deslize entre separadores não começa aí — v315.
- Botão voltar: reforço para o Chrome não sair da app no Início (avança para a entrada que já existe em vez de criar nova) — v314.
- Botão voltar do telemóvel já não sai da app: desfaz o que está por cima, páginas principais levam ao Início, no Início não faz nada — v313.
- Ajuda e guia do administrador em dia: cores e cabeçalho por conta, onde ficam os dados, libertar telemóvel, separadores do Painel, telemóvel perdido, sugestões e boletim — v312.
- Teste do relatório (`testes/relatorio.js`) deixou de depender da hora real: confirma que a app recusa horas sobrepostas e testa o resto a uma hora livre (só o teste; a app não mudou) — depois da v311.
- Registos de cada conta no mesmo telemóvel: cada conta vê só os seus (registos, notas, fichas, patrulhas, relatórios, Arquivo), ninguém tem de apagar os do outro, «Guardar à parte» para telemóveis antigos, falha dos registos sem cifra fechada — v311.
- Dados já guardados num telemóvel ficam da conta que lá aceitou os termos (ou ativou a proteção), e não de quem entra a seguir — v310.
- Dados pessoais e personalização (cabeçalho, Dados profissionais, cores, escala, preferências…) de cada conta no telemóvel: outra conta no mesmo telemóvel começa vazia e cada um encontra os seus ao voltar — v309.
- Cabeçalho mais baixo (100 px), ícone e sigla «SIP» mais pequenos — v308.
- Cabeçalho novo também no aspeto Clássico (com data e hora; no Novo só a hora), lupa substituída pelo ícone novo em todo o lado, fita um pouco mais abaixo; regra do Clássico passa a excluir o cabeçalho e o ícone — v307.
- Cabeçalho de ponta a ponta (sem margens) e ícone novo no ecrã de entrada e no separador do navegador — v306.
- Cabeçalho novo no aspeto Novo (azul-noite com reflexos e impressões digitais, dourado com brilho, fita «1.ª caixa», ícone da impressão digital), 36 cores do muito claro ao muito escuro no cabeçalho e no fundo, e ícone novo da app instalada — v305.
- Acerto do Comando nas fichas (só os comandos da lista levam «Comando» na RVD; texto escrito à mão fica como estava) e confirmação por comparação de imagens de que RVD, ACT, LTE, Estatuto, Comprovativo e Folha de suporte saem iguais à v301 — v304.
- Comando da caixa dos Dados profissionais passa a «Comando …» por extenso na ficha RVD-1L (e volta de lá para a caixa) — v303.
- Boletim por comando: caixa com os comandos da PSP nos Dados profissionais e modelos (brasão) criados pelo administrador no Painel — v302. A confirmar: se o layout do boletim é igual noutros comandos (hoje só muda o brasão); falta publicar as regras do Firestore.
- Danos na viatura no relatório (X com R / A / D no desenho e breve descrição, no PDF nas posições certas) — v301.
- Atalho «Tática» (brasão em imagem fixa) na fila de atalhos do Início, no lugar da faixa escura — v300. Ideia futura: fixar também os outros ícones da fila como imagens, para ficarem iguais em todos os telemóveis.
- Exemplo no «Breve resumo» do relatório — v299.
- Relatório de serviço no separador Fichas (cartão «Relatório Carro Patrulha», lista com pesquisa e editar), tipo de viatura por defeito, títulos no motivo, botão com a altura certa — v298.
- Relatório de serviço, afinações: sugestões clicáveis ao escrever, botão dividido ao lado de «Novo registo», NPP com o ano, legendas — v297.
- Relatório de serviço (Boletim de Serviço e Manutenção 1.º Escalão): começar no Início ou na Área Tática, condutor / viatura / km / rádios / lista de verificação (sugestões da última vez), ocorrências com um toque (hora de 5 em 5 min, GPS, terminar), policiamento de visibilidade sem horas em comum com as ocorrências, outras situações, abastecimento, lavagem, «Recebi a viatura» (apeado → auto), fim do turno com km, meios materiais e deficiências, PDF igual ao modelo com o nome do grupo data-hora (ex.: 100816DEZ26), páginas de continuação, relatórios anteriores e gestão de condutores / viaturas / rádios — v295; afinações (matrícula com traços, local com andar e lado, NUIPC / NPP, ver o PDF com «Voltar», meios materiais no início, botão ao lado de «Novo registo») — v296.
- Lista telefónica do COMETLIS: o administrador carrega o Excel no Painel (resumo do que muda, voltar à anterior, mensagem com o que fazer quando o Excel falha), os telemóveis atualizam sozinhos e pesquisam em Contactos úteis → 🚓 COMETLIS (abre por defeito), também sem internet — v291 / v292 / v293 / v294 (Ajuda e guia do administrador atualizados; «Retirar e apagar também a anterior»).
- Patrulha: locais fixos (em todos os mapas, aviso ao passar, «passou por X de N») e partilhar o resumo por mensagem — v290.
- Patrulha: simular percurso (pela ordem das horas, 10×/60×/300×, barra) e «a que horas passei aqui?» (tocar no mapa) — v289.
- Patrulha: intervalos sem gravação (tracejado no mapa, fora da distância, no resumo e no PDF, aviso ao voltar à SIP) — v288.
- Patrulha: modo bolso (ecrã preto com toques bloqueados, sai com 2 s de toque ou voltar), pergunta ao iniciar, botão na patrulha e no Início — v287.
- Patrulha e rota: patrulhas anteriores por data com pesquisa e filtros, retomar, auto / apeado, início e fim automáticos com o turno, exportar GPX / PDF, backup, tipos «Policiamento de Visibilidade» e «Verão Seguro», opções nas Definições — v286.
- Patrulha e rota (1.ª fase): percurso em tempo real no mapa, distância, tempo, pausar / terminar / apagar, marcar pontos com tipo, nota e morada, pausas de 10 min ou mais registadas, mapa no Início com opção nas Definições — v285.
- Área Tática: Datum 73 e Datum Lisboa, converter coordenadas escritas com rumo e distância, diagnóstico do GPS sem posição — v283.
- Soletrador: voz do telemóvel melhorada por defeito e vozes das duas línguas em cada alfabeto — v284.
- Área Tática (2.ª entrega): coordenadas em 7 formatos sem Internet, SMS de socorro, Ligar 112, SOS luz e som, contacto de emergência — v282.
- Soletrador com voz masculina gravada (inglês e português) — v280 / v281.
- Área Tática (1.ª entrega): bússola, lanterna com SOS, relógio / cronómetro / contagem decrescente, soletrador internacional e português — v278.
- Estatuto de vítima só em títulos de crime — v277.
- Botão «Guardar alterações do profissional» ao editar — v276.
- Testes automáticos (pasta `testes/`) e regras do projeto em `CLAUDE.md` — v275.
- 🗑️ Apagar em todas as listas do separador Fichas — v274.
- Número da atualização escondido aos utilizadores, com opção no Painel — v272 / v273.
- Aspeto Novo por defeito, ícone e previsão do tempo — v271.
- Início novo (caixa do turno, Para completar, atalhos), escala e turnos, contactos dos grupos e envio da escala, cores da app / cabeçalho / fundo — v268 a v270.
- Arquivo com caixas, caixa "Modelos, formulários e notificações", topo destacado — v263 a v267.
- Histórico novo (barras azul / verde, linha do tempo, filtros) — v265.
