/* Página inicial pública: turmas cadastradas com área, dias, horário e local.
   Nenhum dado de aluno ou contato aparece aqui (isso fica só em #/admin). */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.home = {
  filtro: '',

  async render(el) {
    const e = NAC.esc;
    el.innerHTML = '<section class="saudacao"><p class="data">Carregando turmas…</p></section>';
    await Promise.all([NAC.carregarTurmas(), NAC.carregarEquipe(), NAC.carregarTextos()]);

    const sobre = document.getElementById('sobre-nac');
    sobre.textContent = NAC.textos.nac_sobre || NAC.sobrePadrao;
    sobre.hidden = false;

    el.innerHTML = `
      <section class="saudacao">
        <p class="data">${e(NAC.hoje())}</p>
        <h1>Nossas turmas</h1>
        <p>Esporte, arte e cultura: veja os dias, horários e locais de cada turma.</p>
      </section>
      ${NAC.turmas.length ? `
        <nav class="adm-abas" aria-label="Filtrar por área">
          <button type="button" data-area="" aria-pressed="${!this.filtro}">Todas</button>
          ${Object.entries(NAC.areas).map(([id, a]) => `
            <button type="button" data-area="${e(id)}" aria-pressed="${this.filtro === id}">${e(a.nome)}</button>`).join('')}
        </nav>
        <div class="grade-turmas" id="grade"></div>`
      : `<section class="vazio">
          <p>${NAC.turmasErro ? 'Não foi possível carregar as turmas agora. Tente recarregar a página.' : 'Nenhuma turma cadastrada ainda.'}</p>
        </section>`}

      <section class="saudacao equipe-titulo">
        <h2>Nossa Equipe</h2>
        <p class="texto-livre">${e(NAC.textos.equipe_intro || 'Conheça as pessoas que fazem o NAC acontecer.')}</p>
      </section>
      ${NAC.equipe.length ? `<div class="grade-equipe">${NAC.equipe.map(m => this.htmlMembro(m)).join('')}</div>`
        : '<section class="vazio"><p>Em breve, a apresentação da nossa equipe.</p></section>'}
    `;
    el.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => {
      this.filtro = b.dataset.area;
      el.querySelectorAll('[data-area]').forEach(x => x.setAttribute('aria-pressed', x === b));
      this.renderGrade(el.querySelector('#grade'));
    }));
    this.renderGrade(el.querySelector('#grade'));
  },

  htmlMembro(m) {
    const e = NAC.esc;
    const iniciais = (m.nome.match(/\p{L}+/gu) || ['?']).map(p => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
    const area = NAC.areas[m.area];
    return `
      <article class="membro ${area ? `area-${e(m.area)}` : ''}">
        <span class="avatar" aria-hidden="true">${m.foto_url ? `<img src="${e(m.foto_url)}" alt="" loading="lazy">` : e(iniciais)}</span>
        <div class="membro-info">
          <strong>${e(m.nome)}</strong>
          ${m.funcao ? `<span class="funcao">${e(m.funcao)}</span>` : ''}
          ${area ? `<span class="chip">${e(area.nome)}</span>` : ''}
          ${m.descricao ? `<p>${e(m.descricao)}</p>` : ''}
        </div>
      </article>`;
  },

  renderGrade(grade) {
    if (!grade) return;
    const e = NAC.esc;
    const lista = NAC.turmas.filter(t => !this.filtro || t.area === this.filtro);
    grade.innerHTML = lista.length ? lista.map(t => `
      <article class="cartao estatico area-${e(t.area)}">
        <span class="faixa" aria-hidden="true"></span>
        <span class="corpo">
          <span class="chip">${e((NAC.areas[t.area] || {}).nome || '')}</span>
          <span class="nome">${e(t.nome)}</span>
          <span class="linha">${e([t.dias, t.hora].filter(Boolean).join(' · ') || 'Horário a definir')}</span>
          <span class="linha menor">${e(t.local || 'Local a definir')}</span>
        </span>
      </article>`).join('')
      : '<p class="dica">Nenhuma turma nesta área.</p>';
  }
};
