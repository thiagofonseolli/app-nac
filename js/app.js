/* Roteador simples por hash:
     #/                          → tela inicial
     #/turma/<turmaId>/<acaoId>  → tela da ação (chamada, plano, registro, alunos)
     #/admin                     → painel de administração (senha)
   Para criar uma funcionalidade: crie js/views/<nome>.js e registre em "telas". */
(function () {
  const el = document.getElementById('conteudo');

  const telas = {
    // chamada: NAC.views.chamada,
    // plano:   NAC.views.plano,
    // registro: NAC.views.registro,
    // alunos:  NAC.views.alunos,
  };

  function rotear() {
    document.getElementById('sobre-nac').hidden = true;   // só a página inicial mostra
    const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (partes[0] === 'admin') {
      NAC.views.admin.render(el);
    } else if (partes[0] === 'turma' && partes[1]) {
      const turma = NAC.store.getTurma(partes[1]);
      const acao = NAC.acoes.find(a => a.id === partes[2]);
      const view = (acao && telas[acao.id]) || NAC.views.emBreve;
      view.render(el, { turma, acao });
    } else {
      NAC.views.home.render(el);
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', rotear);
  rotear();
})();
