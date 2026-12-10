# App Rotina NAC

Base em HTML, CSS e JavaScript puro (sem build). Abra `index.html` no navegador.

No ar em https://thiagofonseolli.github.io/app-nac/ (GitHub Pages, branch `main`). Banco e login: Supabase, cliente em `NAC.db` (`js/supabase.js`).

```
index.html          estrutura da página (topo com ondas e logo)
css/styles.css      cores da identidade visual (variáveis em :root) e estilos
js/supabase.js      conexão com o Supabase (NAC.db)
js/data.js          turmas e atalhos de exemplo
js/store.js         turma selecionada (salva no navegador) e utilitários
js/views/home.js    página inicial pública: turmas com área, dias, horário e local
js/views/em-breve.js tela provisória das funcionalidades
js/views/admin.js   painel de administração (#/admin): turmas, alunos, instrutores
supabase/*.sql      scripts do banco (rodar no SQL Editor do Supabase)
js/app.js           roteador (#/ e #/turma/<id>/<acao>)
assets/logo-nac.png logo recortada da identidade visual
```

Ao alterar CSS/JS, troque o `?v=...` em todos os links do `index.html` (ex.: `?v=20261210b`) para os navegadores baixarem a versão nova em vez da guardada em cache.

Nova funcionalidade: crie `js/views/<nome>.js`, inclua o `<script>` em `index.html` e registre em `telas` no `js/app.js`.

## Painel de administração

Acesse `#/admin` (link "Administração" no rodapé) e digite a senha. A senha não fica no código: ela é a senha do usuário `admin@nac.app` no Supabase Auth, e as regras RLS só liberam os dados para quem está na tabela `admins`.

Configuração (uma vez):
1. Supabase → Authentication → Users → Add user → Create new user: e-mail `admin@nac.app`, a senha escolhida, marque "Auto Confirm User".
2. Supabase → SQL Editor → cole e rode `supabase/01-painel-admin.sql`.
3. Para a página inicial pública, rode também `supabase/02-pagina-publica.sql` (libera para visitantes só nome, área, dias, horário e local das turmas).
4. Rode `supabase/03-arte-e-cultura.sql` (une as áreas Arte e Cultura). Em banco novo não precisa: o 01 já cria assim.

Trocar a senha: Authentication → Users → admin@nac.app → Reset/Update password.
