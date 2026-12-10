/* Página da turma no painel (#/admin/turma/<id>): detalhes e aulas.
   Cada aula aparece como "Aula N" + data do lançamento, em ordem crescente.
   Só é aberta depois do login (NAC.views.admin.abrir). */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.adminTurma = {
  /* ctx: de onde a página é aberta. Painel (#/admin) ou área do instrutor (#/instrutor). */
  ctxPadrao() { return { base: '#/admin', dados: NAC.views.admin.dados, voltar: '‹ Voltar ao painel', semAlunos: 'Matricule alunos na aba Alunos do painel.' }; },

  async render(el, turmaId, ctx) {
    this.el = el;
    this.turmaId = turmaId;
    this.ctx = ctx || this.ctxPadrao();
    await this.carregar();
    this.desenhar();
  },

  async carregar() {
    const { data, error } = await NAC.db.from('aulas').select('id, data, criado_em')
      .eq('turma_id', this.turmaId).order('data').order('criado_em');
    this.erro = error ? 'Não foi possível carregar as aulas: ' + error.message : '';
    this.aulas = (data || []).sort((x, y) => (x.data + x.criado_em).localeCompare(y.data + y.criado_em));
  },

  dataBR(iso) {
    const [a, m, d] = String(iso).split('-');
    return d && m && a ? `${d}/${m}/${a}` : iso;
  },

  hojeISO() {
    const h = new Date();
    return new Date(h.getTime() - h.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  },

  desenhar(aviso, erro) {
    const e = NAC.esc;
    const adm = this.ctx, base = adm.base;
    const t = adm.dados.turmas.find(x => x.id === this.turmaId);
    if (!t) {
      this.el.innerHTML = `
        <a class="voltar" href="${base}">${e(adm.voltar)}</a>
        <section class="vazio"><p>Turma não encontrada.</p></section>`;
      return;
    }
    const inst = adm.dados.instrutores.find(i => i.id === t.instrutor_id);
    const alunos = adm.dados.alunos.filter(a => a.matriculas.some(m => m.turma_id === t.id));
    const area = NAC.areas[t.area];
    this.el.innerHTML = `
      <a class="voltar" href="${base}">${e(adm.voltar)}</a>
      <section class="saudacao">
        ${area ? `<span class="chip area-${e(t.area)}">${e(area.nome)}</span>` : ''}
        <h1>${e(t.nome)}</h1>
        <p>${[[t.dias, t.hora].filter(Boolean).join(' · '), t.local, inst ? `Instrutor: ${inst.nome}` : 'Sem instrutor',
              `${alunos.length} aluno${alunos.length === 1 ? '' : 's'}`].filter(Boolean).map(e).join(' · ')}</p>
      </section>

      ${erro || this.erro ? `<p class="adm-erro" role="alert">${e(erro || this.erro)}</p>` : ''}
      ${aviso ? `<p class="adm-aviso" role="status">${e(aviso)}</p>` : ''}

      <div class="adm-barra">
        <h2>Aulas</h2>
        <form class="lancar-aula" id="lancar" novalidate>
          <label for="data-aula">Data</label>
          <input id="data-aula" type="date" value="${this.hojeISO()}" required>
          <button class="botao" type="submit">+ Lançar aula</button>
        </form>
      </div>
      ${this.aulas.length ? `
        <ul class="grade-aulas">
          ${this.aulas.map((a, i) => `
            <li class="aula">
              <a class="aula-link" href="${base}/turma/${e(this.turmaId)}/aula/${e(a.id)}">
                <span class="aula-num">Aula ${i + 1}</span>
                <span class="aula-data">${e(this.dataBR(a.data))}</span>
              </a>
              <button type="button" class="link perigo aula-excluir" data-excluir="${e(a.id)}" aria-label="Excluir aula ${i + 1}">Excluir</button>
            </li>`).join('')}
        </ul>`
        : '<section class="vazio"><p>Nenhuma aula lançada ainda.</p></section>'}
    `;

    this.el.querySelector('#lancar').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const data = this.el.querySelector('#data-aula').value;
      if (!data) return;
      const botao = ev.target.querySelector('button'); botao.disabled = true; botao.textContent = 'Lançando…';
      const { data: nova, error } = await NAC.db.from('aulas').insert({ turma_id: this.turmaId, data }).select('id').single();
      if (error) { await this.carregar(); this.desenhar('', 'Não foi possível lançar a aula: ' + error.message); return; }
      location.hash = `${this.ctx.base}/turma/${this.turmaId}/aula/${nova.id}`;   // abre o registro da aula
    });

    // Excluir pede confirmação no próprio botão (2º clique confirma)
    this.el.querySelectorAll('[data-excluir]').forEach(b => b.addEventListener('click', async () => {
      if (!b.classList.contains('confirmar')) {
        b.classList.add('confirmar'); b.textContent = 'Confirmar?';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = 'Excluir'; } }, 4000);
        return;
      }
      b.disabled = true;
      const { error } = await NAC.db.from('aulas').delete().eq('id', b.dataset.excluir);
      await this.carregar();
      if (error) this.desenhar('', 'Não foi possível excluir: ' + error.message);
      else this.desenhar('Aula excluída.');
    }));
  }
};
