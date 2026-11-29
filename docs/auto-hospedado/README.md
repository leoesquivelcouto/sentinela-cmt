# Versão auto-hospedada (opcional)

Implementação alternativa do back-end como API REST própria, para quem preferir não usar o Firebase:
- Node.js 22+ com Express 5;
- SQLite embutido (`node:sqlite`);
- senhas com scrypt e sessões em cookie httpOnly;
- validação com Zod, proteção CSRF e limitação de tentativas de login.

O arquivo `api.test.ts` tem 14 testes de integração dessa API: autenticação, CSRF, isolamento entre usuários, apuração de simulados e persistência.

A versão publicada no GitHub Pages usa Firebase (`web/src/backend.ts`), que expõe as mesmas operações para a interface.
