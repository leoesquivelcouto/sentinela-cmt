# Sentinela · plataforma de estudos para o Colégio Militar Tiradentes

**[▶ Acessar a plataforma](https://leoesquivelcouto.github.io/sentinela-cmt/)**

Sentinela é uma plataforma web para quem vai fazer o **Exame Intelectual do 6º ano do Colégio Militar Tiradentes (PMDF)**. Ela reúne todas as provas de 2013 a 2026 em um banco de questões auditado. Para cada questão oficial, há duas questões inéditas no mesmo estilo.

O estudante:
- monta simulados sob medida;
- resolve no computador ou no celular;
- gera PDFs prontos para impressão;
- acompanha a própria evolução com estatísticas e revisão espaçada dos erros.

| | |
|---|---|
| **1.260 questões** | 420 reais (2013–2026) e 840 inéditas, com gabarito e resolução comentada |
| **99 arquivos** | Provas originais, gabaritos oficiais, 6 provas simuladas e materiais de apoio |
| **Custo zero** | GitHub Pages, Firebase Authentication e Cloud Firestore (plano gratuito) |

## Funcionalidades

- **Contas individuais:** cadastro e login por e-mail, recuperação de senha e progresso sincronizado entre aparelhos.
- **Banco de questões:**
  - filtros combináveis (origem, matéria, assunto, ano, dificuldade, formato e situação);
  - busca textual e filtros salvos;
  - favoritos, anotações e histórico por questão.
- **Simulados personalizáveis:**
  - quantidade exata por matéria, por assunto, por proporção entre reais e inéditas e por dificuldade;
  - o gerador respeita várias cotas ao mesmo tempo e avisa, antes de criar, quando a combinação é impossível;
  - modelos reutilizáveis;
  - refazer o mesmo simulado e comparar as tentativas.
- **Resolução:**
  - modo prova (gabarito só no fim) e três modos de estudo;
  - cronômetro com tempo limite, pausa e salvamento automático;
  - mapa de questões, marcação para revisar, modo foco e atalhos de teclado.
- **PDFs:** prova, gabarito ou os dois, com opções de cabeçalho, ordem, resoluções, identificação de reais e inéditas e versão do professor.
- **Estatísticas:**
  - aproveitamento por matéria, assunto, ano, origem e dificuldade;
  - evolução diária e tempo médio;
  - questões que mais erra e comparação entre tentativas;
  - recomendações automáticas.
- **Caderno de erros:** repetição espaçada (método Leitner) das questões erradas.
- **Biblioteca:** visualização e download de provas com ou sem gabarito.
- **Experiência:**
  - tema claro e escuro, layout para celular;
  - busca global (Ctrl+K);
  - acessibilidade: navegação por teclado, rótulos ARIA, alto contraste e respeito a `prefers-reduced-motion`.

## Design

A identidade visual se chama **"Latão & Meia-noite"**:
- **Cores:** papel marfim com textura de grão, tinta azul-meia-noite e latão como cor de assinatura.
- **Grafismos próprios:** divisas militares, curvas de nível e faixas de condecoração.
- **Tipografia:** Fraunces, uma serifa variável com eixos óptico, *soft* e *wonk*, para títulos e números. Plus Jakarta Sans para a interface.
- **Tokens:** cores, sombras, raios e curvas de movimento ficam em variáveis CSS, com tema claro e escuro. A escala de cores segue o modelo de 12 passos da Radix Colors.

O celular foi pensado como produto principal, não como adaptação:
- **Navegação:** barra de abas inferior ao alcance do polegar, com o botão central de Simulados.
- **Janelas:** viram folhas que sobem de baixo e fecham ao serem arrastadas para baixo.
- **Ações principais em barras flutuantes fixas:** responder, próxima questão, mapa do simulado e começar simulado.
- **Ajustes de celular:** áreas seguras do iPhone (`safe-area-inset`), `100dvh`, campos com 16px para o iOS não dar zoom e ícones para instalar o site na tela inicial.

Microinterações:
- **Entrada das páginas** com animação em cascata.
- **Feedback de resposta:** a alternativa certa pulsa e a errada treme.
- **Contadores e indicadores:** números que contam até o valor final, anéis e barras que se preenchem ao aparecer.
- **Abertura e avisos:** o emblema é desenhado durante o carregamento, e os avisos entram com efeito de mola.
- **Acessibilidade:** tudo respeita `prefers-reduced-motion`.

## Arquitetura

```
Navegador (React + TypeScript)
 ├─ shared/        regras de negócio puras, testadas: correção, gerador de simulados, filtros, estatísticas, PDF
 ├─ web/src/       interface (React Router, componentes próprios, gráficos SVG feitos à mão)
 ├─ backend.ts     camada de dados: Firebase Authentication + Cloud Firestore (cache offline)
 └─ public/data    banco de questões estático (JSON) e figuras
GitHub Pages       hospedagem estática, deploy automático por GitHub Actions
Firestore Rules    cada usuário só lê e grava os próprios documentos, com validação de formato
```

Decisões principais:
- **Regras de negócio isoladas em `shared/`.** O mesmo código roda no navegador, nos scripts de geração de PDF e nos testes.
- **Gerador de simulados.** Usa seleção gulosa por escassez com reparo por trocas, o que satisfaz várias cotas ao mesmo tempo (matéria × origem × dificuldade). É determinístico com semente e nunca repete questões, e questões que dividem um texto de apoio ficam juntas.
- **Estatísticas calculadas a partir dos registros de resposta.** Não usam contadores, então não há contagem duplicada. Questões de certo/errado pontuam por item.
- **PDF gerado no navegador (pdfmake).** Usa fonte de apoio só para os glifos que a Roboto não cobre.
- **Versão auto-hospedada.** `docs/auto-hospedado/` guarda uma API Node.js (Express + SQLite embutido, scrypt, sessões httpOnly, proteção CSRF) para quem preferir um servidor próprio.

## Qualidade dos dados

O banco passou por uma auditoria antes de ser usado nos simulados (relatório completo em [`docs/AUDITORIA.md`](docs/AUDITORIA.md)):
- 39 questões de Matemática retranscritas a partir das provas: frações empilhadas, potências e fórmulas que o PDF perdia;
- gabaritos conferidos por resolução;
- contas das 840 resoluções inéditas verificadas por script;
- questões anuladas ou defeituosas identificadas e mantidas fora dos simulados.

Textos-base de terceiros (crônicas, poemas, reportagens, tirinhas) não são reproduzidos: o site mostra um resumo e abre a prova original na página certa.

## Rodar localmente

```bash
npm install
npm run dev        # http://localhost:5173/sentinela-cmt/
npm test           # testes unitários (Vitest)
npm run build      # gera web/dist
```

Para usar seu próprio projeto Firebase:
1. Crie um app web no projeto.
2. Ative o login por e-mail e senha.
3. Copie a configuração para `web/src/firebase-config.ts`.
4. Publique as regras com `firebase deploy --only firestore:rules`.

## Tecnologias

React 18 · TypeScript · Vite · Firebase (Auth + Firestore) · pdfmake · Vitest · Playwright · GitHub Actions · Python (extração e auditoria do banco a partir dos PDFs: PyMuPDF e Pillow)

## Aviso

Projeto independente de estudo, sem vínculo com o Colégio Militar Tiradentes ou com a PMDF. As provas e gabaritos oficiais são documentos públicos divulgados pela instituição. Os gabaritos de 2013 a 2018, que a banca não publicou, são propostos pelo autor e estão identificados como tal.

---

Desenvolvido por **Leonardo Esquivel Couto**.
