# Como adicionar um curso

A plataforma foi organizada para receber cursos novos sem mexer nos que já existem. Um curso passa por duas etapas.

## 1. Curso no catálogo (estrutura)

Acrescente uma entrada em `web/src/plataforma/cursos.ts`, no array `CURSOS`:

```ts
{
  slug: 'meu-curso',            // vira o endereço /cursos/meu-curso
  titulo: 'Meu curso',
  subtitulo: 'Banca ou nível',
  categoria: 'concursos',       // um dos ids de CATEGORIAS (ou crie uma categoria nova)
  descricao: 'Escopo do curso em uma frase.',
  icone: Landmark,              // qualquer ícone do lucide-react
  matiz: 210,                   // cor da identidade do curso (0–360)
  termos: ['sigla', 'outro nome'], // ajuda a busca do catálogo
}
```

Com isso, o curso ganha automaticamente:
- card no catálogo e contagem na sua área;
- espaço na busca;
- página própria com o ambiente do curso (banco de questões, simulados, materiais, caderno de erros e desempenho) em estado vazio;
- capa e cores derivadas do matiz.

Os testes de `tests/unit/plataforma.test.ts` validam o slug, a categoria e a identidade.

## 2. Curso com conteúdo (módulo)

Quando o conteúdo estiver pronto, o curso passa a ter um **módulo**: uma pasta em `web/src/cursos/<slug>/` com um componente que monta o ambiente completo do curso. Basta indicar o módulo no catálogo, e ele é carregado sob demanda (nada dele é baixado por quem não abre o curso):

```ts
modulo: () => import('../cursos/meu-curso/CursoMeuCurso.tsx'),
numeros: [{ valor: '500', rotulo: 'questões' }],
```

As telas de estudo são compartilhadas por todos os cursos e ficam em `web/src/cursos/comum/`:
- **`AmbienteCurso.tsx`** carrega o banco do curso e define as rotas internas (aceita rotas extras).
- **`Layout.tsx`** é a moldura do curso.
- **`paginas/`** reúne as telas (painel, banco, simulados, revisão, desempenho, biblioteca).

Um módulo só precisa de uma **configuração** (`ConfigCurso`, em `web/src/plataforma/configCurso.tsx`): disciplinas, pastas de dados, modelos de simulado, áreas da prova, correção com nota líquida (itens de certo ou errado, com `minimoTotal` e `textoMinimos`), pontuação com pesos (`pesos`, para múltipla escolha: `porDisciplina` ou uma função `peso(q)`, com `minimoPercentual`, `totalOficial` e `observacao` opcionais) e páginas extras. Exemplos: `cmt-6ano/CursoCMT.tsx`, `seedf-pedagogia/config.ts`, `prf-agente-administrativo/config.ts` (dois formatos de prova e modelos de simulado que filtram por `tipos`) e `cldf-policial-legislativo/config.ts` (quatro provas de dois cargos: modelos que filtram por `provas` e peso que depende do cargo). Destaques da prova vão no próprio texto como `**negrito**`, `*itálico*` e `__sublinhado__` (ver `shared/marcas.ts`); a tela e o PDF os desenham. Os códigos de disciplina também entram em `DISCIPLINAS`, em `shared/types.ts`.

As páginas de um curso escrevem caminhos como se o curso fosse um site independente (`/questoes`, `/simulados/novo`). Para isso, importam `Link`, `NavLink`, `Navigate` e `useNavigate` de `web/src/plataforma/navegacao.tsx`, e `BaseCurso` acrescenta `/cursos/<slug>` a esses caminhos. Para sair do curso (catálogo, conta), use `LinkPlataforma`.

### O que é reutilizável

| Peça | Onde | Observação |
|---|---|---|
| Modelo de questão, correção, filtros, gerador de simulados, estatísticas, PDF | `shared/` | Disciplinas são códigos livres (`Disciplina = string`). Nomes legíveis vêm de `DISCIPLINAS`/`nomeDisciplina`. |
| Visualizador de questão, gráficos, janelas/folhas, toasts | `web/src/components/` | Independentes de curso. |
| Sistema visual (tokens, tema claro/escuro, celular) | `web/src/styles.css`, `web/src/plataforma/plataforma.css` | O curso só define o matiz. Um curso pode ter CSS próprio dentro da sua pasta. |

### Dados de cada curso

- **Conteúdo estático** (questões, textos, arquivos): fica em `web/public/cursos/<slug>/`. O CMT usa `web/public/data` e `web/public/arquivos`, que continuam como estão.
- **Progresso do usuário** (respostas, simulados, favoritos, anotações, revisão): deve ficar separado por curso no Firestore, em `usuarios/{uid}/cursos/<slug>/<coleção>/{doc}`. O CMT mantém as coleções que já usa em `usuarios/{uid}/…`.
  - A regra abaixo já está em `firestore.rules` (publicada com o curso SEEDF); confira antes de publicar um curso novo a `firestore.rules`, com as mesmas validações das coleções do CMT, e publique com `npm run deploy:regras`:

```
match /usuarios/{uid}/cursos/{curso}/{colecao}/{doc} {
  allow read, delete: if dono(uid);
  allow create, update: if dono(uid) && colecao in ['respostas', 'simulados', 'favoritos', 'anotacoes', 'revisao', 'salvos'];
}
```

  - Inclua também a nova subcoleção na rotina de exclusão de conta (`/api/auth/excluir`, em `web/src/backend.ts`).

## Checklist de publicação de um curso

1. Entrada em `CURSOS` com identidade e categoria.
2. Conteúdo revisado: gabaritos conferidos e origem de cada questão identificada (oficial ou inédita).
3. Módulo em `web/src/cursos/<slug>/` com as rotas do curso.
4. Regras do Firestore publicadas, se o curso gravar progresso.
5. `npm run typecheck`, `npm test` e `npm run build && npm run test:e2e` sem falhas.
