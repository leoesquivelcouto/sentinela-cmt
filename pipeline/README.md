# Pipeline de dados (Python)

Scripts que montaram o banco de questões a partir dos PDFs oficiais das provas (PyMuPDF e Pillow).

| Script | Função |
|---|---|
| `extract_q.py` / `extract_f.py` | Segmenta cada prova em textos-base, questões e redação pela geometria do PDF (colunas, cabeçalhos) e recorta figuras, tabelas e gráficos |
| `render_figs.py` | Renderiza os recortes e monta folhas de contato para revisão visual |
| `clean.py` | Reconstrói parágrafos e remove numeração de linhas |
| `validate.py` | Confere se cada questão original tem exatamente 2 inéditas e se gabaritos e formatos estão consistentes |
| `textos_lp.py` | Política editorial dos textos-base (reproduzir, resumir ou citar só a referência) |
| `overrides.json` | Transcrições revisadas à mão (frações, potências, fórmulas) e ajustes de figuras |
| `build_docx.py` | Gera o banco consolidado em DOCX |
| `export_platform.py` | Exporta o JSON usado pela plataforma e a auditoria estrutural |
| `audit_semantic.py` | Recalcula as contas das resoluções e confere se batem com o gabarito |

Os dados das questões inéditas (`data/*.json`) e os PDFs de origem ficam fora do repositório. O resultado final está em `web/public/data/`.
