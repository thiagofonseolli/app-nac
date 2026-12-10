/* Tela inicial: saudação, seleção de turma, painel e lista de turmas */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.home = {
  async render(el) {
    const e = NAC.esc;
    el.innerHTML = '<section class="saudacao"><p class="data">Carregando turmas…</p></section>';
    await NAC.carregarTurmas();
    if (!NAC.turmas.length) {
      el.innerHTML = `
        <section class="saudacao">
          <p class="data">${e(NAC.hoje())}</p>
          <h1>Olá, instrutor!</h1>
        </section>
        <section class="vazio">
          <p>Nenhuma turma cadastrada ainda. As turmas criadas no painel de administração aparecem aqui.</p>
          <a class="botao" href="#/admin">Ir para a administração</a>
        </section>`;
      return;
    }
    el.innerHTML = `
      <section class="saudacao">
        <p class="data">${e(NAC.hoje())}</p>
        <h1>Olá, instrutor!</h1>
        <p>Escolha a turma para ver a rotina de hoje.</p>
      </section>

      <section class="seletor">
        <svg class="aneis" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#FFC414" stroke-width="18"/>
          <circle cx="100" cy="100" r="58" fill="none" stroke="#1E90D2" stroke-width="18"/>
        </svg>
        <label for="turma">Selecionar turma</label>
        <div class="select-wrap">
          <select id="turma">
            <option value="">Toque para escolher…</option>
            ${NAC.turmas.map(t => `<option value="${e(t.id)}">${e([t.nome, [t.dias, t.hora].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}</option>`).join('')}
          </select>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
        </div>
      </section>

      <section class="painel" id="painel" aria-live="polite" hidden></section>

      <section class="saudacao">
        <h2>Minhas turmas</h2>
      </section>
      <div class="grade-turmas" id="grade"></div>
    `;

    const select = el.querySelector('#turma');
    select.addEventListener('change', () => this.selecionar(el, select.value));
    this.selecionar(el, NAC.store.getTurmaId());
  },

  selecionar(el, id) {
    NAC.store.setTurmaId(id);
    el.querySelector('#turma').value = id;
    this.renderPainel(el.querySelector('#painel'), NAC.store.getTurma(id));
    this.renderGrade(el.querySelector('#grade'), id, el);
  },

  renderPainel(painel, t) {
    const e = NAC.esc;
    if (!t) { painel.hidden = true; painel.innerHTML = ''; return; }
    painel.hidden = false;
    painel.innerHTML = `
      <div class="painel-topo">
        <div class="info area-${e(t.area)}">
          <span class="chip">${e(NAC.areas[t.area].nome)}</span>
          <h2>${e(t.nome)}</h2>
          <p>${[t.dias, t.hora, t.local, `${t.alunos} aluno${t.alunos === 1 ? '' : 's'}`].filter(Boolean).map(e).join(' · ')}</p>
        </div>
      </div>
      <div class="acoes">
        ${NAC.acoes.map(a => `
          <a class="acao" href="#/turma/${e(t.id)}/${e(a.id)}">
            <span class="icone" style="background:${a.cor}"><svg viewBox="0 0 24 24" aria-hidden="true">${a.icone}</svg></span>
            ${e(a.label)}
          </a>`).join('')}
      </div>
    `;
  },

  renderGrade(grade, selId, el) {
    const e = NAC.esc;
    grade.innerHTML = NAC.turmas.map(t => `
      <button type="button" class="cartao area-${e(t.area)} ${t.id === selId ? 'ativo' : ''}" data-id="${e(t.id)}" aria-pressed="${t.id === selId}">
        <span class="faixa" aria-hidden="true"></span>
        <span class="corpo">
          <span class="chip">${e(NAC.areas[t.area].nome)}</span>
          <span class="nome">${e(t.nome)}</span>
          <span class="linha">${e([t.dias, t.hora].filter(Boolean).join(' · ') || 'Horário a definir')}</span>
          <span class="linha menor">${[t.local, `${t.alunos} aluno${t.alunos === 1 ? '' : 's'}`].filter(Boolean).map(e).join(' · ')}</span>
        </span>
      </button>`).join('');
    grade.querySelectorAll('.cartao').forEach(b =>
      b.addEventListener('click', () => {
        this.selecionar(el, b.dataset.id);
        el.querySelector('#painel').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
  }
};
