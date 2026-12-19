# Testes automáticos da SIP

Correm no browser Chromium com Playwright, sem servidor nem Firebase: a app é lida diretamente do disco e os dados são inventados.
Os prints ficam em `testes/saida/` (não vai para o GitHub nem para o Firebase).

Correr a partir da pasta do projeto:

| Comando | O que verifica |
|---|---|
| `node testes/classico.js` | O aspeto **Clássico** está igual ao da v215 (Definições e Registo). Tem de dizer `CLASSICO IGUAL À v215`. |
| `node testes/erros.js` | Abre todos os separadores nos dois aspetos e confirma que não há erros. |
| `node testes/fichas.js` | Preenche e gera as fichas (RVD, LTE, ACT, Estatuto…). Tem de acabar em `ERROS: nenhum`. |
| `node testes/inicio.js [data-hora] [grupo] [cor] [tag]` | Página Início (aspeto Novo): caixa do turno, Para completar, cores, escala, contactos e envio da escala. Ex.: `node testes/inicio.js 2026-12-07T22:30:00 1 azul a` |
| `node testes/tempo.js` | Aspeto por defeito (Só Novo) e janela do tempo (com respostas do Open-Meteo simuladas). |
| `node testes/apagar-fichas.js [novo\|classico]` | Botão 🗑️ nas listas do separador Fichas. |
| `node testes/tatica.js` | Área Tática nos dois aspetos: menu Mais, atalho do Início, bússola, lanterna, relógio/cronómetro e soletrador. Tem de acabar em `TATICA: sem erros`. |
| `node testes/patrulha.js` | Patrulha e rota (Área Tática): percurso com GPS simulado, distância, pontos com morada, pausas de 10 min ou mais, terminar, mapa no Início, opções nas Definições, patrulhas anteriores (pesquisa, filtros, retomar, GPX/PDF), auto/apeado, turno e backup. Tem de acabar em `PATRULHA: sem erros`. |
| `node testes/listatel.js` | Lista telefónica do COMETLIS: lê um Excel inventado no Painel, compara com a lista anterior, grava (Firebase simulado), voltar à anterior, sincronização e pesquisa nos Contactos úteis, nos dois aspetos. Tem de acabar em `LISTA TEL: sem erros`. |
| `node testes/relatorio.js` | Relatório de serviço (boletim do turno): iniciar com condutor / viatura / lista de verificação, ocorrências com a hora arredondada aos 5 minutos, GPS, policiamento de visibilidade sem horas em comum com as ocorrências, outras situações, abastecimento e lavagem, fim do turno e PDF (nome e páginas de continuação), patrulha apeada que recebe a viatura, sugestões da última vez, relatórios anteriores e backup. Os PDF ficam em `testes/saida/`. Tem de acabar em `RELATÓRIO: sem erros`. |

Depois de cada atualização correr pelo menos `classico.js`, `erros.js` e `fichas.js`.
- `node testes/boletim-modelos.js`: caixa dos comandos, modelos do boletim no Painel (Firebase simulado) e brasão certo no PDF. Tem de acabar em «MODELOS: sem erros».
- `node testes/contas.js`: duas contas inventadas no mesmo telemóvel; cada uma só vê o seu cabeçalho, Dados profissionais, cores, escala e preferências. Tem de acabar em «CONTAS: sem erros».
- `node testes/contas-registos.js`: registos de cada conta no mesmo telemóvel (6 cenários: com e sem palavra-passe, «Guardar à parte», «Apagar», sem dono definido, gavetas antigas). Tem de acabar em «REGISTOS POR CONTA: sem erros».
- `node testes/contas-editar.js`: Painel → Contas, editar nome e utilizador (Firebase simulado): o antigo fica desligado, voltar ao antigo, utilizador já usado, quem vê o botão. Tem de acabar em «EDITAR CONTAS: sem erros».
- `node testes/codigo.js`: 📖 Código da Estrada do Trânsito — leitor (texto incluído na app, pesquisa sem acentos, sombreado, contador, ▲▼ e Enter, ir ao artigo, artigo da consulta com «Ver no Código da Estrada», voltar) e Painel → 📖 Código com PDF inventados (PDF que não é o Código recusado, ler, comparar antes/agora, aviso dos artigos alterados que a calculadora usa, publicar em partes no Firebase simulado, sincronizar outro telemóvel, repor). Tem de acabar em «CODIGO: sem erros».
- `node testes/transito.js`: 🚦 Trânsito — 146 casos das regras conferidos com a lei e com os fluxogramas do dono (velocidade, álcool, telemóvel, cinto e crianças, seguro, documentos, inspeção, habilitação, bicicletas e trotinetas, várias infrações, depósito, aviso de apresentação, apreensões e guias do art.º 173.º, 174.º, 159.º e 161.º) e o ecrã nos dois aspetos (menu Mais, escolha múltipla, «O que preencher», guias de 6 meses / 15 dias seguidos, voltar, consulta, perguntas e respostas por frase — respostas certas a frases, artigos da lei, temas, «a confirmar», artigos citados —, avisos de apresentação separados, ocorrências guardadas — guardar, pesquisar, ver, PDF, enviar e receber, editar, apagar — e conta sem acesso ao Trânsito). Tem de acabar em «TRANSITO: sem erros».
- `node testes/rvd.js`: Ficha RVD-1L — cotação (Secção E) conferida com as tabelas e regras do modelo RVD-1L revisto (S = 1, +1 = 2 só no S, N/A e S/I contam 1 cada, mais de 10 → Médio, homicídio no A1 → Extremo, prazos): cada fator com as 4 respostas e os 902 resultados possíveis das tabelas (pontos × N/A+S/I), cada um com várias fichas diferentes, com e sem homicídio, mais casos acima de 10 e ao acaso — cerca de 51 000 casos. Rápido, sem browser. Tem de acabar em «RVD: sem erros».
- `node testes/rvd2.js`: Ficha RVD-2L — prazos da 1.ª (3/7/30/60) e da 2.ª (6/14/60/120) reavaliação, prazo a contar da data da ficha (no próprio dia, dias depois, ultrapassado), aviso no Início (últimos 7 dias, até 30 depois, «Não sou eu a reavaliar»), linhas do «Recebido», RVD-2L a partir da RVD-1L (dados, nº 1, data da última), S bloqueado só nos fatores marcados a partir da nº 2, nº 3 a seguir à nº 2, faltas (dias acima do máximo, sem medidas, datas), sugestões de medidas adotadas, fichas à parte, lista e cartões das Fichas, Histórico e PDF no modelo (todas as posições, 8 páginas, anexo). Prints em `testes/saida/rvd2_p*.jpg`. Tem de acabar em «RVD-2L: sem erros».
