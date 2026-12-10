/* Área da família (#/familia): a família digita o código do aluno e vê só a
   presença e as avaliações dele. Os dados vêm da função dados_da_familia
   (supabase/15-area-familia.sql), que só responde ao código certo.
   O código fica guardado só nesta aba do navegador (sessionStorage). */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.familia = {
  chave: 'nac-familia-codigo',

  textos: {
    presenca: { presenca: ['Presente', 'ok'], falta: ['Falta', 'ruim'] },
    socioemocional: { iniciando: ['Iniciando', 'inicio'], em_consolidacao: ['Em consolidação', 'meio'], consolidado: ['Consolidado', 'ok'] },
    atividade: { em_desenvolvimento: ['Em desenvolvimento', 'meio'], consolidado: ['Consolidado', 'ok'] }
  },

  async render(el) {
    this.el = el;
    const salvo = sessionStorage.getItem(this.chave);
    if (salvo) await this.entrar(salvo, true);
    else this.renderLogin();
  },

  renderLogin(erro, codigo = '') {
    const e = NAC.esc;
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Área da família</p>
        <h1>Acompanhe seu filho</h1>
        <p>Digite o código do estudante, entregue pela coordenação do NAC, para ver a presença e as avaliações das aulas.</p>
      </section>
      <form class="adm-login" id="login" novalidate>
        <label for="codigo">Código do estudante</label>
        <input id="codigo" class="campo-codigo" type="text" inputmode="text" autocomplete="off" autocapitalize="characters"
          spellcheck="false" maxlength="9" placeholder="ABCD1234" value="${e(codigo)}" required>
        <p class="dica">4 letras e 4 números. Pode digitar em maiúsculas ou minúsculas.</p>
        <p class="adm-erro" role="alert">${erro ? e(erro) : ''}</p>
        <button class="botao familia" type="submit">Entrar</button>
      </form>`;
    const form = this.el.querySelector('#login'), campo = form.querySelector('#codigo');
    campo.focus();
    campo.addEventListener('input', () => { campo.value = campo.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    form.addEventListener('submit', (ev) => { ev.preventDefault(); this.entrar(campo.value, false); });
  },

  async entrar(bruto, automatico) {
    const codigo = String(bruto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z]{4}[0-9]{4}$/.test(codigo)) {
      sessionStorage.removeItem(this.chave);
      this.renderLogin(automatico ? '' : 'O código tem 4 letras seguidas de 4 números (ex.: ABCD1234).', codigo);
      return;
    }
    const b = this.el.querySelector('#login button');
    if (b) { b.disabled = true; b.textContent = 'Entrando…'; }
    if (!b) this.el.innerHTML = '<section class="saudacao"><p class="data">Carregando…</p></section>';
    const db = NAC.dbPublico || NAC.db;
    if (!db) { this.renderLogin('Não foi possível conectar. Verifique a internet e tente de novo.', codigo); return; }
    const { data, error } = await db.rpc('dados_da_familia', { p_codigo: codigo });
    if (error) { this.renderLogin(/tentativas/i.test(error.message) ? error.message : 'Não foi possível entrar agora. Tente de novo.', codigo); return; }
    if (!data) { sessionStorage.removeItem(this.chave); this.renderLogin(automatico ? '' : 'Código não encontrado. Confira as letras e os números.', codigo); return; }
    sessionStorage.setItem(this.chave, codigo);
    this.codigo = codigo;
    this.dados = data;
    await this.carregarMensagens();
    this.renderPainel();
  },

  async carregarMensagens() {
    const { data } = await (NAC.dbPublico || NAC.db).rpc('mensagens_da_familia', { p_codigo: this.codigo });
    this.mensagens = Array.isArray(data) ? data : [];
  },

  dataHora(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  },

  /* Mensagens já enviadas para um destino ('instrutor' ou 'coordenacao') */
  htmlEnviadas(destino, turmas) {
    const e = NAC.esc;
    const lista = (this.mensagens || []).filter(m => (m.destino || 'instrutor') === destino);
    if (!lista.length) return '';
    const quem = destino === 'coordenacao' ? 'coordenação' : 'instrutor';
    const nomeTurma = (id) => (turmas.find(t => t.id === id) || {}).nome || '';
    return `
      <h3>Mensagens enviadas</h3>
      <ul class="fam-msgs">${lista.map(m => `
        <li><div class="fam-msg-topo"><span>${e(this.dataHora(m.criado_em))}${destino === 'instrutor' && turmas.length > 1 ? ' · ' + e(nomeTurma(m.turma_id)) : ''}</span>
          <span class="fam-chip ${m.resposta ? 'fam-inicio' : m.lida ? 'fam-ok' : 'fam-vazio'}">${m.resposta ? 'Respondida' : m.lida ? (destino === 'coordenacao' ? 'Lida pela coordenação' : 'Lida pelo instrutor') : 'Ainda não lida'}</span></div>
          <p>${e(m.texto)}</p>
          ${m.resposta ? `<div class="msg-resposta"><span>Resposta de ${e(m.respondida_por || quem)} · ${e(this.dataHora(m.respondida_em))}</span><p>${e(m.resposta)}</p></div>` : ''}</li>`).join('')}</ul>`;
  },

  /* "Mensagem para o instrutor" (escolhe a turma) e "Mensagem à coordenação" */
  htmlMensagem(turmas) {
    const e = NAC.esc;
    const instrutor = turmas.length ? `
      <section class="adm-form fam-mensagem">
        <h2>Mensagem para o instrutor</h2>
        <form id="form-msg" data-destino="instrutor" novalidate>
          ${turmas.length > 1 ? `<div class="adm-campo"><label for="msg-turma">Turma</label>
            <select id="msg-turma">${turmas.map(t => `<option value="${e(t.id)}">${e(t.nome)}</option>`).join('')}</select></div>`
            : `<input type="hidden" id="msg-turma" value="${e(turmas[0].id)}"><p class="dica">Vai para o instrutor da turma ${e(turmas[0].nome)}.</p>`}
          <div class="adm-campo"><label for="msg-texto">Mensagem</label>
            <textarea id="msg-texto" rows="4" maxlength="2000" placeholder="Escreva aqui um recado para o instrutor"></textarea></div>
          <p class="adm-erro" role="alert"></p>
          <div class="adm-form-acoes"><button class="botao familia" type="submit">Enviar mensagem</button></div>
        </form>
        ${this.htmlEnviadas('instrutor', turmas)}
      </section>` : '';
    return `${instrutor}
      <section class="adm-form fam-mensagem">
        <h2>Mensagem à coordenação</h2>
        <form id="form-coord" data-destino="coordenacao" novalidate>
          <p class="dica">Vai para a coordenação do NAC.</p>
          <div class="adm-campo"><label for="coord-texto">Mensagem</label>
            <textarea id="coord-texto" rows="4" maxlength="2000" placeholder="Escreva aqui um recado para a coordenação"></textarea></div>
          <p class="adm-erro" role="alert"></p>
          <div class="adm-form-acoes"><button class="botao familia" type="submit">Enviar mensagem</button></div>
        </form>
        ${this.htmlEnviadas('coordenacao', turmas)}
      </section>`;
  },

  ligarMensagem() {
    this.el.querySelectorAll('form[data-destino]').forEach(form => form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const coord = form.dataset.destino === 'coordenacao';
      const texto = form.querySelector('textarea').value.trim(), erro = form.querySelector('.adm-erro'), b = form.querySelector('button');
      if (!texto) { erro.textContent = 'Escreva a mensagem.'; return; }
      b.disabled = true; b.textContent = 'Enviando…';
      const db = NAC.dbPublico || NAC.db;
      const { error } = coord
        ? await db.rpc('enviar_mensagem_coordenacao', { p_codigo: this.codigo, p_texto: texto })
        : await db.rpc('enviar_mensagem_familia', { p_codigo: this.codigo, p_turma: form.querySelector('#msg-turma').value, p_texto: texto });
      if (error) { b.disabled = false; b.textContent = 'Enviar mensagem'; erro.textContent = 'Não foi possível enviar: ' + error.message; return; }
      await this.carregarMensagens();
      this.renderPainel(coord ? 'Mensagem enviada à coordenação.' : 'Mensagem enviada ao instrutor.');
    }));
  },

  chip(tipo, valor) {
    const t = this.textos[tipo][valor];
    return t ? `<span class="fam-chip fam-${t[1]}">${NAC.esc(t[0])}</span>` : '<span class="fam-chip fam-vazio">Sem registro</span>';
  },

  dataBR(iso) { const [a, m, d] = String(iso).split('-'); return d ? `${d}/${m}/${a}` : iso; },

  renderPainel(aviso) {
    const e = NAC.esc, d = this.dados;
    const turmas = d.turmas || [], aulas = d.aulas || [];
    const blocoTurma = (t) => {
      const lista = aulas.filter(a => a.turma_id === t.id);
      const pres = lista.filter(a => a.presenca === 'presenca').length, falt = lista.filter(a => a.presenca === 'falta').length;
      const freq = pres + falt ? Math.round(100 * pres / (pres + falt)) : null;
      return `
        <section class="fam-turma">
          <div class="adm-barra"><h2>${e(t.nome)}</h2></div>
          <div class="fam-resumo">
            <div><strong>${lista.length}</strong><span>aula${lista.length === 1 ? '' : 's'}</span></div>
            <div><strong>${pres}</strong><span>presença${pres === 1 ? '' : 's'}</span></div>
            <div><strong>${falt}</strong><span>falta${falt === 1 ? '' : 's'}</span></div>
            <div><strong>${freq === null ? '–' : freq + '%'}</strong><span>frequência</span></div>
          </div>
          ${lista.length ? `<ul class="fam-aulas">${lista.map(a => `
            <li class="fam-aula">
              <div class="fam-aula-topo"><strong>Aula ${e(a.numero)}</strong><span>${e(this.dataBR(a.data))}</span></div>
              <dl class="fam-itens">
                <div><dt>Presença</dt><dd>${this.chip('presenca', a.presenca)}</dd></div>
                <div><dt>Habilidades socioemocionais</dt><dd>${this.chip('socioemocional', a.socioemocional)}</dd></div>
                ${(a.atividades || []).map(x => `
                  <div><dt><b>${e(x.codigo)}</b> ${e(x.descricao)}</dt><dd>${this.chip('atividade', x.status)}</dd></div>`).join('')}
              </dl>
            </li>`).join('')}</ul>`
            : '<section class="vazio"><p>Nenhuma aula registrada ainda nesta turma.</p></section>'}
        </section>`;
    };
    this.el.innerHTML = `
      <section class="saudacao adm-cabecalho">
        <div>
          <p class="data">Área da família</p>
          <h1>${e(d.nome)}</h1>
        </div>
        <button class="botao secundario" type="button" id="sair">Sair</button>
      </section>
      ${aviso ? `<p class="adm-aviso" role="status">${e(aviso)}</p>` : ''}
      ${turmas.length ? turmas.map(blocoTurma).join('') : '<section class="vazio"><p>O estudante ainda não está matriculado em nenhuma turma.</p></section>'}
      ${this.htmlMensagem(turmas)}`;
    this.ligarMensagem();
    this.el.querySelector('#sair').addEventListener('click', () => {
      sessionStorage.removeItem(this.chave); this.dados = null; this.codigo = null; this.mensagens = []; this.renderLogin();
    });
  }
};
