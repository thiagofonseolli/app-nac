/* Roteador simples por hash:
     #/                          → tela inicial
     #/turma/<turmaId>/<acaoId>  → tela da ação (chamada, plano, registro, alunos)
     #/admin                     → painel de administração (senha)
     #/admin/turma/<turmaId>     → detalhes da turma e aulas (admin)
     #/admin/turma/<t>/aula/<a>  → registro da aula: atividades, presença e avaliações (admin)
     #/instrutor[/turma/<t>[/aula/<a>]] → área do instrutor (só as turmas dele)
     #/familia                   → área da família (código do aluno: presença e avaliações)
     #/figurinos[/<pastaId>]     → acervo de figurinos (código de acesso; pastas e fotos)
     #/auditorio                 → reserva de auditório/audiovisual (e-mail + código; calendário)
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
    document.body.classList.remove('pagina-inicial');   // a home liga de novo (Aparência do app)
    NAC.aparencia.limpar();
    const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (partes[0] === 'admin') {
      NAC.views.admin.render(el, { turmaId: partes[1] === 'turma' ? partes[2] : null, aulaId: partes[3] === 'aula' ? partes[4] : null });
    } else if (partes[0] === 'familia') {
      NAC.views.familia.render(el);
    } else if (partes[0] === 'figurinos') {
      NAC.views.figurinos.render(el, { pastaId: partes[1] || null });
    } else if (partes[0] === 'auditorio') {
      NAC.views.auditorio.render(el);
    } else if (partes[0] === 'instrutor') {
      NAC.views.instrutor.render(el, { turmaId: partes[1] === 'turma' ? partes[2] : null, aulaId: partes[3] === 'aula' ? partes[4] : null });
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
