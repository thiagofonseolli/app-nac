/* Área do instrutor (#/instrutor): cada instrutor entra com o próprio e-mail e
   senha (criados pelo administrador na aba Instrutores) e vê só as turmas dele.
   A página da turma e o registro da aula são os mesmos do painel
   (admin-turma.js e admin-aula.js), abertos com o endereço #/instrutor/...
   Quem garante que ele só mexe nas próprias turmas são as regras do banco
   (supabase/14-area-instrutor.sql), não esta tela. */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.instrutor = {
  dados: { instrutores: [], turmas: [], alunos: [] },
  colunasMsg: 'id, aluno_id, turma_id, texto, lida, criado_em, resposta, respondida_em, respondida_por',

  async recarregarMensagens() {
    const { data, error } = await NAC.db.from('mensagens_familia').select(this.colunasMsg).order('criado_em', { ascending: false });
    if (!error) this.mensagens = (data || []).sort((x, y) => y.criado_em.localeCompare(x.criado_em));
    return error;
  },

  async render(el, opts = {}) {
    this.el = el; this.opts = opts;
    if (!NAC.db) { this.renderErro('Não foi possível conectar ao banco de dados. Verifique a internet e recarregue a página.'); return; }
    el.innerHTML = '<section class="saudacao"><p class="data">Carregando…</p></section>';
    const { data } = await NAC.db.auth.getSession();
    if (!data.session) { this.renderLogin(); return; }
    const id = await this.meuId();
    if (!id) {
      const admin = data.session.user && data.session.user.email === NAC.adminEmail;
      this.renderOutraConta(admin);
      return;
    }
    await this.carregar(id);
    this.abrir();
  },

  async meuId() {
    const { data, error } = await NAC.db.rpc('meu_instrutor_id');
    return error ? null : data;
  },

  ctx() {
    return { base: '#/instrutor', dados: this.dados, voltar: '‹ Minhas turmas', semAlunos: 'Peça à coordenação para matricular os alunos.' };
  },

  abrir() {
    const o = this.opts || {};
    if (o.turmaId && o.aulaId) NAC.views.adminAula.render(this.el, o.turmaId, o.aulaId, this.ctx());
    else if (o.turmaId) NAC.views.adminTurma.render(this.el, o.turmaId, this.ctx());
    else this.renderPainel();
  },

  async carregar(id) {
    const db = NAC.db;
    const [i, t, a, m] = await Promise.all([
      db.from('instrutores').select('id, nome, area').eq('id', id),
      db.from('turmas').select('*').eq('instrutor_id', id).order('nome'),
      db.from('alunos').select('id, nome, data_nascimento, responsavel, telefone, observacoes, codigo, matriculas(turma_id)').order('nome'),
      db.from('mensagens_familia').select(this.colunasMsg).order('criado_em', { ascending: false })
    ]);
    this.mensagens = (m.data || []).sort((x, y) => y.criado_em.localeCompare(x.criado_em));
    const erro = i.error || t.error || a.error || m.error;
    this.erroCarga = erro ? 'Não foi possível carregar suas turmas: ' + erro.message : '';
    const norm = (lista) => (lista || []).map(x => ({ ...x, area: NAC.normArea(x.area) }));
    this.dados = { instrutores: norm(i.data), turmas: norm(t.data), alunos: a.data || [] };
    this.eu = this.dados.instrutores[0] || { nome: '' };
  },

  renderErro(msg) {
    this.el.innerHTML = `
      <section class="saudacao"><h1>Área do instrutor</h1></section>
      <section class="vazio"><p>${NAC.esc(msg)}</p><a class="botao" href="#/">Voltar ao início</a></section>`;
  },

  /* Logado com uma conta que não é de instrutor (ex.: o administrador) */
  renderOutraConta(admin) {
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Área do instrutor</p>
        <h1>Entrar como instrutor</h1>
      </section>
      <section class="vazio">
        <p>${admin ? 'Você está conectado como administrador. Para entrar como instrutor, saia primeiro.'
          : 'Este acesso não está ligado a nenhum instrutor. Fale com a coordenação do NAC.'}</p>
        <div class="adm-form-acoes">
          <button class="botao" type="button" id="sair">Sair</button>
          ${admin ? '<a class="botao secundario" href="#/admin">Ir para o painel</a>' : ''}
        </div>
      </section>`;
    this.el.querySelector('#sair').addEventListener('click', async () => { await NAC.db.auth.signOut(); this.renderLogin(); });
  },

  renderLogin(erro, email = '') {
    const e = NAC.esc;
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Área do instrutor</p>
        <h1>Minhas turmas</h1>
        <p>Entre com o e-mail e a senha que a coordenação do NAC criou para você.</p>
      </section>
      <form class="adm-login" id="login" novalidate>
        <label for="email">E-mail</label>
        <input id="email" type="email" autocomplete="username" value="${e(email)}" required>
        <label for="senha">Senha</label>
        <input id="senha" type="password" autocomplete="current-password" required>
        <p class="adm-erro" role="alert">${erro ? e(erro) : ''}</p>
        <button class="botao azul" type="submit">Entrar</button>
      </form>`;
    const form = this.el.querySelector('#login');
    (email ? form.querySelector('#senha') : form.querySelector('#email')).focus();
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const em = form.querySelector('#email').value.trim().toLowerCase(), senha = form.querySelector('#senha').value;
      if (!em || !senha) { this.renderLogin('Digite o e-mail e a senha.', em); return; }
      if (em === NAC.adminEmail) { this.renderLogin('Este é o acesso do painel de administração. Use o ícone amarelo.', ''); return; }
      const botao = form.querySelector('button');
      botao.disabled = true; botao.textContent = 'Entrando…';
      const { error } = await NAC.db.auth.signInWithPassword({ email: em, password: senha });
      if (error) { this.renderLogin(error.status === 400 ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente de novo.', em); return; }
      const id = await this.meuId();
      if (!id) { await NAC.db.auth.signOut(); this.renderLogin('Este acesso não está ligado a nenhum instrutor. Fale com a coordenação do NAC.', em); return; }
      await this.carregar(id);
      this.abrir();
    });
  },

  /* Aba "Estudantes": só leitura. O banco só entrega os alunos das turmas do
     instrutor e não tem regra que deixe o instrutor alterar alunos. */
  htmlEstudantes() {
    const e = NAC.esc, lista = this.dados.alunos;
    const turmas = (a) => (a.matriculas || []).map(m => (this.dados.turmas.find(t => t.id === m.turma_id) || {}).nome).filter(Boolean);
    const item = (rot, val) => val ? `<div class="info-item"><dt>${e(rot)}</dt><dd>${e(val)}</dd></div>` : '';
    return `
      <div class="adm-barra"><h2>Estudantes</h2></div>
      <p class="dica">Estudantes das suas turmas. Só para consulta: alterações são feitas pela coordenação do NAC.</p>
      ${lista.length ? `<ul class="lista-estudantes">${lista.map(a => {
        const idade = NAC.views.admin.idade(a.data_nascimento);
        const nasc = a.data_nascimento ? a.data_nascimento.split('-').reverse().join('/') + (idade !== null ? ` (${idade} anos)` : '') : '';
        return `
        <li class="estudante">
          <strong>${e(a.nome)}</strong>
          <dl class="info-turma">
            ${item('Turmas', turmas(a).join(', '))}
            ${item('Nascimento', nasc)}
            ${item('Responsável', a.responsavel)}
            ${a.telefone ? `<div class="info-item"><dt>Telefone</dt><dd><a href="tel:${e(a.telefone.replace(/[^0-9+]/g, ''))}">${e(a.telefone)}</a></dd></div>` : ''}
            ${item('Código da família', a.codigo)}
            ${item('Observações', a.observacoes)}
          </dl>
        </li>`; }).join('')}</ul>`
        : '<section class="vazio"><p>Nenhum estudante matriculado nas suas turmas ainda.</p></section>'}`;
  },

  /* Aba "Mensagens dos pais": só as das turmas do instrutor (regra do banco) */
  htmlMensagens() {
    const e = NAC.esc, lista = this.mensagens || [];
    const aluno = (id) => (this.dados.alunos.find(a => a.id === id) || {}).nome || 'Estudante';
    const turma = (id) => (this.dados.turmas.find(t => t.id === id) || {}).nome || '';
    const quando = (iso) => { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
    return `
      <div class="adm-barra"><h2>Mensagens dos pais</h2></div>
      ${lista.length ? `<ul class="msgs-pais">${lista.map(m => `
        <li class="msg-pais${m.lida ? '' : ' nova'}">
          <div class="msg-topo">
            <strong>Família de ${e(aluno(m.aluno_id))}</strong>
            <span>${e(turma(m.turma_id))} · ${e(quando(m.criado_em))}</span>
          </div>
          <p>${e(m.texto)}</p>
          ${m.resposta && this.respondendo !== m.id ? `
            <div class="msg-resposta"><span>Sua resposta · ${e(quando(m.respondida_em))}</span><p>${e(m.resposta)}</p></div>` : ''}
          ${this.respondendo === m.id ? `
            <form class="msg-responder" data-form-resp="${e(m.id)}" novalidate>
              <label for="resp-${e(m.id)}" class="sr-only">Resposta para a família de ${e(aluno(m.aluno_id))}</label>
              <textarea id="resp-${e(m.id)}" rows="3" maxlength="2000" placeholder="Escreva sua resposta para a família">${e(m.resposta || '')}</textarea>
              <p class="adm-erro" role="alert"></p>
              <div class="adm-form-acoes">
                <button class="botao azul" type="submit">Enviar resposta</button>
                <button class="botao secundario" type="button" data-cancelar-resp>Cancelar</button>
              </div>
            </form>` : `
            <div class="msg-acoes">
              <button type="button" class="link" data-responder="${e(m.id)}">${m.resposta ? 'Editar resposta' : 'Responder'}</button>
              <button type="button" class="link" data-lida="${e(m.id)}">${m.lida ? 'Marcar como não lida' : 'Marcar como lida'}</button>
            </div>`}
        </li>`).join('')}</ul>`
        : '<section class="vazio"><p>Nenhuma mensagem das famílias ainda. Elas escrevem pela área da família, com o código do estudante.</p></section>'}`;
  },

  renderPainel(aviso, erro) {
    const e = NAC.esc;
    const t = this.dados.turmas;
    const novas = (this.mensagens || []).filter(m => !m.lida).length;
    const qtd = (id) => this.dados.alunos.filter(a => (a.matriculas || []).some(m => m.turma_id === id)).length;
    this.el.innerHTML = `
      <section class="saudacao adm-cabecalho">
        <div>
          <p class="data">Área do instrutor</p>
          <h1>Olá, ${e((this.eu.nome || '').split(' ')[0] || 'instrutor')}!</h1>
        </div>
        <button class="botao secundario" type="button" id="sair">Sair</button>
      </section>
      ${this.erroCarga || erro ? `<p class="adm-erro" role="alert">${e(erro || this.erroCarga)}</p>` : ''}
      ${aviso ? `<p class="adm-aviso" role="status">${e(aviso)}</p>` : ''}
      <nav class="adm-abas" role="tablist">
        <button type="button" role="tab" data-aba-inst="turmas" aria-selected="${!this.aba || this.aba === 'turmas'}">Minhas turmas <span class="contador">${t.length}</span></button>
        <button type="button" role="tab" data-aba-inst="estudantes" aria-selected="${this.aba === 'estudantes'}">Estudantes <span class="contador">${this.dados.alunos.length}</span></button>
        <button type="button" role="tab" data-aba-inst="mensagens" aria-selected="${this.aba === 'mensagens'}">Mensagens dos pais
          ${novas ? `<span class="contador novas">${novas} nova${novas === 1 ? '' : 's'}</span>` : ''}</button>
      </nav>
      ${this.aba === 'mensagens' ? this.htmlMensagens() : this.aba === 'estudantes' ? this.htmlEstudantes() : `
      <div class="adm-barra"><h2>Minhas turmas</h2></div>
      ${t.length ? `<div class="grade-turmas">${t.map(x => `
        <a class="cartao turma-botao area-${e(x.area)}" href="#/instrutor/turma/${e(x.id)}">
          <span class="faixa" aria-hidden="true"></span>
          <span class="corpo">
            <span class="nome">${e(x.nome)}</span>
            <span class="linha menor">${e([[x.dias, x.hora].filter(Boolean).join(' · '), x.local].filter(Boolean).join(' · ') || 'Horário a definir')}</span>
            <span class="linha menor">${qtd(x.id)} aluno${qtd(x.id) === 1 ? '' : 's'}</span>
          </span>
        </a>`).join('')}</div>`
        : '<section class="vazio"><p>Nenhuma turma atribuída a você ainda. Fale com a coordenação do NAC.</p></section>'}`}

      <details class="adm-form trocar-senha">
        <summary>Trocar minha senha</summary>
        <form id="form-senha" novalidate class="adm-campos-senha">
          <div class="adm-campo"><label for="nova-senha">Nova senha (mínimo 8 caracteres)</label>
            <input id="nova-senha" type="password" autocomplete="new-password" minlength="8"></div>
          <div class="adm-campo"><label for="nova-senha2">Repita a nova senha</label>
            <input id="nova-senha2" type="password" autocomplete="new-password" minlength="8"></div>
          <div class="adm-form-acoes"><button class="botao" type="submit">Salvar nova senha</button></div>
        </form>
      </details>`;
    this.el.querySelectorAll('[data-aba-inst]').forEach(b => b.addEventListener('click', () => { this.aba = b.dataset.abaInst; this.respondendo = null; this.renderPainel(); }));
    this.el.querySelectorAll('[data-responder]').forEach(b => b.addEventListener('click', () => { this.respondendo = b.dataset.responder; this.renderPainel(); }));
    const fr = this.el.querySelector('[data-form-resp]');
    if (fr) {
      const campo = fr.querySelector('textarea'); campo.focus();
      fr.querySelector('[data-cancelar-resp]').addEventListener('click', () => { this.respondendo = null; this.renderPainel(); });
      fr.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const texto = campo.value.trim(), botao = fr.querySelector('button[type=submit]');
        if (!texto) { fr.querySelector('.adm-erro').textContent = 'Escreva a resposta.'; return; }
        botao.disabled = true; botao.textContent = 'Enviando…';
        const { error } = await NAC.db.from('mensagens_familia').update({ resposta: texto }).eq('id', fr.dataset.formResp);
        if (error) { botao.disabled = false; botao.textContent = 'Enviar resposta'; fr.querySelector('.adm-erro').textContent = 'Não foi possível enviar: ' + error.message; return; }
        this.respondendo = null;
        await this.recarregarMensagens();
        this.renderPainel('Resposta enviada. A família vê na área da família.');
      });
    }
    this.el.querySelectorAll('[data-lida]').forEach(b => b.addEventListener('click', async () => {
      const msg = this.mensagens.find(x => x.id === b.dataset.lida), lida = !msg.lida;
      b.disabled = true;
      const { error } = await NAC.db.from('mensagens_familia').update({ lida }).eq('id', msg.id);
      if (error) { this.renderPainel('', 'Não foi possível atualizar a mensagem: ' + error.message); return; }
      msg.lida = lida; this.renderPainel();
    }));
    this.el.querySelector('#sair').addEventListener('click', async () => {
      await NAC.db.auth.signOut(); this.aba = 'turmas';
      this.dados = { instrutores: [], turmas: [], alunos: [] };
      this.renderLogin();
    });
    this.el.querySelector('#form-senha').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const s1 = this.el.querySelector('#nova-senha').value, s2 = this.el.querySelector('#nova-senha2').value;
      if (s1.length < 8) { this.renderPainel('', 'A nova senha precisa ter pelo menos 8 caracteres.'); return; }
      if (s1 !== s2) { this.renderPainel('', 'As duas senhas não são iguais.'); return; }
      const { error } = await NAC.db.auth.updateUser({ password: s1 });
      if (error) this.renderPainel('', 'Não foi possível trocar a senha: ' + error.message);
      else this.renderPainel('Senha trocada. Use a nova senha no próximo acesso.');
    });
  }
};
