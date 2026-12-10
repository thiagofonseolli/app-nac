# App Rotina NAC

Base em HTML, CSS e JavaScript puro (sem build). Abra `index.html` no navegador.

No ar em https://thiagofonseolli.github.io/app-nac/ (GitHub Pages, branch `main`). Banco e login: Supabase, cliente em `NAC.db` (`js/supabase.js`).

```
index.html          estrutura da página (topo com ondas e logo)
css/styles.css      cores da identidade visual (variáveis em :root) e estilos
js/supabase.js      conexão com o Supabase (NAC.db)
js/data.js          turmas e atalhos de exemplo
js/store.js         turma selecionada (salva no navegador) e utilitários
js/views/home.js    página inicial com seleção de turma
js/views/em-breve.js tela provisória das funcionalidades
js/app.js           roteador (#/ e #/turma/<id>/<acao>)
assets/logo-nac.png logo recortada da identidade visual
```

Nova funcionalidade: crie `js/views/<nome>.js`, inclua o `<script>` em `index.html` e registre em `telas` no `js/app.js`.
