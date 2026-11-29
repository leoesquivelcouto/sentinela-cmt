# Auditoria do banco de questões

Data: 28/11/2026 · Banco auditado: 1.260 questões (420 reais de 2013 a 2026 e 840 inéditas).

## 1. O que foi verificado

| Verificação | Como | Resultado |
|---|---|---|
| Identificação única e origem preservada | Script de exportação e teste automatizado | 1.260 ids únicos; 420 marcadas como `real`, 840 como `inedita`; cada real tem exatamente 2 inéditas ligadas a ela (`baseId`) |
| Alternativas e gabarito (múltipla escolha) | Teste automatizado | Toda questão válida tem as alternativas A–E preenchidas, e o gabarito aponta para uma delas |
| Itens de certo/errado | Teste automatizado | O número de respostas no gabarito é igual ao número de itens, e todas são C ou E |
| Textos de apoio | Exportação e checagem ao iniciar o servidor | Todo texto referenciado existe (o servidor não inicia se faltar algum) |
| Figuras de Matemática | Revisão visual dos 291 recortes candidatos | 126 figuras associadas às questões ou aos textos certos. Recortes vazios, duplicados, cabeçalhos e folhas de resposta foram descartados |
| Transcrição das originais de Matemática | Leitura das 210 originais e comparação com o PDF nos casos suspeitos (frações empilhadas, potências, fórmulas em imagem, layout em duas colunas) | 39 questões corrigidas à mão, listadas no item 3 |
| Gabaritos das originais de Matemática | Resolvidas de novo e comparadas com o gabarito oficial ou o proposto em todas as questões cuja transcrição foi revista | Nenhuma divergência |
| Resoluções das inéditas | Script que recalcula todas as contas escritas nas resoluções e confere se o valor da alternativa correta aparece nelas; os 68 casos sinalizados foram revisados um a um | Nenhuma resposta errada; 1 defeito sistemático encontrado e corrigido (item 3) |
| Duplicidade | Comparação do texto normalizado (enunciado + alternativas + itens) | Nenhuma questão duplicada |
| Classificação | Matéria, assunto, ano e prova vêm do catálogo da fase 1 (2019–2026) e da análise do organizador (2013–2018); as inéditas herdam a classificação da original | 13 assuntos de Matemática e 8 de Português, nomenclatura uniforme |

## 2. Situação dos gabaritos

- **2019 a 2026 (240 questões):** gabarito definitivo oficial, transcrito dos PDFs da banca e conferido.
- **2013 a 2018 (175 questões com resposta):** a banca não publicou gabarito. As respostas foram resolvidas pelo organizador e aparecem como **gabarito proposto** em todo o site e nos PDFs.
- **Inéditas (830 com resposta):** gabarito elaborado junto com a questão e conferido pela auditoria do item 1.

## 3. Problemas encontrados e corrigidos

1. **Frações e potências perdidas na transcrição (provas de 2013 a 2018 e algumas de 2019 a 2026):** frações empilhadas (por exemplo, 3/5) e expoentes (10⁸, m²) não vinham no texto do PDF. As questões afetadas foram transcritas à mão a partir da imagem da prova:
   - 2013: MA-09
   - 2014: MA-01, MA-02, MA-08
   - 2015: MA-06, MA-08, MA-11, MA-12, MA-17, MA-23
   - 2017: MA-05, MA-06, MA-09, MA-11
   - 2018: MA-01, MA-05, MA-06, MA-08, MA-13, MA-14
   - 2019: MA-18, MA-25, MA-29
   - 2020: MA-21, MA-23, MA-24, MA-25, MA-27
   - 2021: MA-20, MA-21, MA-23
   - 2022: MA-18, MA-20, MA-25
   - 2023: MA-30
   - 2024: MA-18
   - 2025: MA-26
   - 2026: MA-18, MA-30

   Além disso, as unidades m², cm³ e semelhantes foram normalizadas automaticamente.
2. **Prova de 2026 com alternativas fora de ordem no PDF:** em várias questões, o texto da alternativa vinha antes da letra, e algumas alternativas E não eram extraídas. As alternativas foram reconstruídas pela posição na página, e as que faltavam foram recuperadas do PDF.
3. **Itens de certo/errado e alternativas desalinhados** (2023-MA-30, 2024-MA-30, 2025-LP-14, 2026-LP-15): reconstruídos a partir da prova.
4. **Inéditas com referência a letras de alternativas:** ao embaralhar as alternativas, 8 resoluções que citavam letras (por exemplo, “B: comutativa”) ficariam inconsistentes. Essas questões mantêm a ordem original e o gabarito foi conferido.
5. **Inéditas que usam vários textos** (10 questões) estavam ligadas a só um texto de apoio ou a nenhum. Corrigido.
6. **Inédita que dependia de outra questão** (2026-MA-20, N1): reescrita para ser independente.
7. **Linhas soltas de rótulos de figuras** (“4 cm 3 cm…”) nos enunciados: removidas, porque os valores já aparecem na figura.

## 4. Inconsistências que não podem ser resolvidas e como foram tratadas

| Questão | Problema | Tratamento |
|---|---|---|
| PS2016-LP-22 | As cinco alternativas são idênticas no PDF oficial | Mantida para consulta, fora de simulados e estatísticas |
| PS2015-LP-09 | Resposta não determinável com segurança | Mantida para consulta, fora de simulados e estatísticas |
| 8 anuladas (2019 LP-06, 2020 MA-16 e MA-28, 2021 LP-15, 2023 LP-11, 2024 LP-09 e LP-12, 2025 LP-13) | Anuladas no gabarito definitivo | Mantidas e identificadas, fora de simulados e estatísticas |
| PS2015-MA-15 e PS2017-MA-02 | Duas alternativas idênticas na prova original | Continuam válidas: a alternativa correta é única |
| PS2015-LP-19 e PS2021-LP-10 | As alternativas são trechos de letras de canção (não reproduzidas) | Mantidas com acesso à prova original, fora de simulados |
| 174 questões reais (170 de Português) | Usam textos ou imagens de terceiros (crônicas, reportagens, tirinhas, cartazes, poemas) que não são reproduzidos | O site mostra um resumo próprio e abre o PDF original na página certa. No montador de simulados, é possível excluí-las |
| 15 propostas de redação | Não têm gabarito | Disponíveis para consulta, fora de simulados |

Resultado: **1.233 questões** (403 reais e 830 inéditas) estão aptas para simulados e estatísticas.

## 5. Limites desta auditoria

- As 840 inéditas foram verificadas pelo script de contas e pela revisão dos casos sinalizados, não por uma nova resolução manual, questão por questão.
- Os gabaritos propostos de Português de 2013 a 2018 dependem de interpretação de texto e não foram reavaliados nesta etapa.
- Questões de Português que dependem de textos de terceiros só podem ser conferidas com o PDF original.

O arquivo `web/public/data/auditoria_estrutural.json` lista cada ocorrência registrada por questão.
