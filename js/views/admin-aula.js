/* Registro da aula (#/admin/turma/<turmaId>/aula/<aulaId>):
   - atividades do dia (A1, A2, A3... pela ordem de lançamento)
   - tabela dos alunos (numerados, nomes à esquerda) com colunas de Presença,
     Habilidades socioemocionais, cada atividade e Observações.
   Cada toque salva na hora; tocar de novo na opção marcada desmarca. */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.adminAula = {
  /* Opções de cada grupo de botões: [valor no banco, texto, classe de cor] */
  opcoes: {
    /* [valor no banco, texto completo, classe de cor, sigla mostrada na tabela] */
    presenca:         [['presenca', 'Presença', 'ok', 'P'], ['falta', 'Falta', 'ruim', 'F']],
    socioemocional:   [['iniciando', 'Iniciando', 'inicio', 'I'], ['em_consolidacao', 'Em consolidação', 'meio', 'EC'], ['consolidado', 'Consolidado', 'ok', 'C']],
    atividade:        [['em_desenvolvimento', 'Em desenvolvimento', 'meio', 'ED'], ['consolidado', 'Consolidado', 'ok', 'C']]
  },
  grupos: [
    ['presenca', 'Presença'],
    ['socioemocional', 'Habilidades socioemocionais']
  ],

  async render(el, turmaId, aulaId, ctx) {
    this.el = el; this.turmaId = turmaId; this.aulaId = aulaId;
    this.ctx = ctx || NAC.views.adminTurma.ctxPadrao();
    el.innerHTML = '<section class="saudacao"><p class="data">Carregando aula…</p></section>';
    await this.carregar();
    this.desenhar();
  },

  async carregar() {
    const db = NAC.db;
    const [aulas, ativ, regs] = await Promise.all([
      db.from('aulas').select('id, data, criado_em').eq('turma_id', this.turmaId),
      db.from('aula_atividades').select('id, descricao, criado_em').eq('aula_id', this.aulaId).order('criado_em'),
      db.from('aula_registros').select('aluno_id, presenca, socioemocional, observacoes').eq('aula_id', this.aulaId)
    ]);
    const ordem = (x, y) => (String(x.data || '') + x.criado_em).localeCompare(String(y.data || '') + y.criado_em);
    const lista = (aulas.data || []).sort(ordem);
    this.numero = lista.findIndex(a => a.id === this.aulaId) + 1;
    this.aula = lista.find(a => a.id === this.aulaId) || null;
    this.atividades = (ativ.data || []).sort((x, y) => x.criado_em.localeCompare(y.criado_em));
    this.registros = Object.fromEntries((regs.data || []).map(r => [r.aluno_id, r]));
    this.avaliacoes = {};
    if (this.atividades.length) {
      const av = await db.from('atividade_avaliacoes').select('atividade_id, aluno_id, status').in('atividade_id', this.atividades.map(a => a.id));
      (av.data || []).forEach(a => { this.avaliacoes[a.atividade_id + '|' + a.aluno_id] = a.status; });
      if (av.error) this.erro = av.error.message;
    }
    const erro = aulas.error || ativ.error || regs.error;
    this.erro = erro ? 'Não foi possível carregar a aula: ' + erro.message : (this.erro ? 'Não foi possível carregar as avaliações: ' + this.erro : '');
  },

  botoes(tipo, chave, atual, rotulo) {
    const e = NAC.esc;
    return `
      <div class="seg" role="group" aria-label="${e(rotulo)}">
        ${this.opcoes[tipo].map(([valor, texto, cor, sigla]) => `
          <button type="button" class="seg-${cor}" data-chave="${e(chave)}" data-valor="${valor}" aria-pressed="${atual === valor}" title="${e(texto)}" aria-label="${e(texto)}">${e(sigla)}</button>`).join('')}
      </div>`;
  },

  desenhar(aviso, erro) {
    const e = NAC.esc;
    const adm = this.ctx;
    const t = adm.dados.turmas.find(x => x.id === this.turmaId);
    const voltar = `<a class="voltar" href="${adm.base}/turma/${e(this.turmaId)}">‹ Voltar à turma</a>`;
    if (!t || !this.aula) {
      this.el.innerHTML = `${voltar}<section class="vazio"><p>Aula não encontrada.</p></section>`;
      return;
    }
    const alunos = adm.dados.alunos.filter(a => a.matriculas.some(m => m.turma_id === t.id));
    const dataBR = NAC.views.adminTurma.dataBR(this.aula.data);

    this.el.innerHTML = `
      ${voltar}
      <section class="saudacao">
        <p class="data">${e(t.nome)}</p>
        <h1>Aula ${this.numero} · ${e(dataBR)}</h1>
      </section>

      ${erro || this.erro ? `<p class="adm-erro" role="alert">${e(erro || this.erro)}</p>` : ''}
      ${aviso ? `<p class="adm-aviso" role="status">${e(aviso)}</p>` : ''}

      <section class="adm-form">
        <h2>Atividades do dia</h2>
        ${this.atividades.length ? `
          <ol class="atividades">
            ${this.atividades.map((a, i) => `
              <li><span class="ativ-cod">A${i + 1}</span><span class="ativ-desc">${e(a.descricao)}</span>
                <button type="button" class="link perigo" data-excluir-ativ="${e(a.id)}">Excluir</button></li>`).join('')}
          </ol>` : '<p class="dica">Nenhuma atividade lançada. As atividades aparecem como A1, A2, A3… na lista de alunos.</p>'}
        <form class="nova-ativ" id="nova-ativ" novalidate>
          <label for="ativ" class="sr-only">Nova atividade</label>
          <input id="ativ" type="text" placeholder="Descreva a atividade A${this.atividades.length + 1}" autocomplete="off">
          <button class="botao" type="submit">+ Adicionar</button>
        </form>
      </section>

      <div class="adm-barra">
        <h2>Alunos</h2>
        <span class="salvo" id="salvo" role="status" aria-live="polite"></span>
      </div>
      ${alunos.length ? `
        <p class="legenda">
          <span><b>P</b> Presença</span><span><b>F</b> Falta</span>
          <span><b>I</b> Iniciando</span><span><b>EC</b> Em consolidação</span><span><b>C</b> Consolidado</span>
          <span><b>ED</b> Em desenvolvimento</span>
        </p>
        <div class="tabela-rolagem">
          <table class="tabela-aula">
            <thead>
              <tr>
                <th class="col-num" scope="col">Nº</th>
                <th class="col-nome" scope="col">Aluno</th>
                ${this.grupos.map(([, rotulo]) => `<th scope="col">${e(rotulo)}</th>`).join('')}
                ${this.atividades.map((a, i) => `<th scope="col" title="${e(a.descricao)}">A${i + 1}</th>`).join('')}
                <th class="col-obs" scope="col">Observações</th>
              </tr>
            </thead>
            <tbody>
              ${alunos.map((al, n) => {
                const r = this.registros[al.id] || {};
                return `
                <tr>
                  <td class="col-num">${n + 1}</td>
                  <th class="col-nome" scope="row">${e(al.nome)}</th>
                  ${this.grupos.map(([campo, rotulo]) => `<td>${this.botoes(campo, `${campo}|${al.id}`, r[campo], `${rotulo} de ${al.nome}`)}</td>`).join('')}
                  ${this.atividades.map((a, i) => `<td>${this.botoes('atividade', `ativ|${a.id}|${al.id}`, this.avaliacoes[a.id + '|' + al.id], `Atividade A${i + 1} de ${al.nome}`)}</td>`).join('')}
                  <td class="col-obs"><textarea rows="1" data-obs="${e(al.id)}" aria-label="Observações de ${e(al.nome)}" placeholder="Observações">${e(r.observacoes || '')}</textarea></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`
        : `<section class="vazio"><p>Nenhum aluno matriculado nesta turma. ${e(adm.semAlunos)}</p></section>`}
    `;
    this.ligar();
  },

  ligar() {
    const el = this.el;
    el.querySelector('#nova-ativ').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const campo = el.querySelector('#ativ');
      const descricao = campo.value.trim();
      if (!descricao) { campo.focus(); return; }
      const botao = ev.target.querySelector('button'); botao.disabled = true;
      const { error } = await NAC.db.from('aula_atividades').insert({ aula_id: this.aulaId, descricao });
      await this.carregar();
      if (error) this.desenhar('', 'Não foi possível adicionar a atividade: ' + error.message);
      else { this.desenhar(); el.querySelector('#ativ').focus(); }
    });

    el.querySelectorAll('[data-excluir-ativ]').forEach(b => b.addEventListener('click', async () => {
      if (!b.classList.contains('confirmar')) {
        b.classList.add('confirmar'); b.textContent = 'Confirmar?';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = 'Excluir'; } }, 4000);
        return;
      }
      b.disabled = true;
      const { error } = await NAC.db.from('aula_atividades').delete().eq('id', b.dataset.excluirAtiv);
      await this.carregar();
      if (error) this.desenhar('', 'Não foi possível excluir: ' + error.message);
      else this.desenhar('Atividade excluída.');
    }));

    el.querySelectorAll('[data-chave]').forEach(b => b.addEventListener('click', () => this.marcar(b)));

    // Observações: salvam sozinhas 1s depois de parar de digitar (e ao sair do campo)
    el.querySelectorAll('[data-obs]').forEach(t => {
      let timer;
      const salvar = () => { clearTimeout(timer); this.salvarObs(t); };
      t.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(salvar, 1000); });
      t.addEventListener('blur', salvar);
    });
  },

  async salvarObs(campo) {
    const aluno_id = campo.dataset.obs;
    const valor = campo.value.trim() || null;
    if (((this.registros[aluno_id] || {}).observacoes || null) === valor) return;
    const { error } = await NAC.db.from('aula_registros').upsert(
      { aula_id: this.aulaId, aluno_id, observacoes: valor, atualizado_em: new Date().toISOString() },
      { onConflict: 'aula_id,aluno_id' });
    if (!error) this.registros[aluno_id] = { ...(this.registros[aluno_id] || {}), observacoes: valor };
    this.avisar(error);
  },

  avisar(error) {
    const salvo = this.el.querySelector('#salvo');
    if (!salvo) return;
    if (error) {
      salvo.textContent = 'Não foi possível salvar: ' + error.message;
      salvo.classList.add('erro');
    } else {
      salvo.classList.remove('erro');
      salvo.textContent = 'Salvo ✓';
      clearTimeout(this._salvoTimer);
      this._salvoTimer = setTimeout(() => { if (salvo.isConnected) salvo.textContent = ''; }, 1800);
    }
  },

  async marcar(botao) {
    const grupo = botao.closest('.seg');
    const anterior = grupo.querySelector('[aria-pressed="true"]');
    const valor = botao.getAttribute('aria-pressed') === 'true' ? null : botao.dataset.valor;   // 2º toque desmarca
    grupo.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === botao && valor !== null)));

    const partes = botao.dataset.chave.split('|');
    const agora = new Date().toISOString();
    let resp;
    if (partes[0] === 'ativ') {
      const [, atividade_id, aluno_id] = partes;
      resp = valor === null
        ? await NAC.db.from('atividade_avaliacoes').delete().eq('atividade_id', atividade_id).eq('aluno_id', aluno_id)
        : await NAC.db.from('atividade_avaliacoes').upsert({ atividade_id, aluno_id, status: valor, atualizado_em: agora }, { onConflict: 'atividade_id,aluno_id' });
      if (!resp.error) this.avaliacoes[atividade_id + '|' + aluno_id] = valor;
    } else {
      const [campo, aluno_id] = partes;
      resp = await NAC.db.from('aula_registros').upsert({ aula_id: this.aulaId, aluno_id, [campo]: valor, atualizado_em: agora }, { onConflict: 'aula_id,aluno_id' });
      if (!resp.error) this.registros[aluno_id] = { ...(this.registros[aluno_id] || {}), [campo]: valor };
    }

    if (resp.error) grupo.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === anterior)));
    this.avisar(resp.error);
  }
};
