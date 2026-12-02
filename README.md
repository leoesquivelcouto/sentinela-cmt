# Sentinela · plataforma de estudos multicursos

**[▶ Acessar a plataforma](https://leoesquivelcouto.github.io/sentinela-cmt/)**

Sentinela é uma plataforma web de estudos organizada em **cursos**. Cada curso tem seu próprio ambiente:
- banco de questões;
- simulados personalizáveis;
- provas e materiais para baixar;
- caderno de erros com revisão espaçada;
- estatísticas de desempenho.

Uma única conta dá acesso a todos os cursos, e o progresso de cada um fica separado.

O catálogo reúne **25 cursos em 9 áreas**:
- Preparação escolar
- Segurança pública
- Concursos públicos
- Direito
- Educação e Pedagogia
- Administração e Gestão
- Informática e Tecnologia
- Cursos técnicos
- ENEM e vestibulares

Hoje **quatro cursos estão completos**: o do Colégio Militar Tiradentes (6º ano), o da SEEDF (Professor de Educação Básica e Pedagogo), o da PRF (Agente Administrativo) e o da CLDF (Polícia Legislativa: Agente e Inspetor), descritos abaixo. Os demais já têm página, identidade visual e a estrutura do ambiente pronta, e serão integrados aos poucos, com o mesmo padrão de revisão de conteúdo.

| | |
|---|---|
| **25 cursos** | catálogo com busca, filtro por área e página própria para cada curso |
| **4 cursos completos** | Colégio Militar Tiradentes · 6º ano: 1.260 questões, 14 provas oficiais, 99 arquivos<br>SEEDF · Professor e Pedagogo: 1.980 itens de certo ou errado, 6 provas oficiais, 21 arquivos<br>PRF · Agente Administrativo: 720 questões (múltipla escolha e certo ou errado), 3 provas oficiais, 9 arquivos<br>CLDF · Policial Legislativo: 1.116 questões (múltipla escolha e certo ou errado), 4 provas oficiais, 16 arquivos |
| **Custo zero** | GitHub Pages, Firebase Authentication e Cloud Firestore (plano gratuito) |

## O catálogo

- **Página inicial = catálogo.** Uma busca entende nomes, siglas e bancas (por exemplo "pmdf", "oab", "inss"), ao lado de filtros por área. Os cursos aparecem agrupados por categoria, e o filtro e a busca ficam no endereço, para compartilhar.
- **Identidade por curso.** Cada curso define só uma cor e um ícone. A plataforma gera a capa (gradiente, padrão gráfico da área e textura), os destaques e os selos.
- **Ambiente de cada curso.** Fica em `/cursos/<curso>`. Os cursos em preparação mostram os módulos que terão (questões, simulados, materiais, caderno de erros e desempenho), sem conteúdo provisório.
- **Navegação contínua.** Na transição entre o catálogo e o curso, a capa do card vira a capa da página do curso (View Transitions API). Uma seção de vistos recentemente ajuda a voltar ao que se estava estudando.

## Curso disponível: CLDF · Policial Legislativo

Preparação para a **Polícia Legislativa da Câmara Legislativa do Distrito Federal**: Agente (Técnico Legislativo, nível médio, antigo Policial Legislativo) e Inspetor (Consultor Técnico-Legislativo, nível superior em Direito). Os dois últimos concursos tiveram bancas e formatos diferentes, e o curso traz os dois, para os dois cargos.

- **372 questões oficiais** de 4 provas: Cespe/UnB 2005 Policial Legislativo e Inspetor (120 itens de certo ou errado cada) e FCC 2018 Agente (70 questões) e Inspetor (60 questões, com as versões em inglês e em espanhol das questões 29 e 30). Gabaritos oficiais definitivos, com as anulações e alterações publicadas depois dos recursos; as 9 questões anuladas ficam para consulta com a justificativa.
- **744 questões inéditas:** duas por questão oficial, no formato e estilo da banca (um item certo e um errado no Cespe; cinco alternativas com gabarito balanceado na FCC), cada uma com resolução comentada.
- **Destaques da prova:** os trechos em itálico, negrito e sublinhado dos cadernos da FCC (que as questões citam, como "o segmento sublinhado") aparecem na tela e no PDF.
- **Simulados nos formatos dos editais:** FCC Agente (70) e Inspetor (60), só com a prova do cargo escolhido e **pontuação com pesos** (gerais 1; específicos 2 ou 3), e Cespe Policial e Inspetor, com 120 itens (50 + 70), **nota líquida** e os mínimos do Edital n.º 1/2005. O editor ganhou o filtro por prova.
- **Página "O que cai":** estrutura das quatro provas, vagas e remuneração, critérios de correção (incluindo a nota padronizada da FCC), conteúdo programático, o que mudou na legislação (LC distrital n.º 840/2011, Lei n.º 12.403/2011, Pacote Anticrime, EC n.º 103/2019, Lei n.º 14.133/2021) e os assuntos mais cobrados, calculados a partir do banco.
- **Biblioteca:** 4 provas, gabaritos definitivos, justificativas e editais de alteração de gabarito, o edital de 2005 e o de 2018 com as três retificações. 40 questões trazem nota de atualização legal.

## Curso disponível: PRF · Agente Administrativo

Preparação para o concurso de **Agente Administrativo da Polícia Rodoviária Federal** (nível médio). Os dois últimos concursos tiveram bancas e formatos diferentes, e o curso traz os dois.

- **240 questões oficiais** de 3 provas: Cespe/UnB 2012 (120 itens de certo ou errado) e Funcab 2014 (60 questões de múltipla escolha, na aplicação de 25/05 e na reaplicação de 22/06). Gabaritos oficiais definitivos; o item 57 de 2012, anulado, fica para consulta.
- **480 questões inéditas:** duas por questão oficial, no formato e estilo da banca que a aplicou (certo/errado ou cinco alternativas), cada uma com resolução comentada.
- **Simulados nos dois formatos:** Funcab, com 60 questões e **pontuação por pesos** (Português 2, Ética e Raciocínio lógico 1, demais 1,5; mínimo de 30% dos 90 pontos), e Cespe, com 120 itens (50 + 70), **nota líquida** e os mínimos do Edital n.º 1/2012.
- **Página "O que cai":** estrutura das duas provas, critérios de correção, conteúdo programático, o que mudou na legislação (Lei n.º 14.133/2021, Lei n.º 14.230/2021, Manual de Redação de 2018, EC n.º 104/2019) e os assuntos mais cobrados, calculados a partir do banco.
- **Biblioteca:** provas, gabaritos oficiais e os editais de 2012 e 2014. 53 questões trazem nota de atualização legal.

## Curso disponível: SEEDF · Professor de Educação Básica e Pedagogo

Preparação para os concursos da **Secretaria de Estado de Educação do Distrito Federal**, com foco em Professor de Educação Básica (Atividades) e Pedagogo-Orientador Educacional.

- **660 itens oficiais** de 6 provas (Quadrix 2022 Professor e Orientador, 2021, 2018 e 2017; Cespe 2017), transcritos com os textos linha a linha, porque os itens citam "linha N". Gabaritos oficiais definitivos (versão A); 16 itens anulados ficam para consulta.
- **1.320 itens inéditos:** dois por item oficial, um certo e um errado, no mesmo comando, nível e estilo, cada um com resolução comentada.
- **Simulados no formato do edital:** 120 itens (40 básicos + 30 complementares + 50 específicos), com **nota líquida** (cada erro anula um acerto) e comparação com os mínimos do Edital n.º 31/2022.
- **Página "O que cai":** estrutura da prova, critérios de correção, conteúdo programático, o que mudou entre os editais e na legislação (novo PNE 2026-2036, Lei n.º 14.945/2024) e os assuntos mais cobrados, calculados a partir do banco.
- **Biblioteca:** provas, gabaritos oficiais e 5 editais (2016 a 2022).
- Itens sobre PNE, PDE, Resolução n.º 1/2012-CEDF e reforma do ensino médio trazem nota de atualização.

## Curso disponível: Colégio Militar Tiradentes · 6º ano

Preparação para o **Exame Intelectual do 6º ano do Colégio Militar Tiradentes (PMDF)**, com Língua Portuguesa e Matemática.

**Conteúdo:**
- **420 questões oficiais** de todas as provas de 2013 a 2026, transcritas e auditadas.
- **840 questões inéditas** no mesmo estilo, duas para cada questão oficial, com resolução comentada.
- **Gabaritos:**
  - de 2019 a 2026, os definitivos oficiais;
  - de 2013 a 2018, que a banca não publicou, gabaritos resolvidos e conferidos, identificados como propostos.
- **99 arquivos:** provas originais, gabaritos oficiais, 6 provas simuladas e materiais de apoio, para ver ou baixar com ou sem gabarito.

**Banco de questões:**
- filtros combináveis (origem, matéria, assunto, ano, dificuldade, formato e situação);
- busca textual e filtros salvos;
- favoritos, anotações e histórico de tentativas por questão.

**Simulados:**
- composição exata por matéria, por assunto, por proporção entre oficiais e inéditas e por dificuldade;
- o gerador respeita várias cotas ao mesmo tempo e avisa antes de criar quando a combinação é impossível;
- modelos prontos, como a prova no formato oficial (30 questões, 3 horas), e modelos salvos pelo usuário;
- refazer o mesmo simulado e comparar as tentativas.

**Resolução:**
- modo prova (gabarito só no fim) e três modos de estudo com correção imediata;
- cronômetro com limite, pausa e salvamento automático;
- mapa de questões, marcação para revisar, modo foco e atalhos de teclado.
- **anotações sobre a questão** (chave "Anotar" no simulado): marca-texto em 5 cores e sublinhado que grudam no texto, caneta com pressão (Apple Pencil, S Pen), formas que se ajeitam sozinhas (segurar no fim do traço vira linha, círculo ou retângulo), balões de nota, borracha e desfazer. Toque ou clique simples continua respondendo; com caneta, só ela escreve e o dedo rola a página. As anotações ficam salvas no aparelho, por questão e por simulado (`web/src/components/anotacoes/`).

**Outros recursos:**
- **Resultado:** aproveitamento por matéria, origem e assunto, tempo por questão e revisão comentada de cada item.
- **PDFs:** prova, gabarito ou os dois, com versão do professor.
- **Caderno de erros:** repetição espaçada (método Leitner) das questões erradas.
- **Desempenho:**
  - evolução diária e mapa de atividade;
  - pontos fracos e recomendações automáticas;
  - exportação do histórico em CSV ou JSON.

## Design

A identidade visual se chama **"Latão & Meia-noite"**:
- **Cores:** papel marfim com textura de grão, tinta azul-meia-noite e latão como cor de assinatura.
- **Grafismos próprios:** divisas, curvas de nível e faixas de condecoração. Cada área do catálogo tem um padrão gráfico (curvas de nível, grade, diagonais, círculos, ondas, pontos).
- **Tipografia:** Fraunces, uma serifa variável com eixos óptico, *soft* e *wonk*, para títulos e números. Plus Jakarta Sans para a interface.
- **Tokens:** cores, sombras, raios e curvas de movimento ficam em variáveis CSS, com tema claro e escuro. A escala de cores segue o modelo de 12 passos da Radix Colors.

O celular foi pensado como produto principal:
- **Navegação:** barra de abas inferior dentro dos cursos.
- **Janelas:** viram folhas que sobem de baixo e podem ser arrastadas para fechar.
- **Ações principais em barras flutuantes:** responder, mapa do simulado e começar simulado.
- **Catálogo:** cards em formato de lista.
- **Ajustes de celular:** áreas seguras do iPhone, `100dvh`, campos de 16px (sem zoom no iOS) e ícones para instalar na tela inicial.

**Microinterações:**
- entrada das páginas em cascata;
- contadores animados;
- animação de acerto e erro;
- emblema desenhado durante o carregamento.

Tudo respeita `prefers-reduced-motion`.

## Arquitetura

```
shared/                      motor de estudo puro e testado: modelo de questão, correção, filtros,
                             gerador de simulados, estatísticas, PDF (disciplinas são códigos livres)
web/src/
 ├─ plataforma/              catálogo, página de curso, conta, login, moldura da plataforma
 │   ├─ cursos.ts            registro de cursos e categorias: única fonte da verdade do catálogo
 │   └─ navegacao.tsx        Link/NavLink/useNavigate com escopo de curso (base /cursos/<slug>)
 ├─ cursos/
 │   ├─ comum/               moldura e páginas de estudo compartilhadas (AmbienteCurso)
 │   ├─ cmt-6ano/            configuração do curso do CMT
 │   ├─ seedf-pedagogia/     configuração do curso SEEDF e página "O que cai"
 │   ├─ prf-agente-administrativo/  configuração do curso PRF e página "O que cai"
 │   └─ cldf-policial-legislativo/  configuração do curso CLDF e página "O que cai"
 ├─ components/              componentes reutilizáveis (questão, gráficos, folhas, toasts)
 └─ backend.ts               Firebase Authentication + Cloud Firestore (cache offline)
web/public/                  conteúdo estático dos cursos (questões em JSON, figuras, PDFs)
GitHub Pages                 hospedagem estática, deploy automático por GitHub Actions
Firestore Rules              cada usuário só lê e grava os próprios documentos, com validação de formato
```

Decisões principais:
- **Catálogo orientado a dados.** Um curso novo é uma entrada em `cursos.ts`. Com ela vêm card, busca, página, identidade e lugar na área. O guia completo está em [`docs/NOVO-CURSO.md`](docs/NOVO-CURSO.md).
- **Cursos como módulos independentes.** Cada curso com conteúdo é carregado só quando é aberto (code splitting). Quem navega pelo catálogo não baixa o banco de questões de nenhum curso.
- **Navegação com escopo.** As páginas de um curso usam os próprios caminhos (`/questoes`, `/simulados/novo`), e a plataforma monta o curso sob `/cursos/<slug>`. Um curso pode ser desenvolvido como se fosse um site independente.
- **Motor compartilhado.** Correção, gerador e estatísticas não conhecem o curso. O mesmo código roda no navegador, nos scripts de geração de PDF e nos testes.
- **Gerador de simulados.** Usa seleção gulosa por escassez com reparo por trocas, o que satisfaz várias cotas ao mesmo tempo (matéria × origem × dificuldade). É determinístico com semente, nunca repete questões e mantém juntas as questões que dividem um texto de apoio.
- **Estatísticas a partir dos registros de resposta.** Não usam contadores, então não há contagem duplicada.
- **Progresso separado por curso** no Firestore (convenção em `docs/NOVO-CURSO.md`).

## Qualidade dos dados

O conteúdo de um curso só é publicado depois de auditado. No curso do Colégio Militar Tiradentes (relatório em [`docs/AUDITORIA.md`](docs/AUDITORIA.md)):
- 39 questões de Matemática foram retranscritas a partir das provas (frações empilhadas, potências e fórmulas);
- os gabaritos foram conferidos por resolução;
- as contas das 840 resoluções inéditas foram verificadas por script;
- questões anuladas ou defeituosas ficam fora dos simulados.

Textos-base de terceiros não são reproduzidos: o site mostra um resumo e abre a prova original na página certa.

## Testes

- **Unitários (Vitest):** 24 testes do motor (correção, gerador de cotas, estatísticas, filtros) e da arquitetura (integridade do catálogo, navegação com escopo).
- **De ponta a ponta (Playwright, 19 etapas):** rodam no navegador real, contra o Firebase real, no build local ou no site publicado (`E2E_URL=…`). Cobrem:
  - cadastro;
  - catálogo, busca e áreas;
  - todas as páginas de curso e endereços antigos;
  - banco de questões, prática e favoritos;
  - simulados: geração, resolução, pausa, salvamento e finalização;
  - PDF e biblioteca;
  - desempenho e busca global;
  - celular sem rolagem horizontal e tema escuro;
  - isolamento entre contas pelas regras do Firestore;
  - exclusão de conta.

## Rodar localmente

```bash
npm install
npm run dev        # http://localhost:5173/sentinela-cmt/
npm test           # testes unitários
npm run build && npm run test:e2e   # testes de ponta a ponta
```

Para usar seu próprio projeto Firebase:
1. Crie um app web no projeto.
2. Ative o login por e-mail e senha.
3. Copie a configuração para `web/src/firebase-config.ts`.
4. Publique as regras com `npm run deploy:regras`.

## Tecnologias

React 18 · TypeScript · Vite · React Router · Firebase (Auth + Firestore) · pdfmake · Vitest · Playwright · GitHub Actions · Python (extração e auditoria de conteúdo a partir de PDFs: PyMuPDF e Pillow)

## Aviso

Projeto independente de estudo, sem vínculo com as instituições e bancas citadas. As provas e gabaritos oficiais do curso do Colégio Militar Tiradentes são documentos públicos divulgados pela PMDF. Os gabaritos de 2013 a 2018, que a banca não publicou, são propostos pelo autor e estão identificados como tal.

---

Desenvolvido por **Leonardo Esquivel Couto**.
