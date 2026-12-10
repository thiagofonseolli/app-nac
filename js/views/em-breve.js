/* Tela provisória para funcionalidades ainda não construídas.
   Substitua por uma view própria (ex.: js/views/chamada.js) e registre em js/app.js. */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.emBreve = {
  render(el, { turma, acao }) {
    const e = NAC.esc;
    el.innerHTML = `
      <section class="saudacao">
        <p class="data">${e(turma ? turma.nome : '')}</p>
        <h1>${e(acao ? acao.label : 'Página')}</h1>
      </section>
      <section class="vazio">
        <p>Esta funcionalidade ainda vai ser construída.</p>
        <a class="botao" href="#/">Voltar ao início</a>
      </section>
    `;
  }
};
