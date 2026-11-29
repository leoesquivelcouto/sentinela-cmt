-- Modelo de banco de dados proposto para a plataforma de preparação (CMT/PMDF – 6º ano)
-- Dialeto: PostgreSQL. Os CSV/JSON em 08_BASE_DE_DADOS/ já seguem os campos de "questao".

CREATE TABLE disciplina (
  id          SERIAL PRIMARY KEY,
  nome        TEXT NOT NULL UNIQUE            -- 'Português', 'Matemática'
);

CREATE TABLE assunto (                          -- nível 1 (ex.: 'Interpretação textual', 'Medidas')
  id            SERIAL PRIMARY KEY,
  disciplina_id INT NOT NULL REFERENCES disciplina(id),
  nome          TEXT NOT NULL,
  item_edital   TEXT,                           -- referência ao Anexo A (ex.: 'LP-3', 'MAT-4')
  prioridade    TEXT CHECK (prioridade IN ('MUITO ALTA','ALTA','MÉDIA','BAIXA')),
  UNIQUE (disciplina_id, nome)
);

CREATE TABLE subassunto (                       -- nível 2 (ex.: 'Usos dos porquês', 'MMC')
  id          SERIAL PRIMARY KEY,
  assunto_id  INT NOT NULL REFERENCES assunto(id),
  nome        TEXT NOT NULL,
  ordem_estudo INT,                             -- sequência recomendada de aprendizagem
  UNIQUE (assunto_id, nome)
);

CREATE TABLE prova (
  id             SERIAL PRIMARY KEY,
  processo_seletivo INT NOT NULL,              -- ano de aplicação (ex.: 2026)
  ano_letivo     INT NOT NULL,                  -- ano de ingresso (ex.: 2027)
  serie          TEXT NOT NULL DEFAULT '6º ano EF',
  data_aplicacao DATE,
  url_prova      TEXT,
  url_gabarito_definitivo TEXT,
  arquivo_local  TEXT,
  formato        TEXT                           -- ex.: '14 C + 1 A por disciplina'
);

CREATE TABLE texto_base (                       -- textos de apoio compartilhados por várias questões
  id        SERIAL PRIMARY KEY,
  prova_id  INT REFERENCES prova(id),
  titulo    TEXT,
  autor_fonte TEXT,
  genero    TEXT,                               -- crônica, fábula, cartaz, tirinha...
  conteudo  TEXT,
  imagem_url TEXT
);

CREATE TABLE questao (
  id            TEXT PRIMARY KEY,               -- ex.: 'CMT-PS2026-MA-17' (oficial) ou 'SIM-000123' (autoral)
  origem        TEXT NOT NULL CHECK (origem IN ('oficial','autoral')),
  prova_id      INT REFERENCES prova(id),       -- NULL para questões autorais
  numero        INT,
  disciplina_id INT NOT NULL REFERENCES disciplina(id),
  assunto_id    INT NOT NULL REFERENCES assunto(id),
  subassunto_id INT REFERENCES subassunto(id),
  texto_base_id INT REFERENCES texto_base(id),
  formato       TEXT NOT NULL CHECK (formato IN ('multipla_escolha','certo_errado_5_itens')),
  enunciado     TEXT NOT NULL,
  habilidade    TEXT,
  dificuldade   TEXT CHECK (dificuldade IN ('Fácil','Médio','Difícil')),
  anulada       BOOLEAN NOT NULL DEFAULT FALSE,
  explicacao    TEXT,                           -- resolução comentada
  observacoes   TEXT,
  criado_em     TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE alternativa (                      -- A–E (múltipla escolha) ou itens 15-A..15-E (certo/errado)
  id          SERIAL PRIMARY KEY,
  questao_id  TEXT NOT NULL REFERENCES questao(id) ON DELETE CASCADE,
  letra       CHAR(1) NOT NULL CHECK (letra IN ('A','B','C','D','E')),
  texto       TEXT NOT NULL,
  correta     BOOLEAN,                          -- múltipla escolha
  julgamento  CHAR(1) CHECK (julgamento IN ('C','E')), -- tipo A (certo/errado)
  explicacao  TEXT,
  UNIQUE (questao_id, letra)
);

CREATE TABLE tag (id SERIAL PRIMARY KEY, nome TEXT UNIQUE);   -- 'tema cívico', 'conceito ensinado no enunciado'...
CREATE TABLE questao_tag (questao_id TEXT REFERENCES questao(id), tag_id INT REFERENCES tag(id), PRIMARY KEY (questao_id, tag_id));

-- Frequência histórica: calculada a partir das questões oficiais (view).
CREATE VIEW frequencia_assunto AS
SELECT a.id AS assunto_id, a.nome, d.nome AS disciplina,
       COUNT(q.id) AS total, COUNT(DISTINCT p.processo_seletivo) AS n_provas,
       STRING_AGG(DISTINCT p.processo_seletivo::TEXT, ', ') AS anos
FROM assunto a JOIN disciplina d ON d.id = a.disciplina_id
LEFT JOIN questao q ON q.assunto_id = a.id AND q.origem = 'oficial'
LEFT JOIN prova p ON p.id = q.prova_id
GROUP BY a.id, a.nome, d.nome;

-- Simulados e desempenho
CREATE TABLE aluno (id SERIAL PRIMARY KEY, nome TEXT, email TEXT UNIQUE, data_nascimento DATE, grupo TEXT CHECK (grupo IN ('dependente_PM','comunidade')), criado_em TIMESTAMPTZ DEFAULT now());
CREATE TABLE simulado (id SERIAL PRIMARY KEY, titulo TEXT, tipo TEXT CHECK (tipo IN ('prova_anterior','simulado_completo','treino_por_assunto')), duracao_min INT DEFAULT 180, criado_em TIMESTAMPTZ DEFAULT now());
CREATE TABLE simulado_questao (simulado_id INT REFERENCES simulado(id), questao_id TEXT REFERENCES questao(id), ordem INT, PRIMARY KEY (simulado_id, questao_id));
CREATE TABLE tentativa (id SERIAL PRIMARY KEY, aluno_id INT REFERENCES aluno(id), simulado_id INT REFERENCES simulado(id), inicio TIMESTAMPTZ, fim TIMESTAMPTZ, nota_lp NUMERIC(5,2), nota_mat NUMERIC(5,2));
CREATE TABLE resposta (
  tentativa_id INT REFERENCES tentativa(id) ON DELETE CASCADE,
  questao_id   TEXT REFERENCES questao(id),
  item         CHAR(1),                         -- NULL na múltipla escolha; 'A'..'E' no certo/errado
  resposta     CHAR(1),                         -- letra marcada ou 'C'/'E'
  correta      BOOLEAN,
  pontos       NUMERIC(4,2),                    -- 1,0 por questão de múltipla escolha; 0,2 por item C/E (regra do edital)
  tempo_seg    INT,
  PRIMARY KEY (tentativa_id, questao_id, item)
);
-- Domínio por assunto (para trilhas adaptativas)
CREATE VIEW dominio_aluno_assunto AS
SELECT t.aluno_id, q.assunto_id, AVG(CASE WHEN r.correta THEN 1 ELSE 0 END) AS taxa_acerto, COUNT(*) AS n_respostas
FROM resposta r JOIN tentativa t ON t.id = r.tentativa_id JOIN questao q ON q.id = r.questao_id
GROUP BY t.aluno_id, q.assunto_id;
