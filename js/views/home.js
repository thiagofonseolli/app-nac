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

    el.innerHTML = `
      <section class="saudacao">
        <p class="data">${e(NAC.hoje())}</p>
        <p class="sobre-nac">${e(NAC.textos.nac_sobre || NAC.sobrePadrao)}</p>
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
    el.querySelectorAll('[data-membro]').forEach(b => b.addEventListener('click', () => this.abrirMembro(b.dataset.membro)));
  },

  iniciais(nome) {
    return (nome.match(/\p{L}+/gu) || ['?']).map(p => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
  },

  avatar(m, classe) {
    const e = NAC.esc;
    return `<span class="${classe}" aria-hidden="true">${m.foto_url ? `<img src="${e(m.foto_url)}" alt="" loading="lazy">` : e(this.iniciais(m.nome))}</span>`;
  },

  /* Cartão: só foto, nome e função. O resto abre no popup (abrirMembro). */
  htmlMembro(m) {
    const e = NAC.esc;
    return `
      <button type="button" class="membro ${NAC.areas[m.area] ? `area-${e(m.area)}` : ''}" data-membro="${e(m.id)}" aria-haspopup="dialog">
        ${this.avatar(m, 'avatar')}
        <span class="membro-info">
          <strong>${e(m.nome)}</strong>
          ${m.funcao ? `<span class="funcao">${e(m.funcao)}</span>` : ''}
        </span>
      </button>`;
  },

  abrirMembro(id) {
    const m = NAC.equipe.find(x => x.id === id);
    if (!m) return;
    const e = NAC.esc;
    const area = NAC.areas[m.area];
    let d = document.getElementById('popup-membro');
    if (!d) {
      d = Object.assign(document.createElement('dialog'), { id: 'popup-membro', className: 'popup' });
      document.body.appendChild(d);
      d.addEventListener('click', (ev) => { if (ev.target === d || ev.target.closest('[data-fechar]')) d.close(); });
    }
    d.className = `popup ${area ? `area-${m.area}` : ''}`;
    d.innerHTML = `
      <button type="button" class="popup-fechar" data-fechar aria-label="Fechar">×</button>
      <div class="popup-corpo">
        ${this.avatar(m, 'avatar grande')}
        <h2>${e(m.nome)}</h2>
        ${m.funcao ? `<p class="funcao">${e(m.funcao)}</p>` : ''}
        ${area ? `<span class="chip">${e(area.nome)}</span>` : ''}
        ${m.descricao ? `<p class="popup-texto">${e(m.descricao)}</p>` : ''}
      </div>`;
    d.showModal();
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
