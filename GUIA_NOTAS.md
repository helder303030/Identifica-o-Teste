# Apontamentos para o Guia de utilização da SIP

Lista de tudo o que o guia deve explicar: cada função, onde está, como funciona e o que fazer quando algo corre mal.
Vai sendo atualizada a cada versão. Quando o guia for escrito, sai daqui.

---

## Para os utilizadores

### Entrar e proteger a app
- **Entrar:** utilizador e palavra-passe criados pelo administrador. A conta fica associada a um só telemóvel.
- **Impressão digital / rosto:** ☰ Mais → Definições → Conta. Pede o dedo / rosto ao abrir.
- **Bloquear sem utilização:** escolhe o tempo sem tocar no ecrã até a app bloquear (o administrador pode impor um máximo).
- **Abrir sem pedir o dedo / palavra-passe:** durante X minutos depois de sair da app (Nunca, 1, 2, 5, 10 min; por defeito 2 min; máximo definido pelo administrador). Sair por causa da câmara, galeria ou partilha dá pelo menos 5 min.
- **🔒 Bloquear agora:** ☰ Mais → Bloquear agora. Bloqueia logo, sem esperar.
- **Telemóvel perdido / roubado:** avisar logo o administrador; ele bloqueia a conta e apaga os dados da app nesse telemóvel.
- **Esqueci-me da palavra-passe:** no ecrã de entrada, "Esqueci-me da palavra-passe / não consigo entrar" (envia email ao administrador).

### Termos de Utilização
- Aparecem ao abrir a app sempre que há uma versão nova (atual: 1.2 — ponto 7 com o modo só preencher por defeito e a recomendação de o usar quando não for preciso guardar). É preciso aceitar uma vez por versão.
- "Não aceito" permite sair da conta.
- Para reler: ☰ Mais → ⚖️ Termos e avisos legais.

### Primeiro passo: Dados profissionais
- **Onde:** ☰ Mais → Definições → 🪪 Dados profissionais.
- **Essenciais:** Instituição, Posto / Categoria, Nome, Matrícula, Local / Subunidade. Sem eles, os documentos saem com espaços em branco.
- **Também ajudam:** Comando, Destacamento / Divisão, Contacto da unidade, Cabeçalho da unidade de serviço (imagem). Na PSP: Letras do NUIPC.
- **Onde aparece o cabeçalho:** por baixo da imagem, caixas para escolher os documentos: Comprovativo do estatuto de vítima (ligado por defeito), Folha de suporte fotográfico (ligado), Notas em PDF (desligado), Ficha LTE (ligado). Novos documentos entram na lista (CAB_DESTINOS).
- **Cartão de assinatura pessoal (imagem):** logo abaixo do cabeçalho. Aparece no fim dos documentos escolhidos em "Onde aparece a assinatura" (para já só Notas em PDF, ligado por defeito; lista ASS_DESTINOS).
- **Sugestão (sem aviso):** matrícula e posto do superior hierárquico que acompanha a VD (cartão 🛡️ Violência Doméstica), usados na ficha RVD-1L.
- **Aviso:** se faltar algum dado do cartão, a app avisa ao abrir (no máximo uma vez por semana), com o botão "✏️ Preencher agora". No cartão aparece um "!" vermelho e a lista do que falta, O cartão pisca a azul (só fechado) e mostra o "!" até estar **tudo** preenchido: essenciais, Comando, Divisão, Contacto, Cabeçalho, Cartão de assinatura e (só PSP) Letras do NUIPC.

### Preencher uma ocorrência para os documentos saírem preenchidos (a desenvolver no guia)
- Explicar, para cada documento (estatuto de vítima, RVD-1L, Comunicação ACT, fichas, auto/relato em texto, folha fotográfica), **que campos do Registo usa** e **o que tem de estar preenchido** para sair completo.
- Ordem recomendada: Dados profissionais (uma vez) → Título da Ocorrência → local, data/hora, NUIPC/NPP → intervenientes com a qualidade certa → documentos de cada interveniente → gravar.
- Mostrar um exemplo completo, passo a passo, com dados inventados.
- (Fazer o levantamento campo a campo no código antes de escrever esta parte.)
- **Já existe na app:** em 📋 Fichas, cada ficha tem "💡 Como fazer para sair já preenchida" com os passos (RVD-1L, LTE, Estatuto, ACT, Suporte fotográfico) e a indicação de que também se pode preencher à parte. Usar esses textos como base. O passo 1 mostra "✅ Preenchido" ou "⚠️ Falta: …" (na RVD-1L conta também o superior hierárquico; na Folha, o cabeçalho). A LTE tem "Não esquecer": conhecimento aos pais / EE, termo de entrega do menor, ficha de sinalização CPCJ (CPCJ da área de residência do suspeito).

### Notas
- Separador 📝 Notas: "🔍 Pesquisar nas notas…" procura no título, no texto, na ocorrência associada e na data (sem ligar a acentos).

### Fichas: ver os documentos feitos
- Em 📋 Fichas → escolher a ficha → lista das gravadas. Cada uma tem 👁️ (ver) e ✏️ (editar).
- Tocar na ficha abre a visualização (as que estão incompletas / por acabar abrem para editar).
- Na visualização: ✏️ Editar · 📤 Partilhar · 📄 Gerar PDF. A RVD-1L e a ACT aparecem sobre o modelo oficial, como no PDF.

### Registo
- **Título da Ocorrência e Qualidade:** obrigatórios por defeito (marcados com *). Sem eles não grava; o botão "Ir para o campo" leva lá.
- **Tipo de interveniente:** Pessoa · Empresa · Veículo · Animal (botões no topo).
- **Associar outro interveniente:** grelha Pessoa · Empresa · Veículo · 🚑 Meio · Animal, para juntar vários na mesma ocorrência. "Meio" = meio de socorro (bombeiros / INEM / médicos), abre o separador Meios; pisca até haver um meio associado nos títulos: Acidente de Trabalho, Abertura de Porta com Socorro, Condução ao Hospital / Morgue, Incêndio, Suicídio, Tentativa de Suicídio, Homicídio (lista TITULOS_COM_MEIO).
- **Veículo vs. Viatura do Interveniente:**
  - *Veículo* (interveniente): o próprio veículo é o objeto da ocorrência (ex.: furtado, abandonado, danificado).
  - *🚗 Viatura do Interveniente*: viatura de que a pessoa é proprietária / que conduz. Em modo Empresa: viatura da empresa (ex.: carrinha de serviço).
- **Por acabar:** registos a meio ficam guardados; botão com contador junto ao título. Apagados sozinhos ao fim de 7 dias.
- **Aviso de vários intervenientes:** ao gravar, mostra todos os intervenientes da ocorrência e o que falta a cada um (estatuto de vítima, RVD-1L, Comunicação ACT), com botões para preencher já ou "Terminar a gravação / preencher depois no Histórico".
- **Gravar áudio / Ditar ao vivo:** gravar guarda o som no telemóvel; ditar escreve enquanto se fala (precisa de internet e do reconhecimento de voz).
- **Receber de outro utilizador:** botão "📥 Receber de Outro Utilizador" (código QR ou ficheiro protegido).

### Modo só preencher
- **O que é:** um modo à parte, como o modo de avião. Ligado, a app funciona igual, mas tudo o que se grava é apagado do telemóvel ao fim do tempo escolhido. Desligado, nada muda.
- **Onde:** ☰ Mais → Definições → caixa laranja "📝 Modo só preencher" (interruptor + "Apagar ao fim de").
- **Tempo:** de 15 min até ao máximo do administrador (por defeito 2 h). Conta a partir do momento em que se grava.
- **Com o modo ligado:**
  - faixa laranja no topo do Registo e botão Gravar laranja; a faixa diz que se pode ligar / desligar nas Definições (não aparece se o administrador tiver posto Obrigatório);
  - no Histórico, etiqueta "🟠 SÓ PREENCHER" e "⏳ apagado automaticamente dentro de…";
  - botão "🧹 Terminar e apagar agora" na faixa laranja.
- **O que é apagado:** registos, estatutos, folhas de suporte, fotografias, áudio e "Por acabar" feitos com o modo ligado. Os registos de antes de ligar o modo nunca são tocados.
- **Não abrange:** Notas, cópias de segurança já feitas, e o "Por acabar" que estiver aberto no ecrã nesse momento.
- **Uma ocorrência inteira** é apagada ao mesmo tempo (os intervenientes juntos ficam com o prazo do primeiro).

### Apagar registos antigos (prazo em dias)
- **Onde:** ☰ Mais → Definições → "🗑️ Apagar os meus registos antigos" e "Apagar registos com mais de".
- Só aparece se o administrador escolher "Opcional" ou "Obrigatório".
- **Opcional:** vem ligado com os dias do administrador; pode desligar ou escolher menos dias.
- **Obrigatório:** não pode desligar; só pode escolher menos dias.
- Conta pela data da ocorrência. Avisa 7 dias antes para fazer backup.
- Se o novo prazo fizer apagar registos já existentes, a app diz quantos e pede confirmação.

### Serviços externos
- **Onde:** ☰ Mais → Definições → "🔌 Serviços externos".
- Dados de empresas · Tradução automática · Pesquisa de moradas · Reconhecimento de voz.
- Só são usados quando se toca no botão respetivo. Desligado: nada é enviado e os campos preenchem-se à mão.
- Só aparecem se o administrador permitir, e só os que deixou ligados. Cada um pode desligar para si.
- **Com um serviço desligado:** o botão fica mais claro e ao tocar aparece "🔌 … desligado" com o motivo. No GPS ficam só as coordenadas. Na conversa traduzida aparece só o texto do que foi dito.

### Aspeto da aplicação
- ☰ Mais → Definições → A minha conta → "🎨 Aspeto da aplicação": **Clássico** (como sempre foi, por defeito) ou **Novo** (ícones de traço, cartões mais limpos, títulos em letra normal). Só muda o aspeto; os dados e o funcionamento ficam iguais. A escolha fica só neste telemóvel.
- **Regra do administrador** (Admin → "Aspeto da aplicação"): *Os dois, começa no Clássico* (por defeito), *Os dois, começa no Novo* (cada utilizador pode escolher; quem ainda não escolheu fica no indicado), *Só Clássico* ou *Só Novo* (todos ficam nesse aspeto; a escolha aparece bloqueada com "Definido pelo administrador"). Chega aos utilizadores na próxima vez que abrirem a app com internet.
- **Modo noturno no aspeto Novo**: fundo escuro uniforme, botões principais com as suas cores e sem sombras claras. No Clássico o modo noturno fica como sempre foi.
- No aspeto **Novo** aparecem mais duas opções (logo abaixo):
  - **Barra de separadores**: *Em baixo* (por defeito, mais fácil de chegar com o polegar) ou *Em cima*.
  - **Primeiro ecrã ao abrir a app**: *Início* (por defeito, página com o resumo) ou *Registo* (abre logo o formulário).
- **Página Início** (só no aspeto Novo): saudação e data; avisos (dados profissionais em falta, modo só preencher); botão grande **Novo registo** (ou **Continuar o registo** se houver um a meio); atalhos para Fichas, Criar apontamento, Folha de fotos e Receber de outro utilizador; lista "Por acabar" e "Últimos registos" (toque para abrir no Histórico).
- Os ícones da barra têm sempre a cor do seu separador (mais suave quando fechado; o aberto fica com fundo destacado e nome a negrito).
- Cada separador tem a sua cor (Início azul-escuro, Registo azul, Meios vermelho, Fichas verde-água, Notas âmbar, Histórico violeta, Mais cinzento).
- **Definições** (só no aspeto Novo): os quadros aparecem numa lista agrupada (Conta, Documentos, Registo, Dados), cada um com ícone de cor, título curto e uma linha a explicar o que tem. O conteúdo de cada quadro é o mesmo.
- **Registo** (só no aspeto Novo): cada quadro tem um número de passo (1, 2, 3…) no canto. Os quadros que não aparecem (por exemplo os de animal quando é uma pessoa) não contam, por isso a numeração é sempre seguida. O número tem cor: **azul** = quadro ainda vazio; **verde ✓** = com dados e nada obrigatório em falta; **vermelho !** = começado mas falta algo obrigatório nesse quadro.

### Definições (cartões com botão Gravar)
- Cabeçalho, Dados profissionais, Violência doméstica, Local da ocorrência por defeito: grava sozinho, mas tem "💾 Gravar" (fica verde "Gravar alterações" quando há mudanças); ao gravar, o cartão fecha.

---

## Para o administrador (Painel → Aplicação)

- **Campos obrigatórios no Registo:** ligar / desligar Título da Ocorrência e Qualidade.
- **Bloquear por inatividade:** tempo máximo sem tocar no ecrã.
- **Abrir sem pedir o dedo / palavra-passe (máximo):** Nunca, 1, 2, 5, 10 min (por defeito 5).
- **Apagar registos antigos automaticamente:** Desligado / Opcional / Obrigatório + número de dias (máximo para os utilizadores). Em "Contas" pode dar uma regra própria a cada pessoa.
- **Modo só preencher:** Desligado / Opcional, começa desligado / Opcional, começa ligado / Obrigatório + tempo máximo (15 min a 24 h).
- **Serviços externos — 👁️ Mostrar estas opções aos utilizadores:** ligado, os utilizadores veem os serviços nas Definições e podem desligá-los para si; desligado, não aparecem e vale só a escolha do administrador.
- **Serviços externos:** NIF.pt, Google Tradutor, Pesquisa de moradas (OpenStreetMap), Reconhecimento de voz (Google / Apple). Desligar não apaga as chaves; ao voltar a ligar funciona logo. No NIF.pt e no Tradutor o servidor também recusa enquanto estiverem desligados.
- **Chaves do NIF.pt e do Google Tradutor:** guardadas no servidor (nunca vão para os telemóveis). "Remover a chave" apaga-a de vez; para desligar temporariamente, usar o interruptor dos Serviços externos.
- **As regras chegam aos utilizadores** na próxima vez que abrirem a app com internet.

---

## Ligações e serviços (onde vai cada coisa)

| Função | Serviço | O que é enviado |
|---|---|---|
| Dados de empresa pelo NIPC | NIF.pt (através do servidor da app) | NIPC |
| Conversa traduzida | Google Cloud Translation (através do servidor da app) | Frases a traduzir |
| Morada pelo GPS / código postal | OpenStreetMap (Nominatim) | Coordenadas ou morada escrita |
| Ditar ao vivo / ditado / voz na conversa | Reconhecimento de voz do telemóvel (Google ou Apple) | Voz |
| Consultas externas | SICAE, Racius, ASF, SIAC, Queixa Eletrónica (abrem no navegador) | O que se pesquisar lá |
| Servidor da app | Google Firebase (funções em europe-west1) | Contas, regras do administrador, cópia de recuperação da chave |

---

## Resolver problemas (a completar)
- **Não vejo uma opção nova do administrador:** fechar e voltar a abrir a app com internet.
- **A app pede outra vez os Termos:** saiu uma versão nova; ler e aceitar.
- **Um registo desapareceu:** ver se tinha a etiqueta "🟠 SÓ PREENCHER" ou se passou o prazo de apagar registos antigos.
- **"🔌 … desligado":** o serviço foi desligado pelo administrador ou nas Definições → Serviços externos.

### Apólice pela ASF (preenchimento automático)
- No quadro da Viatura, o botão **ASF** copia a matrícula e abre o site da ASF. Se copiar lá o número da apólice e voltar à app (até 15 min depois), a apólice é preenchida sozinha no campo "N.º de Apólice" e aparece o aviso "✅ Apólice X preenchida".
- Os zeros à esquerda são retirados (ex.: 000123456 → 123456). O mesmo acontece se escrever ou colar a apólice à mão.
- Se já houver outra apólice escrita, não é alterada (aparece um aviso com as duas).
- O telemóvel tem de deixar a app ler o que foi copiado (no Android pode pedir autorização da primeira vez; no iPhone pode não funcionar sozinho — nesse caso cole à mão).

### Cabeçalho da aplicação — pré-visualização
- Definições → Cabeçalho (no aspeto Novo chama-se "Cabeçalho da aplicação"): enquanto escreve numa das 3 caixas, aparece no topo do ecrã uma pré-visualização flutuante do cabeçalho, que se atualiza a cada letra. Desaparece ao sair da caixa. Funciona nos dois aspetos.

### Campos extra — onde aparecem
- Por defeito, os campos extra aparecem no quadro próprio **"Campos Extra"**, no Registo, depois dos Contactos e antes da Viatura (está escrito como nota nas Definições).
- Ao criar (Adicionar Campo Extra) ou depois (Gerir campos e caixas) pode escolher **"Onde aparece"**: no quadro Campos Extra (por defeito), ou no fim do Local da Ocorrência, da Identificação, da Morada, dos Contactos, da Viatura ou das Observações (só pessoas). Um esquema dos quadros do Registo mostra em destaque onde o campo vai ficar.
- Setas ⬆️ ⬇️ mudam a ordem entre os campos extra. O que se escreve é gravado e sai nos documentos como antes; só muda o sítio da caixa.
- Se o quadro escolhido não aparecer para aquele tipo de interveniente (ex.: Viatura num animal), o campo também não aparece.

### Repor ordem por uso
- Definições → Cópia de segurança e manutenção: as caixas de seleção mostram primeiro as opções mais usadas. "Repor ordem por uso" põe o contador a zero (volta à ordem alfabética) e a app volta a aprender. Não apaga registos nem opções. Há uma nota a explicar por baixo do botão.

### Gerir campos e caixas (novo formato)
- Os campos estão agrupados pelos quadros do Registo (Ocorrência, Identificação, Naturalidade e Morada, Contactos, Campos Extra, Viatura, Observações). Cada grupo mostra quantos campos tem e quantos estão ocultos.
- Uma linha por campo: interruptor para mostrar/esconder e ✏️ para mudar o nome (e o tamanho, só nas caixas de texto grandes: Pequena / Média / Grande).
- 🔍 Procurar campo; ↺ Repor original em cada campo e ↺ Repor todos os campos originais (os campos extra não mudam).
- Campos protegidos (🔒, não se podem esconder): Título da Ocorrência, Qualidade e Nome — estão ligados às regras das fichas e à identificação do registo. Se algum estava escondido, volta a aparecer.
- Os campos extra aparecem no grupo do sítio onde estão no Registo (etiqueta "extra"); no ✏️ têm também as opções, "Onde aparece" com o esquema, a ordem ⬆️ ⬇️ e Remover.

### Criar apontamento
- O botão "Nova nota" passou a chamar-se **"➕ Criar apontamento"** (separador Notas, atalho da página Início e menu ⋯ do Histórico), nos dois aspetos. Evita confusão com "documentos" (fichas, PDFs, tipo de documento).
- **Fichas no aspeto Novo**: os quadrados das fichas são iguais aos do Clássico (com cor e emoji), a pedido.

### Por acabar ligado à ocorrência
- Na lista 📝 Por acabar (e na página Início), um interveniente que ficou a meio numa ocorrência já com registos gravados mostra a etiqueta **🔗 "3.º interveniente de Furto — 06/12/2026 (2 já gravados)"**; os outros mostram **"Registo individual"**. Ao gravar, juntam-se à ocorrência.
- No Histórico, o cartão da ocorrência mostra a faixa **"📝 1 interveniente por acabar: Nome (Qualidade) — Continuar"**.
- Se os registos da ocorrência forem apagados, o que está por acabar passa a "Registo individual".

## Ajuda e perguntas frequentes (v231)
- ☰ Mais → **❓ Ajuda e perguntas frequentes**: perguntas frequentes, guia por temas e caixa de pesquisa por palavras (destaca o que encontrou). Funciona sem internet.
- A parte **Administrador** só aparece a quem é administrador.
- Aspeto Novo: as 4 caixas de atalho da página Início têm cor própria (igual à cor do separador).
- **Dados profissionais (v232):** o aviso do Início tem o botão **Mais tarde**, que o esconde durante 4 dias. O ! vermelho nas Definições continua. A janela de aviso ao abrir a app passou de 7 em 7 para 4 em 4 dias.

## Arquivo (v233)
- ☰ Mais → **🗄️ Arquivo**: guarda emails (texto colado), PDFs, fotografias e outros ficheiros por **pastas** e **data**, com pesquisa (título, texto, pasta, data, palavras-chave).
- **Colar texto / email**: o "Assunto:" passa a título, a data do email ("Enviado:/Data:") passa a data e a **pasta é sugerida automaticamente** pelas palavras do assunto/texto (e aprende com os títulos já arquivados). O utilizador confirma sempre. O texto é guardado como texto; o PDF é gerado quando se pede (Guardar PDF / Partilhar).
- **Importar ficheiro**: um ou vários (máx. 40 MB cada); o nome do ficheiro passa a título e também serve para sugerir a pasta.
- 30 pastas iniciais (lista do utilizador); criar, mudar o nome e apagar (só vazias).
- Encriptado com a mesma chave dos registos; só neste telemóvel. Espaço ocupado mostrado no topo; aviso quando falta espaço.
- **Cópia do Arquivo** separada do backup dos registos (protegida com a palavra-passe quando os registos estão protegidos). Importar junta e não apaga nada (também funciona pelo Importar Backup normal).
- **Admin**: "🗄️ Arquivo" liga/desliga **novos** documentos (config/geral `arquivoNovos`). Desligado, o que já está guardado continua disponível (ver, pesquisar, partilhar, exportar, apagar). O item do menu só desaparece se o Arquivo estiver vazio.
- O apagar remoto pelo administrador também apaga o Arquivo (mesma base de dados).
- **Partilhar → SIP (v234, Android):** o manifest tem `share_target` (POST multipart para `./partilhar`). O sw.js recebe, guarda por instantes na cache `sip-partilha` e abre `index.html?partilha=1`; a app (depois de desbloqueada) lê, **apaga logo a cache** e abre o Arquivo já preenchido (texto ou ficheiros), com pasta sugerida. Para o SIP aparecer na lista de partilha pode ser preciso reinstalar a app uma vez. No iPhone não existe.
- **Por acabar com título mudado (v235):** a etiqueta 🔗 numera os vários por acabar da mesma ocorrência (3.º, 4.º…) e, se o título do por acabar for diferente do da ocorrência, fica laranja com "⚠️ este tem o título «X»". Ao gravar, a app pergunta: mudar a ocorrência toda para o novo título / gravar à parte como ocorrência nova / repor o título da ocorrência (não grava). Vale também para quem muda o título ao acrescentar um interveniente.
- **Botão voltar do telemóvel (v236):** já não sai da app. Recua um passo: fecha a janela aberta (com o botão de fechar dela, por isso mantém os avisos de "sair sem gravar") → fecha o quadro aberto nas Definições → sai da ficha (separador Fichas) ou da pasta (Arquivo) → volta ao separador anterior → ecrã inicial (Início no Novo, Registo no Clássico). No ecrã inicial: "Toque outra vez em voltar para sair da app". Ecrãs de entrada/bloqueio e janelas obrigatórias (ex.: aceitar termos) não fecham.
- **Histórico no aspeto Novo (v237):** o HTML do Clássico é gerado igual e depois rearrumado (`historicoNovo`), por isso todos os botões e funções são os mesmos. Ocorrência: cabeçalho azul "OCORRÊNCIA", uma linha por interveniente (círculo colorido pela qualidade, Doc/Partilhar/⋮ pequenos em cada linha), fichas como etiquetas (as por fazer piscam; estatuto só aparece depois de feito), folhas/notas/estatutos da ocorrência no topo, "➕ Interveniente · Doc · Partilhar · ⋮" da ocorrência no fundo. Registos individuais com barra lilás "REGISTO INDIVIDUAL · título" (meios: vermelha). Pesquisa sempre visível no topo e botão 📅 para as datas; separadores por dia. Clássico sem alterações.
- **Título trancado e dados comuns da ocorrência (v238):** quando o formulário está ligado a uma ocorrência que já tem intervenientes gravados, o campo do título é substituído por "🔒 título · Ocorrência de … com N intervenientes gravados" e o título é forçado ao da ocorrência (também nos por acabar antigos com título diferente). NUIPC, NPP, data e hora: não ficam trancados; se estiverem vazios vêm dos já gravados, e ao gravar o que estiver preenchido passa para todos os intervenientes da ocorrência (aviso "🔗 NUIPC … aplicados a todos"). Vale também para editar pelo Histórico. Detenção fica de cada pessoa.
- **Início "Para completar" (v239, só aspeto Novo):** quando há por acabar, o botão grande "Novo registo" dá lugar a um quadro com os por acabar (até 5, com "Ver todos"). Toca-se num para o selecionar (o mais recente já vem selecionado) e depois **Continuar registo** ou **Novo registo**. "Novo registo" guarda o que estiver no formulário em Por acabar e começa limpo. Sem por acabar, fica o botão "Novo registo" de sempre. O Clássico não muda (entra direto no Registo, com o botão Por acabar).
- **Título trancado também com intervenientes em Por acabar (v240, os dois aspetos):** se ainda nenhum interveniente da ocorrência foi gravado mas há outros dela em 📝 Por acabar, o título fica o desses (o mais antigo) e não se muda.
- **Ver a ocorrência completa (v240, os dois aspetos):** Histórico → ⋮ da ocorrência → "👁️ Ver a ocorrência completa". Mostra título, NUIPC, NPP, data/hora e local, folhas, apontamentos e estatutos, e cada interveniente aberto (dados, fichas feitas, fotografias). Só leitura: para mudar, "✏️ Editar" abre esse interveniente no Registo (NUIPC, NPP, data e hora passam para todos ao gravar).
- **Interveniente com fichas numa ocorrência de outro tipo (v241, os dois aspetos):** tipos que correspondem: VD com VD, acidente de trabalho com acidente de trabalho; os outros só com o mesmo título. Ao associar no Histórico (⋮ → Associar) um interveniente com fichas (RVD-1L, LTE, ACT) a uma ocorrência de outro tipo, a app pergunta; se confirmar, o interveniente passa ao título da ocorrência e as fichas saem dele e ficam em 📋 Fichas, à parte (a LTE à parte só se vê, gera PDF e apaga). No Registo (continuar um Por acabar ligado a uma ocorrência de outro tipo, com fichas), pergunta: passar e separar as fichas, ou não trocar e ficar como ocorrência à parte. Sem fichas, o título passa simplesmente ao da ocorrência (o estatuto de vítima não é afetado).
- **Botão "Ver ocorrência" à vista (v242):** no Histórico, ao lado de "➕ Adicionar interveniente" (Clássico: "👁️ Ver tudo"; Novo: "👁️ Ver ocorrência", na linha de baixo com Doc / Partilhar / ⋮ por baixo). Continua também no ⋮.
- **Interveniente principal e dados da ocorrência trancados (v243, os dois aspetos):** o primeiro interveniente gravado da ocorrência (o mais antigo) é o principal: dá o título, a data, a hora e o local a todos os seguintes (pessoas, empresas, veículos e animais). Com o interruptor do Administrador "🔒 Dados da ocorrência iguais para todos" ligado (vem ligado; guarda `trancarOcorrencia` e `sip_tranca_oco`), o cartão Local da Ocorrência dos seguintes fica fechado, com um quadro 🔒 "📅 data · hora / 📍 local", e os valores são os do principal. Para corrigir, edita-se o principal (aí não está trancado) e, ao gravar, data, hora e local passam para todos. Desligado: como antes. O título fica sempre trancado; o NUIPC e o NPP podem ser postos em qualquer um e passam para todos.
- **Interveniente por completar numa ocorrência: 3 caminhos (v244, os dois aspetos):** acabar (fica na ocorrência), descartar (🗑️) ou **desassociar**: botão "✂️ Desassociar desta ocorrência" no quadro 🔒 do título (Registo) e "✂️ Desassociar" em cada por acabar ligado a uma ocorrência já com gravados. Ao desassociar, sai com os dados da ocorrência (título, data, hora, local, NUIPC, NPP; num por acabar que não está no formulário, são copiados do principal) e, como fica sozinho, já se podem alterar.
- **Correção Início "Para completar" (v245):** "Continuar registo" não fazia nada quando o escolhido já era o que estava no formulário; agora abre o Registo onde parou. Tocar outra vez no item tira a seleção ("Continuar registo" fica esbatido e pede para escolher).
- **Por completar gerido no Início (v246, só aspeto Novo):** a lista "Para completar" mostra todos os por acabar (registos, fichas, profissional e folha de suporte; "Ver todos" / "Mostrar menos" abre ali mesmo). Toca-se num para o escolher e aparecem as ações dele: **Continuar registo**, **✂️ Desassociar da ocorrência** (só os ligados a uma ocorrência com gravados; fica na lista, sozinho, com os dados da ocorrência) e **🗑️ Eliminar** (pergunta e sai da lista). **Novo registo** sempre à vista. No Registo, o botão "Por acabar" passa a "📝 Tem N por completar · ver no Início ›" e leva ao Início (a caixa já não abre sozinha). O Clássico fica como estava.
- **Associar e desassociar registos gravados (v247, os dois aspetos):** ao associar um registo independente a outro (Histórico → ⋮ → Associar), o que recebe fica **principal** (`principalOco`) e o associado assume os dados da ocorrência dele (título, data, hora, local; NUIPC e NPP se a ocorrência os tiver). Antes, os dados que o associado tinha ficam guardados (`dadosAntesAssoc`, com as fichas que foram separadas). Ao desassociar (Histórico ou "✂️ Desassociar" a editar), volta exatamente ao que tinha: título, data, hora, local, NUIPC e NPP (se não tinha NUIPC, fica sem) e as fichas separadas voltam a ele, se ainda estiverem em 📋 Fichas e não tiverem sido usadas noutra pessoa. Se a ocorrência fica só com um, esse também volta aos seus dados. Quem foi criado já dentro da ocorrência sai com os dados dela.
- **Início sem pré-seleção (v248, aspeto Novo):** ao entrar (ou ao sair da app e voltar) nenhum "Para completar" vem escolhido; "Continuar registo" fica esbatido e as ações (Desassociar / Eliminar) só aparecem depois de tocar num.
- **Mínimo para ficar em Por acabar (v249, os dois aspetos):** um registo só fica guardado em 📝 Por acabar se tiver o título da ocorrência, a qualidade e o nome (veículo: título e matrícula; animal: título e nome ou chip). Sem isso não é guardado (e um que já estava guardado sai, se lhe tirarem um destes campos). Ao trocar ou limpar o formulário com dados mas sem o mínimo, aparece o aviso "Não ficou em Por acabar…". As edições de registos já gravados ficam sempre. Os por acabar que já existiam não são apagados.
- **Termos 1.3 (v250):** ponto 7 (Utilização recomendada) passa a recomendar que não se fotografem nem guardem na app documentos pessoais (cartão de cidadão, passaporte, carta de condução, título de residência, documentos bancários ou de saúde), nomeadamente no Arquivo; a fotografia usada só para ler os dados de um interveniente não deve ser conservada além do necessário. Ponto 4 passa a incluir os documentos do Arquivo. Todos voltam a aceitar.
- **Registo começa limpo ao abrir a app (v251, os dois aspetos):** os dados da ocorrência que ficavam guardados à parte (título, qualidade, data, hora, local, NUIPC…) já não voltam sozinhos ao formulário ao reabrir a app; por isso o Início deixa de mostrar "Continuar o registo" para um registo sem o mínimo. O que estava a meio só volta pelo 📝 Por acabar (se tinha título, qualidade e nome). O local padrão continua a ser posto.
- **"Limpar Registo" (v252, só aspeto Novo):** o botão "Limpar tudo" do Registo passa a chamar-se "Limpar Registo" (e a janela de confirmação também). No Clássico continua "Limpar tudo".
- **Arestas das ocorrências agrupadas (v253, os dois aspetos):**
  - Editar e gravar um interveniente já não apaga as marcas internas: o principal continua principal e o associado guarda os dados de antes (o Desassociar continua a repô-los).
  - Ao gravar, a app confirma no fim o título da ocorrência e, com 🔒 ligado, a data, a hora e o local do principal (mesmo que o ecrã ainda não tenha atualizado).
  - Com 🔒 desligado, a data e a hora de um interveniente já não passam para os outros (só o NUIPC e o NPP passam sempre).
  - "+ Interveniente" (associar outro) também passa logo o NUIPC/NPP a todos e diz isso no aviso.
  - "Título diferente da ocorrência": saiu "Mudar a ocorrência toda". Fica "Ficar em «título»" e "Gravar à parte" (ao editar: "Desassociar desta ocorrência").
  - Violência Doméstica, um só suspeito: ao gravar, ao editar (testemunha → suspeito) ou ao associar pelo Histórico um 2.º suspeito, a app não deixa e propõe gravar à parte / desassociar. Ao receber de outro utilizador avisa que ficaram 2 suspeitos.
  - Receber de outro utilizador para uma ocorrência de outro tipo: as fichas (RVD-1L, LTE, ACT) vão para 📋 Fichas, à parte. Já não vêm as marcas internas do telemóvel de quem enviou.
  - Avisos corrigidos: "Limpar" sem o mínimo já não diz que guardou (só oferece Cancelar / Apagar de vez e explica o que falta); "Muitos por acabar" no Novo aponta para o Início; o aviso do mínimo diz o que falta conforme o tipo (veículo: matrícula; animal: nome ou chip); ficha gravada sem pessoa: "Histórico e 📋 Fichas".
  - Ajuda e Perguntas frequentes atualizadas com as regras (principal, título fixo, NUIPC/NPP, associar/desassociar, fichas noutro tipo, um suspeito em VD, mínimo do Por acabar).
- **Fichas (v254):** RVD-1L da 2.ª vítima do mesmo denunciado já traz o sexo do denunciado da 1.ª ficha. Ao gravar uma RVD com mais de 10 N/A+S/I, o aviso lembra que a reavaliação é o mais rapidamente possível (não 30 dias). ACT "Nova, em branco" (Ferramentas): a frase passa a dizer que fica gravada em 📋 Fichas (antes dizia que não ficava).
- **ACT e botão de gravar (v255, os dois aspetos):** ACT: sem meio com hospital, "Denominação do hospital" vem "Não aplicável"; o período de hospitalização vem "Desconhecido". O "Especifique" do participante só se escreve com "Outro" (fica bloqueado nas outras opções e o texto apaga-se ao mudar); no PDF só sai com "Outro". Deixou de vir "Empresa" escrito aí sozinho. Registo: a editar um registo gravado, o botão diz "Gravar alterações da identificação" (e a faixa de edição também); volta a "Gravar Identificação" ao gravar ou cancelar.
- **RVD-1L, Nº de vítimas (v256):** o PDF conta todas as vítimas / lesados da ocorrência de VD (mesmo sem ficha feita) e mostra os dados de identificação delas nos quadros Vítima Nº2/Nº3 (mais de 3: "Outra(s) vítima(s)"). É calculado sempre que se gera o PDF. Ao gravar ou associar uma nova vítima numa ocorrência em que outra já tem RVD, o aviso lembra de gerar de novo o PDF dessa ficha se já foi entregue.
- **Editar sem alterar (v257, os dois aspetos):** abrir um registo gravado para editar e sair sem mudar nada já não deixa uma cópia em "Para completar" (o registo continua só no Histórico). Só fica em "Para completar" se alguma coisa foi alterada e não gravada; se a alteração for desfeita, sai de lá sozinho.
- **RVD-1L, aviso de vítimas sem ficha (v258):** ao gerar o PDF (na ficha ou em 📋 Fichas), se outra vítima da ocorrência ainda não tem ficha RVD-1L, a app avisa que o sexo e a relação com o denunciado dela saem em branco, com "Gerar assim" ou "Voltar". Depois de feita a ficha dessa vítima, o PDF gerado de novo já sai preenchido sozinho.
- **Para completar só com registos novos (v259, os dois aspetos):** um registo já gravado nunca aparece em "Para completar". Se tiver alterações por gravar, aparece no próprio cartão do Histórico a marca "✏️ Alterações por gravar" (ou "Em edição…") com Continuar e Descartar (o registo gravado fica como estava). Abrir para editar um registo com alterações por gravar repõe essas alterações. Vale para pessoas, empresas, veículos, animais e profissionais. Profissional alterado e depois desfeito já sai sozinho. Ajuda atualizada.
- **Cabeçalho da ocorrência, fase 1 (v260, os dois aspetos):** numa ocorrência com vários intervenientes, título, NUIPC, NPP, data, hora e local são da ocorrência e iguais para todos. No Registo, ao acrescentar ou editar um interveniente dessa ocorrência, as caixas do título, NUIPC/NPP e local não aparecem: no lugar delas há um retângulo 🔒 só de leitura (título; NUIPC e NPP; data e hora; local completo) com "Desassociar desta ocorrência". Mudam-se só em "✏️ Dados da ocorrência" (no topo da ocorrência no Histórico e em Ver ocorrência) e passam para todos (profissionais: título, NUIPC, NPP e local). Mudar o tipo de ocorrência com fichas de outro tipo avisa e passa essas fichas para 📋 Fichas. Associar pelo Histórico: assume o cabeçalho todo (NUIPC e NPP incluídos); desassociar volta aos dados que tinha (ou, se foi criado dentro da ocorrência, fica com os da ocorrência). Deixou de haver "principal" visível e a opção do administrador "🔒 Dados da ocorrência iguais para todos" (agora é sempre assim). Ajuda atualizada.
- **Cabeçalho da ocorrência, fase 2 (v261, os dois aspetos):** a edição abre no lápis ✏️ junto ao título da ocorrência (Histórico e Ver ocorrência), sem frase. Na janela, as caixas ficam a vermelho por preencher e a verde preenchidas. Até 4 locais por ocorrência, cada um com breve descrição opcional (separadores Local 1…4, ➕ Acrescentar local, ⬆️ Passar a Local 1, 🗑️ Apagar este local). O Local 1 é o que vai para os formulários oficiais; os outros aparecem no retângulo do Registo, em Ver ocorrência, no Histórico ("+1 local") e nos documentos de texto. Os locais passam para todos os intervenientes, para quem é associado, e são guardados/repostos ao desassociar.
- **Arquivo por caixas (v262, os dois aspetos):** o Arquivo abre com "Últimos guardados" e as caixas ✉️ Emails (as pastas que já existiam), 📄 Documentos, 🗂️ Ocorrências e ➕ Nova caixa (nome e ícone; renomear, e apagar só quando vazia). Dentro de cada caixa há pastas; ↔️ muda uma pasta de caixa. Ocorrências é uma vista do Histórico, não uma cópia: títulos com contagem, depois os registos por mês; tocar abre Ver ocorrência ou o registo. A pesquisa procura nos dois, com os resultados em "📁 No Arquivo" e "🗂️ Nas ocorrências". A escolha da pasta no documento aparece agrupada por caixa. A cópia do Arquivo leva as caixas.
- **Caixa Modelos (v263):** nova caixa padrão 📝 Modelos, formulários e notificações (também aparece em quem já tinha o Arquivo). A pasta "Modelos de comunicação" passa para lá, salvo se o utilizador já a tiver mudado de caixa.
- **Confirmação por cima (v264):** a janela de confirmar (ex.: 🗑️ Apagar este local nos Dados da ocorrência) passa a aparecer sempre por cima da janela aberta; antes ficava escondida por trás.
- **Histórico novo (v265, só aspeto Novo):** filtros rápidos (Todos, Ocorrências, Individuais, ⚠️ Pendentes); linha do tempo com a hora pequena à esquerda; ocorrências com a barra azul (📍 antes da morada, NUIPC/NPP, ✏️) e individuais com barra verde clara (meios de socorro em vermelho claro). Quadrado branco 📋 "Ver tudo" (👤 "Ver" nos individuais) com olho, abre Ver ocorrência (também para um só registo). Botões só ao tocar: na barra ➕ Interveniente, 📄, 🔗 e ⋮; no interveniente os detalhes e 👁️, 📄, 🔗. O ⋮ fica sempre à frente de cada interveniente. Um aberto de cada vez, e continua aberto quando a lista se atualiza. Fichas por preencher em etiqueta pequena a piscar ("ACT por preencher"). Avisos de por acabar, alterações por gravar e apagar automático mantêm-se. O Clássico fica igual.
- **Arquivo mais claro (v266):** "Últimos guardados" numa caixa amarela, recolhida por defeito, com seta para abrir/fechar (lembra a escolha). O botão de voltar passa a uma barra vermelha bem visível: "‹ Voltar às caixas", "‹ Voltar a ✉️ Emails", "‹ Voltar a Ocorrências".
- **Arquivo, ajustes (v267):** o topo (título, explicação, Colar/Importar e pesquisa) fica numa caixa lilás no aspeto Novo; o botão de voltar fica mais discreto (etiqueta vermelha clara); mais ícones para escolher nas caixas novas.
- **Início novo, escala e cor da app (v268, só aspeto Novo):** caixa do turno com saudação, data e estado (em serviço com barra e tempo em falta / próximo turno / de folga / fora de serviço), números do turno ou de hoje e 7 dias, «por tratar» destacado; etiqueta tocável para troca ou serviço extra só nesse dia; botão «📅 Ver escala» (dia a dia, grupos por ordem de serviço e tabela de 10 dias para a frente e para trás). Definições → Serviço → «Escala e turnos» (8 h 6/4, 12 h, segunda a sexta; letras/números/nomes; acrescentar e tirar grupos; data de referência única; o meu grupo; exemplos de calibração). Cartão amarelo «Para completar» com seta para continuar, Eliminar só depois de tocar na linha e «Selecionar» para apagar vários. 5 ícones redondos (Fichas, Apontar, Fotos, Receber, Contactos → Contactos úteis). Últimos registos: só 2, com barra verde (individual) ou azul (ocorrência). Definições → «🎨 Cor da app»: 12 cores com pré-visualização; guardada no telemóvel (sip_cor_app). Escala guardada em sip_escala_v1.
- **Ajustes ao Início, cores e contactos dos grupos (v269, só aspeto Novo):** atalhos voltam ao formato anterior (cartões 2 a 2) com mais dois: Contactos e Escala; caixa do turno mais baixa e mostradores mais pequenos (número e texto lado a lado). Definições → «🖌️ Cor do cabeçalho» e «🖼️ Cor de fundo»: 16 cores claras com barra para clarear/escurecer (sempre claras); pré-visualização comum às três cores, com ‹ › e deslizar o dedo para passar de cor (sip_cor_topo, sip_cor_fundo). Escala: o meu grupo destacado (fundo, contorno e etiqueta «O meu grupo») e a minha coluna destacada na tabela. Grupos com elementos (nome, posto PSP/GNR/PJ, matrícula, contacto, 📞 ligar, alterar, apagar). Página Contactos (grupos por ordem + Contactos úteis). Enviar a escala e os contactos por QR ou ficheiro protegido (pacote com campo escala; Receber pergunta antes de substituir; o meu grupo e as trocas não vão).
- **Atalhos do Início (v270, só aspeto Novo):** fila de quadrados arredondados com ícone (📋 Fichas, 📝 Apontar, 📷 Fotos, 📥 Receber) como no modelo escolhido, mais 📞 Contactos. A Escala abre-se pelo botão «📅 Ver escala» da caixa do turno.
- **Aspeto por defeito e tempo (v271):** sem regra do administrador a app instala-se e fica no aspeto Novo, sem escolha (regra por defeito 'so_novo', também no script do <head>). O administrador continua a poder escolher no Painel → «Aspeto da aplicação»: Só Novo (por defeito) / Os dois, começa no Novo / Os dois, começa no Clássico / Só Clássico. Caixa do turno: ícone do tempo em cima à direita (tempo do local de trabalho via Open-Meteo, sem chave; sem local, sol/lua conforme a hora) com temperatura; tocar abre «🌦️ Tempo» com Onde estou (geolocalização) e Local de trabalho (agora, 12 horas, 5 dias). Local de trabalho por pesquisa de localidade (geocoding Open-Meteo), guardado em sip_tempo_trab; cache 30 min em sip_tempo_cache_trab / _aqui; coordenadas arredondadas a 2 casas (~1 km).
- **Versão mostrada (v272):** em Definições → A minha conta, a «Versão da aplicação» mostra só a versão e a data (ex.: 2.1.0 (03/12/2026)); o número da atualização continua no Painel de Administração, no que se reporta ao servidor e nos pedidos de ajuda ao administrador.
- **Número da atualização (v273):** Painel de Administração → «🔢 Número da atualização»: Desligado (por defeito) mostra só a versão nas Definições; Ligado mostra também «· atualização N». Guardado em config/geral.mostrarAtualizacao e no telemóvel em sip_ver_atualizacao.
- **Apagar no separador Fichas (v274, os dois aspetos):** cada linha das listas (RVD-1L, LTE, Estatuto/Comprovativo, ACT, Folhas e fichas «Por acabar») tem 🗑️ ao lado de 👁️ e ✏️, sempre com confirmação. Fichas ligadas a uma pessoa: apaga só a ficha (a pessoa e o registo no Histórico ficam). Fichas à parte, estatutos, folhas e rascunhos: apaga esse item. Os botões de apagar dentro das fichas continuam.
- **Regras e testes no projeto (v275):** `CLAUDE.md` com as regras do projeto (lido por cada sessão nova do Claude); pasta `testes/` com os testes automáticos (classico.js compara o Clássico com a v215 tirada do git; erros.js, fichas.js, inicio.js, tempo.js, apagar-fichas.js) e `testes/README.md`. A pasta `testes/` não é publicada no Firebase (firebase.json → ignore) e `testes/saida/` e `testes/v215/` não vão para o GitHub (.gitignore). A app não muda.
- **Botão ao editar profissional (v276):** ao editar um profissional já guardado, o botão principal passa de «Gravar Profissional» a «Guardar alterações do profissional» (volta ao normal ao gravar ou cancelar). Vale para os dois aspetos.
- **Estatuto de vítima só em crimes (v277, os dois aspetos):** nos títulos que não são crime (Abertura de Porta, com Socorro, Acidente de Viação/Trabalho, Trânsito, Alarme, Incêndio, Mordedura de Canídeo, Contraordenação, Desentendimentos, Discussão, Ruído, Condução ao Hospital/Morgue, Suicídio, Tentativa de Suicídio, Termo de Entrega de Menor, Participação circunstancial, Condução sem habilitação / embriaguez) não se pode fazer estatuto de vítima nem comprovativo (aviso «Sem estatuto de vítima»; o botão do Registo esconde-se). Lista em TITULOS_SEM_ESTATUTO (index.html). Títulos criados pelos utilizadores continuam a permitir.
- **Área Tática (v278, os dois aspetos):** ☰ Mais → 🎯 Área Tática (no Novo também atalho no Início). Ferramentas em ecrã inteiro e escuro (o voltar do telemóvel fecha; o ecrã não se apaga — Wake Lock): 🧭 Bússola (graus, ponto cardeal, milésimos NATO, fixar rumo com inverso; deviceorientationabsolute / webkitCompassHeading no iPhone), 🔦 Lanterna (luz da câmara ou ecrã branco; SOS; ecrã vermelho), ⏱️ Relógio (local, Zulu, DTG), cronómetro com voltas e contagem decrescente, 📻 Soletrador (internacional NATO/ICAO e português de cidades; voz alta; copiar; tabela). Teste: node testes/tatica.js. Falta a 2.ª entrega: coordenadas em todos os formatos, socorro (SMS, 112, SOS) e contacto de emergência nas Definições.
- **Português de Portugal (v279):** no cronómetro e na contagem decrescente o botão «Zerar» passou a «Repor».
- **Voz do soletrador (v280):** alfabeto internacional lido com 43 gravações guardadas na app (pasta `audio/en/`, voz masculina gratuita Piper «ryan», ~250 KB, também no `sw.js` para funcionar sem Internet; `Nine` lê-se «Niner»). Alfabeto português: voz do telemóvel — só vozes pt-PT (nunca Brasil), prefere nomes masculinos e vozes sem rede, tom 0,75 e velocidade 0,82; lista «🎙️ Voz do telemóvel» para escolher (guarda em sip_tat_voz_pt). Segundo toque em «Ler em voz alta» pára. Se as gravações falharem, usa a voz do telemóvel.
- **Voz do soletrador, correção (v281):** as gravações passaram de mp3 para wav (sem atrasos do descodificador) e a app toca-as todas de seguida com Web Audio, 0,3 s entre palavras (0,35 s no espaço), em vez de trocar de ficheiro uma a uma (que cortava o início das palavras). Pastas `audio/en` (Piper «ryan», 1,2 MB) e `audio/pt` (Piper «tugão», palavras isoladas e lentas, 1,7 MB), 43 sons cada, também no `sw.js`. No português a lista «🎙️ Voz» tem em primeiro «Masculina gravada na app» (por defeito) e depois as vozes pt-PT do telemóvel.
- **Área Tática, 2.ª entrega (v282, os dois aspetos):** 📍 «Coordenadas e socorro»: GPS com watchPosition (alta precisão, sem Internet; a 1.ª posição pode demorar minutos sem rede). Formatos: decimal, graus-minutos-segundos, graus e minutos decimais, UTM (WGS84), MGRS, PT-TM06/ETRS89 (EPSG:3763, só Continente) e Plus Code 10 dígitos — calculados no telemóvel com séries de Krüger (tatTM) e **verificados contra pyproj, mgrs e openlocationcode** (diferença < 1 mm). Cada formato: Copiar e Ditar (abre o soletrador com o texto e volta às coordenadas), Copiar tudo, ligações Google Maps / Waze. Socorro: SMS de ≤160 caracteres só ASCII (1 SMS) com posição, MGRS e ligação do Google Maps para o contacto de emergência (cfg.contactoEmergencia, guardado só no telemóvel e nos backups), para outro da lista telefónica (Contact Picker, só alguns Android), de «Os meus contactos» ou número escrito; «Ligar 112» (tel:112); SOS luz e som (lanterna com opção 🔊 Som, bip de 1 kHz). Contacto de emergência nas Definições **só no aspeto Novo** (cartão boxCfgEmerg), para o Clássico ficar igual à v215; no Clássico edita-se em ✏️ Alterar destinatário, dentro da ferramenta. Teste: node testes/tatica.js.
- **Área Tática, conversões (v283):** (1) **Datum 73** e **Datum Lisboa** (Hayford-Gauss, elipsoide Internacional 1924, origem Melriça) como formatos M/P; parâmetros EPSG (Helmert 7 parâmetros «coordinate frame», precisão ~1–2 m), verificados contra pyproj (< 0,001 m). Nota: o Datum 73 fica a só 1–6 m do PT-TM06 em Portugal Continental; o que muda é a origem dos números (Datum Lisboa usa 200 km / 300 km). (2) **Converter coordenadas escritas**: tatLerCoordenada percebe decimal (ponto ou vírgula), graus-minutos-segundos, graus e minutos decimais (com N/S/E/W/O ou sinais), UTM, MGRS, Plus Code e M/P (pede o sistema: PT-TM06, Datum 73 ou Lisboa); mostra todos os formatos, **rumo e distância** a partir da posição GPS (haversine) e 🧭 «Fixar este rumo na bússola». (3) **GPS sem posição**: mostra há quanto tempo procura e dicas (interior, modo de voo, ligar a Localização); a lista de formatos só é redesenhada de 5 em 5 s (antes era a cada leitura, o que podia falhar toques em Copiar). Testes: node testes/tatica.js.
- **Soletrador, voz (v284):** voz **do telemóvel melhorada** por defeito nos dois alfabetos (escolhe a melhor voz masculina/natural; lê uma palavra de cada vez com pausa de 280 ms, tom mais grave e mais devagar; em inglês «Alpha», «Juliet», «Keh-beck», «Niner»). Cada alfabeto aceita vozes das **duas línguas** (voz portuguesa a ler o internacional, voz inglesa a ler o português; os números dizem-se como números quando a língua da voz é outra). As vozes gravadas ficam como opção na lista e como recurso se o telemóvel não tiver voz. Escolhas guardadas em sip_tat_voz_pt / sip_tat_voz_en. Se o telemóvel recusar a voz, lê com a de origem. Testes: node testes/tatica.js.
- **Patrulha e rota, 1.ª fase (v285):** nova ferramenta na Área Tática (🚓, nos dois aspetos). Grava o percurso por watchPosition enquanto a patrulha está ativa, mesmo com a ferramenta fechada (ponto novo a cada ≥ 8 m; leituras com precisão pior que 60 m ignoradas), com Wake Lock para o ecrã não se apagar; ao reabrir a app a meio da patrulha continua a gravar. Distância (haversine por troços; cada Retomar começa troço novo), tempo de patrulha sem as pausas. ⏸️ Pausar/▶️ Retomar, ⏹️ Terminar (com resumo) e 🗑️ Apagar rota (com confirmação). 📍 Marcar ponto com tipo (Interesse, Viatura, Pessoa, Ocorrência, Outro), nota opcional e morada pelo Nominatim (só com Internet e pesquisa de moradas ligada; tenta outra vez ao voltar a rede). Pausas de 10 min ou mais ficam registadas: pelo botão ou parado no mesmo sítio (raio 30 m + precisão), com local e horas. Mapa Leaflet 1.9.4 (vendor/leaflet, carregado só quando é preciso) com mosaicos do OpenStreetMap. No Início (aspeto Novo) o mapa aparece por baixo dos últimos registos (#iniPatrulha, fora do #inicioCorpo para não ser refeito a cada minuto); desliga-se em Definições → Patrulha e rota (cfg.patMapaInicio). Dados em localStorage `sip_patrulha`, só no telemóvel (não vai para o Firebase). Testes: node testes/patrulha.js e node testes/tatica.js (agora 6 ferramentas).
