/* Painel de administração (#/admin): turmas, alunos e instrutores.
   Acesso: senha fixa do usuário admin no Supabase Auth (e-mail em NAC.adminEmail).
   A senha NÃO fica no código: o Supabase confere e as regras RLS
   (supabase/01-painel-admin.sql) só liberam os dados para esse usuário. */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.adminEmail = 'admin@nac.app';

NAC.views.admin = {
  aba: 'turmas',
  editando: null,      // { tipo, id|null } do formulário aberto
  dados: { instrutores: [], turmas: [], alunos: [], agenda: [], equipe: [] },

  /* Campos de cada cadastro. "opcoes" devolve [{valor, texto}] para selects. */
  cadastros: {
    turmas: {
      titulo: 'Turmas', singular: 'turma', tabela: 'turmas',
      campos: [
        { nome: 'nome', label: 'Nome da turma', obrigatorio: true },
        { nome: 'area', label: 'Área', tipo: 'select', obrigatorio: true, opcoes: () => NAC.views.admin.opcoesArea() },
        { nome: 'dias', label: 'Dias', dica: 'Ex.: Seg e Qua' },
        { nome: 'hora', label: 'Horário', dica: 'Ex.: 14h00' },
        { nome: 'local', label: 'Local' },
        { nome: 'instrutor_id', label: 'Instrutor', tipo: 'select', opcoes: () =>
            NAC.views.admin.dados.instrutores.map(i => ({ valor: i.id, texto: i.nome })) }
      ],
      resumo(t, d) {
        const inst = d.instrutores.find(i => i.id === t.instrutor_id);
        const qtd = d.alunos.filter(a => a.matriculas.some(m => m.turma_id === t.id)).length;
        return [[t.dias, t.hora].filter(Boolean).join(' · '), t.local, inst ? inst.nome : 'Sem instrutor', `${qtd} aluno${qtd === 1 ? '' : 's'}`];
      }
    },
    alunos: {
      titulo: 'Alunos', singular: 'aluno', tabela: 'alunos',
      campos: [
        { nome: 'nome', label: 'Nome completo', obrigatorio: true },
        { nome: 'data_nascimento', label: 'Data de nascimento', tipo: 'date' },
        { nome: 'responsavel', label: 'Responsável' },
        { nome: 'telefone', label: 'Telefone', tipo: 'tel' },
        { nome: 'turmas', label: 'Turmas', tipo: 'turmas' },
        { nome: 'observacoes', label: 'Observações', tipo: 'textarea' }
      ],
      resumo(a, d) {
        const nomes = a.matriculas.map(m => (d.turmas.find(t => t.id === m.turma_id) || {}).nome).filter(Boolean);
        const idade = NAC.views.admin.idade(a.data_nascimento);
        const nasc = a.data_nascimento ? a.data_nascimento.split('-').reverse().join('/') : '';
        return [idade !== null ? `${idade} anos (${nasc})` : '', a.responsavel ? `Resp.: ${a.responsavel}` : '', a.telefone, nomes.join(', ') || 'Sem turma'];
      }
    },
    instrutores: {
      titulo: 'Instrutores', singular: 'instrutor', tabela: 'instrutores',
      campos: [
        { nome: 'nome', label: 'Nome', obrigatorio: true },
        { nome: 'area', label: 'Área', tipo: 'select', obrigatorio: true, opcoes: () => NAC.views.admin.opcoesArea() },
        { nome: 'telefone', label: 'Telefone', tipo: 'tel' },
        { nome: 'email', label: 'E-mail', tipo: 'email' }
      ],
      resumo(i, d) {
        const turmas = d.turmas.filter(t => t.instrutor_id === i.id).map(t => t.nome);
        return [i.telefone, i.email, turmas.join(', ') || 'Sem turma'];
      }
    },
    agenda: {
      titulo: 'Agenda', singular: 'compromisso', tabela: 'agenda',
      aviso: 'Os compromissos aparecem para todos no calendário "Agenda NAC" da página inicial.',
      campos: [
        { nome: 'titulo', label: 'Compromisso', obrigatorio: true, dica: 'Ex.: Festival de Dança' },
        { nome: 'data', label: 'Data', tipo: 'date', obrigatorio: true },
        { nome: 'horario', label: 'Horário', dica: 'Ex.: 14h00 às 16h00' },
        { nome: 'local', label: 'Local' },
        { nome: 'descricao', label: 'Descrição', tipo: 'textarea' }
      ],
      resumo(c) {
        const [a, m, d] = String(c.data).split('-');
        return [d ? `${d}/${m}/${a}` : c.data, c.horario, c.local];
      }
    },
    equipe: {
      titulo: 'Equipe', singular: 'membro da equipe', tabela: 'equipe',
      aviso: 'Estes dados aparecem para todos na página inicial, em "Nossa Equipe". Não coloque telefone ou e-mail pessoal.',
      campos: [
        { nome: 'nome', label: 'Nome', obrigatorio: true },
        { nome: 'funcao', label: 'Função', dica: 'Ex.: Coordenação, Instrutor de futsal' },
        { nome: 'area', label: 'Área', tipo: 'select', opcoes: () => NAC.views.admin.opcoesArea() },
        { nome: 'ordem', label: 'Ordem na página', tipo: 'number', dica: '1 aparece primeiro' },
        { nome: 'foto_url', label: 'Foto', tipo: 'foto' },
        { nome: 'descricao', label: 'Apresentação', tipo: 'textarea' }
      ],
      resumo(m) { return [m.funcao, m.foto_url ? 'Com foto' : 'Sem foto', m.descricao && (m.descricao.length > 80 ? m.descricao.slice(0, 80) + '…' : m.descricao)]; }
    }
  },

  opcoesArea() { return Object.entries(NAC.areas).map(([valor, a]) => ({ valor, texto: a.nome })); },

  idade(data) {
    if (!data) return null;
    const n = new Date(data + 'T00:00:00'), h = new Date();
    let i = h.getFullYear() - n.getFullYear();
    if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) i--;
    return i;
  },

  /* ---------- Entrada ---------- */
  async render(el, opts = {}) {
    this.el = el;
    this.opts = opts;
    if (!NAC.db) { this.renderErro('Não foi possível conectar ao banco de dados. Verifique a internet e recarregue a página.'); return; }
    const { data } = await NAC.db.auth.getSession();
    const email = data.session && data.session.user ? data.session.user.email : '';
    if (data.session && email === NAC.adminEmail) await this.segundaEtapa();
    else this.renderLogin();
  },

  /* ---------- Verificação em duas etapas (senha + código do authenticator) ----------
     O banco só libera o administrador no nível aal2 (supabase/16-admin-duas-etapas.sql).
     Sem authenticator cadastrado, mostra o QR code para cadastrar (só na primeira vez). */
  async segundaEtapa(aviso) {
    const mfa = NAC.db.auth.mfa;
    const { data: nivel } = await mfa.getAuthenticatorAssuranceLevel();
    if (nivel && nivel.currentLevel === 'aal2') { await this.entrarPainel(aviso); return; }
    const { data: f, error } = await mfa.listFactors();
    if (error) { this.renderLogin('Não foi possível verificar a segunda etapa. Tente de novo.'); return; }
    const ok = (f.totp || []).find(x => x.status === 'verified');
    if (ok) this.renderCodigo(ok.id);
    else await this.renderCadastro2FA((f.all || []).filter(x => x.factor_type === 'totp' && x.status !== 'verified'));
  },

  async entrarPainel(aviso) {
    if (!(await this.ehAdmin())) {
      await NAC.db.auth.signOut();
      this.renderLogin('Senha e código corretos, mas o banco não reconhece este usuário como administrador.');
      return;
    }
    await this.carregar();
    if (aviso && !(this.opts && this.opts.turmaId)) this.renderPainel(aviso); else this.abrir();
  },

  htmlSair() { return '<button type="button" class="link" id="sair-2fa">Sair e voltar ao início</button>'; },
  ligarSair() {
    this.el.querySelector('#sair-2fa').addEventListener('click', async () => { await NAC.db.auth.signOut(); this.renderLogin(); });
  },

  campoCodigo() {
    return `<label for="codigo-2fa">Código de 6 dígitos</label>
      <input id="codigo-2fa" class="campo-codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" required>`;
  },

  verificarCodigo(form, factorId, aviso) {
    const campo = form.querySelector('#codigo-2fa'), erro = form.querySelector('.adm-erro'), botao = form.querySelector('button[type=submit]');
    campo.focus();
    campo.addEventListener('input', () => { campo.value = campo.value.replace(/\D/g, '').slice(0, 6); });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!/^\d{6}$/.test(campo.value)) { erro.textContent = 'Digite os 6 números que aparecem no app.'; return; }
      botao.disabled = true; const texto = botao.textContent; botao.textContent = 'Verificando…';
      const { error } = await NAC.db.auth.mfa.challengeAndVerify({ factorId, code: campo.value });
      if (error) {
        botao.disabled = false; botao.textContent = texto; campo.value = ''; campo.focus();
        erro.textContent = 'Código incorreto ou expirado. Confira o relógio do celular e digite o código atual.';
        return;
      }
      await this.entrarPainel(aviso);
    });
  },

  renderCodigo(factorId) {
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Verificação em duas etapas</p>
        <h1>Administração</h1>
        <p>Abra o app authenticator no celular e digite o código do NAC.</p>
      </section>
      <form class="adm-login" id="form-2fa" novalidate>
        ${this.campoCodigo()}
        <p class="adm-erro" role="alert"></p>
        <button class="botao" type="submit">Confirmar</button>
        ${this.htmlSair()}
      </form>`;
    this.ligarSair();
    this.verificarCodigo(this.el.querySelector('#form-2fa'), factorId);
  },

  async renderCadastro2FA(pendentes) {
    const e = NAC.esc, mfa = NAC.db.auth.mfa;
    this.el.innerHTML = '<section class="saudacao"><p class="data">Preparando a verificação em duas etapas…</p></section>';
    for (const p of pendentes || []) await mfa.unenroll({ factorId: p.id });   // tentativas antigas não concluídas
    const { data, error } = await mfa.enroll({ factorType: 'totp', friendlyName: 'Painel NAC ' + new Date().toISOString().slice(0, 16) });
    if (error) { this.renderLogin('Não foi possível iniciar o cadastro do authenticator: ' + error.message); return; }
    const chave = (data.totp.secret || '').replace(/(.{4})/g, '$1 ').trim();
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Primeiro acesso · verificação em duas etapas</p>
        <h1>Cadastre o authenticator</h1>
        <p>A partir de agora, o painel pede a senha e também um código do celular. Faça isto uma vez só:</p>
      </section>
      <form class="adm-form cadastro-2fa" id="form-2fa" novalidate>
        <ol class="passos-2fa">
          <li>Instale no celular um app authenticator (Google Authenticator, Microsoft Authenticator ou outro).</li>
          <li>No app, toque em <b>+</b> e escaneie este QR code:
            <img class="qr-2fa" src="${e(data.totp.qr_code)}" alt="QR code para cadastrar o NAC no app authenticator">
            <span class="dica">Sem câmera? Escolha "inserir chave" no app e digite: <code class="chave-2fa">${e(chave)}</code></span>
            <span class="dica"><b>Guarde esta chave em lugar seguro</b> (ou cadastre em dois celulares). Ela permite recuperar o acesso se você trocar de celular.</span></li>
          <li>Digite abaixo o código de 6 dígitos que aparece no app.</li>
        </ol>
        <div class="adm-login sem-borda">
          ${this.campoCodigo()}
          <p class="adm-erro" role="alert"></p>
          <button class="botao" type="submit">Ativar e entrar</button>
          ${this.htmlSair()}
        </div>
      </form>`;
    this.ligarSair();
    this.verificarCodigo(this.el.querySelector('#form-2fa'), data.id, 'Verificação em duas etapas ativada. Nos próximos acessos, o painel vai pedir a senha e o código do app.');
  },

  /* Depois do login: painel ou, se a rota pedir, a página da turma */
  abrir() {
    if (this.opts && this.opts.turmaId && this.opts.aulaId) NAC.views.adminAula.render(this.el, this.opts.turmaId, this.opts.aulaId);
    else if (this.opts && this.opts.turmaId) NAC.views.adminTurma.render(this.el, this.opts.turmaId);
    else this.renderPainel();
  },

  async ehAdmin() {
    const { data, error } = await NAC.db.rpc('is_admin');
    return !error && data === true;
  },

  renderErro(msg) {
    this.el.innerHTML = `
      <section class="saudacao"><h1>Administração</h1></section>
      <section class="vazio"><p>${NAC.esc(msg)}</p><a class="botao" href="#/">Voltar ao início</a></section>`;
  },

  renderLogin(erro) {
    const e = NAC.esc;
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Área restrita</p>
        <h1>Administração</h1>
        <p>Digite a senha do painel para gerenciar turmas, alunos e instrutores.</p>
      </section>
      <form class="adm-login" id="login" novalidate>
        <label for="senha">Senha</label>
        <input id="senha" type="password" autocomplete="current-password" required>
        <p class="adm-erro" role="alert">${erro ? e(erro) : ''}</p>
        <button class="botao" type="submit">Entrar</button>
      </form>`;
    const form = this.el.querySelector('#login');
    const campo = form.querySelector('#senha');
    campo.focus();
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!campo.value) { this.renderLogin('Digite a senha.'); return; }
      const botao = form.querySelector('button');
      botao.disabled = true; botao.textContent = 'Entrando…';
      const { error } = await NAC.db.auth.signInWithPassword({ email: NAC.adminEmail, password: campo.value });
      if (error) { this.renderLogin(error.status === 400 ? 'Senha incorreta.' : 'Não foi possível entrar. Tente de novo.'); return; }
      await this.segundaEtapa();
    });
  },

  /* ---------- Dados ---------- */
  async carregar() {
    const db = NAC.db;
    const [i, t, a, q, , ag] = await Promise.all([
      db.from('instrutores').select('*').order('nome'),
      db.from('turmas').select('*').order('nome'),
      db.from('alunos').select('*, matriculas(turma_id)').order('nome'),
      db.from('equipe').select('*').order('ordem').order('nome'),
      db.from('textos').select('chave, valor'),
      db.from('agenda').select('*').order('data')
    ]).then(r => { this.textos = Object.fromEntries((r[4].data || []).map(x => [x.chave, x.valor])); return r; });
    await Promise.all([this.recarregarMensagens(), NAC.figurinosAdmin.carregar(this), NAC.auditorioAdmin.carregar(this), NAC.vagasAdmin.carregar(this)]);
    const erro = i.error || t.error || a.error || q.error || ag.error;
    this.erroCarga = erro ? 'Não foi possível carregar os dados: ' + erro.message : '';
    const norm = (lista) => (lista || []).map(x => ({ ...x, area: NAC.normArea(x.area) }));
    this.dados = { instrutores: norm(i.data), turmas: norm(t.data), alunos: a.data || [], agenda: ag.data || [], equipe: q.data || [] };
  },

  /* ---------- Painel ---------- */
  renderPainel(aviso, erro) {
    const e = NAC.esc;
    const novasMsg = (this.mensagens || []).filter(m => !m.lida).length;
    const pedidosAud = NAC.auditorioAdmin.pendentes(this);
    const novasVagas = NAC.vagasAdmin.novas(this);
    const cad = this.cadastros[this.aba];
    const lista = this.dados[this.aba] || [];
    const form = this.editando && this.editando.tipo === this.aba;
    this.el.innerHTML = `
      <section class="saudacao adm-cabecalho">
        <div>
          <p class="data">Administração</p>
          <h1>Painel NAC</h1>
        </div>
        <button class="botao secundario" type="button" id="sair">Sair</button>
      </section>

      <nav class="adm-abas" role="tablist">
        ${Object.entries(this.cadastros).map(([id, c]) => `
          <button type="button" role="tab" data-aba="${id}" aria-selected="${id === this.aba}">
            ${e(c.titulo)} <span class="contador">${this.dados[id].length}</span>
          </button>`).join('')}
        <button type="button" role="tab" data-aba="mensagens" aria-selected="${this.aba === 'mensagens'}">Mensagens
          ${novasMsg ? `<span class="contador novas">${novasMsg} nova${novasMsg === 1 ? '' : 's'}</span>` : ''}</button>
        <button type="button" role="tab" data-aba="vagas" aria-selected="${this.aba === 'vagas'}">Solicitações de vaga
          ${novasVagas ? `<span class="contador novas">${novasVagas} nova${novasVagas === 1 ? '' : 's'}</span>` : ''}</button>
        <button type="button" role="tab" data-aba="figurinos" aria-selected="${this.aba === 'figurinos'}">Figurinos</button>
        <button type="button" role="tab" data-aba="auditorio" aria-selected="${this.aba === 'auditorio'}">Reserva de auditório/audiovisual
          ${pedidosAud ? `<span class="contador novas">${pedidosAud} pedido${pedidosAud === 1 ? '' : 's'}</span>` : ''}</button>
        <button type="button" role="tab" data-aba="aparencia" aria-selected="${this.aba === 'aparencia'}">Aparência do app</button>
      </nav>

      ${this.erroCarga || erro ? `<p class="adm-erro" role="alert">${e(erro || this.erroCarga)}</p>` : ''}
      ${aviso ? `<p class="adm-aviso" role="status">${e(aviso)}</p>` : ''}

      ${this.aba === 'aparencia' ? this.htmlAparencia() : this.aba === 'figurinos' ? NAC.figurinosAdmin.html(this) : this.aba === 'auditorio' ? NAC.auditorioAdmin.html(this) : this.aba === 'vagas' ? NAC.vagasAdmin.html(this) : this.aba === 'mensagens' ? this.htmlMensagens() : form ? this.htmlForm(cad) : `
        ${this.aba === 'equipe' ? `
          <form class="adm-form" id="form-intro" novalidate>
            <h2>Textos da página inicial</h2>
            <div class="adm-campo largo"><label for="sobre">O que é o NAC (abaixo da data, antes de "Nossas turmas")</label>
              <textarea id="sobre" rows="4" placeholder="${e(NAC.sobrePadrao)}">${e((this.textos || {}).nac_sobre || '')}</textarea>
              <p class="dica">Em branco, aparece o texto padrão mostrado acima, em cinza.</p></div>
            <div class="adm-campo largo"><label for="intro">Apresentação da equipe (topo de "Nossa Equipe")</label>
              <textarea id="intro" rows="3">${e((this.textos || {}).equipe_intro || '')}</textarea></div>
            <div class="adm-form-acoes"><button class="botao" type="submit">Salvar textos</button></div>
          </form>` : ''}
        <div class="adm-barra">
          <h2>${e(cad.titulo)}</h2>
          <button class="botao" type="button" id="novo">+ Adicionar ${e(cad.singular)}</button>
        </div>
        ${lista.length ? `<ul class="adm-lista">${lista.map(item => this.htmlItem(cad, item)).join('')}</ul>`
          : `<section class="vazio"><p>Nenhum ${e(cad.singular)} cadastrado ainda.</p></section>`}`}
    `;
    this.ligarEventos(cad);
    if (this.aba === 'aparencia') this.ligarAparencia();
    if (this.aba === 'mensagens') NAC.mensagensUI.ligar(this, this.el);
    if (this.aba === 'figurinos') NAC.figurinosAdmin.ligar(this, this.el);
    if (this.aba === 'auditorio') NAC.auditorioAdmin.ligar(this, this.el);
    if (this.aba === 'vagas') NAC.vagasAdmin.ligar(this, this.el);
  },

  /* ---------- Mensagens à coordenação (área da família → painel) ---------- */
  async recarregarMensagens() {
    const { data, error } = await NAC.db.from('mensagens_familia')
      .select('id, aluno_id, texto, lida, criado_em, resposta, respondida_em, respondida_por')
      .eq('destino', 'coordenacao').order('criado_em', { ascending: false });
    this.mensagens = (data || []).sort((x, y) => y.criado_em.localeCompare(x.criado_em));
    return error;
  },

  htmlMensagens() {
    return NAC.mensagensUI.html(this, {
      titulo: 'Mensagens à coordenação',
      rotuloResposta: 'Resposta da coordenação',
      aluno: (id) => (this.dados.alunos.find(a => a.id === id) || {}).nome || 'Estudante',
      detalhe: (m) => {
        const a = this.dados.alunos.find(x => x.id === m.aluno_id);
        return a ? a.matriculas.map(x => (this.dados.turmas.find(t => t.id === x.turma_id) || {}).nome).filter(Boolean).join(', ') : '';
      },
      vazio: 'Nenhuma mensagem das famílias para a coordenação ainda. Elas escrevem pela área da família, com o código do estudante.'
    });
  },

  /* ---------- Aparência do app ---------- */
  /* Ordem dos campos (arrastar ou setas), agenda lateral, e tamanho/texto de cada
     elemento. A prévia (iframe da própria página inicial) é remontada a cada ajuste
     e um clique num elemento dela o seleciona no editor. */
  htmlAparencia() {
    const ap = NAC.aparencia;
    this.cfgAparencia = this.cfgAparencia || ap.ler(this.textos || {});
    this.elSel = this.elSel || 'sobre';
    return `
      <section class="adm-form aparencia">
        <h2>Aparência do app</h2>
        <p class="dica">Arraste os campos para mudar a ordem e clique em qualquer elemento da prévia (ou escolha na lista) para mudar o tamanho e o texto. Nada muda para os visitantes até você salvar.</p>
        <div class="aparencia-colunas">
          <div class="aparencia-caixa">
            <h3>Ordem dos campos</h3>
            <ul class="ap-ordem" id="ap-ordem" aria-label="Ordem dos campos da página inicial"></ul>
            <label class="adm-check"><input type="checkbox" id="ap-lateral" ${this.cfgAparencia.agendaLateral ? 'checked' : ''}> Agenda no canto superior direito</label>
            <p class="dica">No celular, a agenda lateral aparece logo depois das turmas.</p>
          </div>
          <div class="aparencia-caixa" id="ap-editor"></div>
        </div>
        <div class="adm-form-acoes">
          <button class="botao" type="button" id="ap-salvar">Salvar aparência</button>
          <button class="botao secundario" type="button" id="ap-padrao">Restaurar tudo ao padrão</button>
        </div>
        <div class="aparencia-previa">
          <span class="dica">Prévia da página inicial (clique num elemento para editá-lo)</span>
          <iframe id="ap-previa" title="Prévia da página inicial" src="?previa=1#/"></iframe>
        </div>
      </section>`;
  },

  ligarAparencia() {
    const el = this.el, ap = NAC.aparencia, e = NAC.esc;
    const previa = el.querySelector('#ap-previa');
    const cfg = () => this.cfgAparencia;

    const marcarSel = (rolar) => {
      try {
        const doc = previa.contentDocument;
        doc.querySelectorAll('.el-selecionado').forEach(n => n.classList.remove('el-selecionado'));
        const n = doc.querySelector(`[data-el="${this.elSel}"]`);
        if (n) { n.classList.add('el-selecionado'); if (rolar) n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      } catch (err) {}
    };
    const atualizarPrevia = () => {
      try {
        const w = previa.contentWindow;
        if (!w.NAC || !w.NAC.views) return;
        w.NAC.aparencia.previa = JSON.parse(JSON.stringify(cfg()));
        const main = w.document.getElementById('conteudo');
        if (main && w.NAC.turmas) w.NAC.views.home.montar(main);
        marcarSel(false);
      } catch (err) {}
    };
    previa.addEventListener('load', () => {
      try {
        const w = previa.contentWindow;
        w.NAC.aparencia.previa = JSON.parse(JSON.stringify(cfg()));
        w.document.addEventListener('click', (ev) => {
          const n = ev.target.closest('[data-el]');
          ev.preventDefault(); ev.stopPropagation();
          if (n) { this.elSel = n.dataset.el; renderEditor(); marcarSel(false); }
        }, true);
        // a página da prévia pode terminar de carregar os dados depois do load
        const espera = setInterval(() => { if (w.document.querySelector('[data-bloco]')) { clearInterval(espera); atualizarPrevia(); } }, 150);
        setTimeout(() => clearInterval(espera), 15000);
      } catch (err) {}
    });

    /* Ordem dos campos: arrastar (computador) ou setas (celular e teclado) */
    const lista = el.querySelector('#ap-ordem');
    const mover = (id, para) => {
      const o = cfg().ordem.filter(x => x !== id);
      o.splice(Math.max(0, Math.min(para, o.length)), 0, id);
      cfg().ordem = o; renderOrdem(); atualizarPrevia();
    };
    const renderOrdem = () => {
      const o = cfg().ordem;
      lista.innerHTML = o.map((id, i) => `
        <li draggable="true" data-bloco="${id}">
          <span class="alca" aria-hidden="true">⠿</span>
          <span class="nome-bloco">${e(ap.blocos.find(b => b.id === id).nome)}
            ${id === 'agenda' && cfg().agendaLateral ? '<br><span class="nota">No computador fica no canto superior direito</span>' : ''}</span>
          <button type="button" class="seta" data-mover="-1" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="seta" data-mover="1" aria-label="Descer" ${i === o.length - 1 ? 'disabled' : ''}>↓</button>
        </li>`).join('');
    };
    lista.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-mover]'); if (!b) return;
      const id = b.closest('li').dataset.bloco;
      mover(id, cfg().ordem.indexOf(id) + Number(b.dataset.mover));
      const nova = lista.querySelector(`[data-bloco="${id}"] [data-mover="${b.dataset.mover}"]`);
      if (nova && !nova.disabled) nova.focus();
    });
    let arrastando = null;
    lista.addEventListener('dragstart', (ev) => {
      const li = ev.target.closest('li'); if (!li) return;
      arrastando = li.dataset.bloco; li.classList.add('arrastando');
      ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', arrastando);
    });
    lista.addEventListener('dragover', (ev) => {
      const li = ev.target.closest('li'); if (!li || !arrastando) return;
      ev.preventDefault();
      lista.querySelectorAll('.alvo').forEach(x => x.classList.remove('alvo'));
      if (li.dataset.bloco !== arrastando) li.classList.add('alvo');
    });
    lista.addEventListener('drop', (ev) => {
      const li = ev.target.closest('li'); if (!li || !arrastando) return;
      ev.preventDefault();
      const r = li.getBoundingClientRect(), depois = ev.clientY > r.top + r.height / 2;
      const alvo = li.dataset.bloco, id = arrastando; arrastando = null;
      if (alvo === id) { renderOrdem(); return; }
      const o = cfg().ordem.filter(x => x !== id);
      mover(id, o.indexOf(alvo) + (depois ? 1 : 0));
    });
    lista.addEventListener('dragend', () => { arrastando = null; renderOrdem(); });

    el.querySelector('#ap-lateral').addEventListener('change', (ev) => {
      cfg().agendaLateral = ev.target.checked; renderOrdem(); atualizarPrevia();
    });

    /* Editor do elemento selecionado */
    const editor = el.querySelector('#ap-editor');
    const renderEditor = () => {
      const x = ap.el(this.elSel), v = cfg().elementos[x.id];
      const temTexto = x.chave || x.texto;
      const padraoTexto = x.chave === 'nac_sobre' ? NAC.sobrePadrao : (x.texto || x.padraoTexto || '');
      editor.innerHTML = `
        <h3>Editar elemento</h3>
        <select id="ap-elemento" aria-label="Elemento">
          ${ap.elementos.map(o => `<option value="${o.id}" ${o.id === x.id ? 'selected' : ''}>${e(o.nome)}</option>`).join('')}
        </select>
        <div class="aparencia-item">
          <label for="ap-tamanho">Tamanho <output id="ap-out">${v.tamanho}%</output></label>
          <input type="range" id="ap-tamanho" min="${ap.min}" max="${ap.max}" step="${ap.passo}" value="${v.tamanho}">
        </div>
        ${temTexto ? `
          <div class="aparencia-item">
            <label for="ap-texto">Texto</label>
            ${x.longo ? `<textarea id="ap-texto" rows="${x.id === 'sobre' ? 6 : 3}" placeholder="${e(padraoTexto)}">${e(v.texto || '')}</textarea>`
              : `<input type="text" id="ap-texto" placeholder="${e(padraoTexto)}" value="${e(v.texto || '')}">`}
            <p class="dica">Em branco, aparece o texto padrão (em cinza).</p>
          </div>` : ''}
        <div><button class="botao secundario" type="button" id="ap-el-padrao">Restaurar este elemento</button></div>`;
      editor.querySelector('#ap-elemento').addEventListener('change', (ev) => { this.elSel = ev.target.value; renderEditor(); marcarSel(true); });
      editor.querySelector('#ap-tamanho').addEventListener('input', (ev) => {
        v.tamanho = Number(ev.target.value); editor.querySelector('#ap-out').textContent = ev.target.value + '%'; atualizarPrevia();
      });
      const txt = editor.querySelector('#ap-texto');
      if (txt) txt.addEventListener('input', () => { v.texto = txt.value; atualizarPrevia(); });
      editor.querySelector('#ap-el-padrao').addEventListener('click', () => {
        v.tamanho = ap.padrao; if (temTexto) v.texto = ''; renderEditor(); atualizarPrevia();
      });
    };

    el.querySelector('#ap-padrao').addEventListener('click', () => {
      this.cfgAparencia = ap.ler({});
      el.querySelector('#ap-lateral').checked = this.cfgAparencia.agendaLateral;
      renderOrdem(); renderEditor(); atualizarPrevia();
    });
    el.querySelector('#ap-salvar').addEventListener('click', async (ev) => {
      const b = ev.currentTarget; b.disabled = true; b.textContent = 'Salvando…';
      const c = cfg(), agora = new Date().toISOString();
      const elementos = {}, linhas = [];
      ap.elementos.forEach(x => {
        const v = c.elementos[x.id], item = {};
        if (v.tamanho !== ap.padrao) item.tamanho = v.tamanho;
        if (x.chave) linhas.push({ chave: x.chave, valor: (v.texto || '').trim(), atualizado_em: agora });
        else if (x.texto && (v.texto || '').trim()) item.texto = v.texto.trim();
        if (Object.keys(item).length) elementos[x.id] = item;
      });
      const valor = JSON.stringify({ ordem: c.ordem, agendaLateral: c.agendaLateral, elementos });
      linhas.push({ chave: 'aparencia', valor, atualizado_em: agora });
      const { error } = await NAC.db.from('textos').upsert(linhas);
      if (error) { b.disabled = false; b.textContent = 'Salvar aparência'; this.renderPainel('', 'Não foi possível salvar a aparência: ' + error.message); return; }
      this.textos = { ...(this.textos || {}), ...Object.fromEntries(linhas.map(l => [l.chave, l.valor])) };
      this.cfgAparencia = null;
      this.renderPainel('Aparência salva. Já vale para todos na página inicial.');
    });

    renderOrdem(); renderEditor();
  },

  htmlItem(cad, item) {
    const e = NAC.esc;
    const area = item.area ? `<span class="chip area-${e(item.area)}">${e((NAC.areas[item.area] || {}).nome || item.area)}</span>` : '';
    const linhas = cad.resumo(item, this.dados).filter(Boolean);
    return `
      <li class="adm-item">
        <div class="adm-item-info">
          ${area}
          ${cad.tabela === 'turmas'
            ? `<a class="adm-item-link" href="#/admin/turma/${e(item.id)}"><strong>${e(item.nome)}</strong> <span aria-hidden="true">›</span></a>`
            : `<strong>${e(item.nome ?? item.titulo)}</strong>`}
          ${cad.tabela === 'instrutores' ? `<span class="acesso-linha">Área do instrutor: ${item.user_id
            ? `<b>acesso ativo</b> (${e(item.acesso_email || '')})` : 'sem acesso'}</span>` : ''}
          ${item.codigo ? `<span class="codigo-linha">Código da família: <button type="button" class="codigo" data-copiar="${e(item.codigo)}" title="Copiar código">${e(item.codigo)}</button></span>` : ''}
          <span>${linhas.map(e).join(' · ')}</span>
          ${cad.tabela === 'alunos' && item.observacoes ? `<span class="obs-aluno"><b>Observações:</b> ${e(item.observacoes)}</span>` : ''}
        </div>
        <div class="adm-item-acoes">
          ${cad.tabela === 'instrutores' ? `<button type="button" class="link" data-acesso="${e(item.id)}">${item.user_id ? 'Alterar acesso' : 'Criar acesso'}</button>` : ''}
          <button type="button" class="link" data-editar="${e(item.id)}">Editar</button>
          <button type="button" class="link perigo" data-excluir="${e(item.id)}">Excluir</button>
        </div>
        ${cad.tabela === 'instrutores' && this.acessoAberto === item.id ? this.htmlAcesso(item) : ''}
      </li>`;
  },

  /* Login do instrutor na área #/instrutor (criado pela função definir_acesso_instrutor) */
  htmlAcesso(i) {
    const e = NAC.esc;
    return `
      <form class="adm-acesso" id="form-acesso" data-instrutor="${e(i.id)}" novalidate>
        <p class="dica">O instrutor entra pelo ícone azul no topo do app, com este e-mail e esta senha, e só vê as turmas atribuídas a ele.${i.user_id ? ' Para trocar a senha, digite uma nova.' : ''}</p>
        <div class="adm-campo"><label for="ac-email">E-mail de acesso</label>
          <input id="ac-email" type="email" autocomplete="off" value="${e(i.acesso_email || i.email || '')}" required></div>
        <div class="adm-campo"><label for="ac-senha">${i.user_id ? 'Nova senha' : 'Senha'} (mínimo 8 caracteres)</label>
          <div class="ac-senha-linha"><input id="ac-senha" type="text" autocomplete="off" spellcheck="false" minlength="8" required>
          <button type="button" class="botao secundario" id="ac-gerar">Gerar senha</button></div></div>
        <div class="adm-form-acoes">
          <button class="botao" type="submit">${i.user_id ? 'Salvar acesso' : 'Criar acesso'}</button>
          <button class="botao secundario" type="button" id="ac-cancelar">Cancelar</button>
          ${i.user_id ? '<button class="link perigo" type="button" id="ac-remover">Remover acesso</button>' : ''}
        </div>
      </form>`;
  },

  ligarAcesso(form) {
    const id = form.dataset.instrutor;
    form.querySelector('#ac-email').focus();
    form.querySelector('#ac-gerar').addEventListener('click', () => {
      const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
      const n = crypto.getRandomValues(new Uint32Array(10));
      form.querySelector('#ac-senha').value = Array.from(n, x => letras[x % letras.length]).join('');
    });
    form.querySelector('#ac-cancelar').addEventListener('click', () => { this.acessoAberto = null; this.renderPainel(); });
    const rem = form.querySelector('#ac-remover');
    if (rem) rem.addEventListener('click', async () => {
      if (!rem.classList.contains('confirmar')) { rem.classList.add('confirmar'); rem.textContent = 'Confirmar remoção?'; return; }
      rem.disabled = true;
      const { error } = await NAC.db.rpc('remover_acesso_instrutor', { p_instrutor: id });
      this.acessoAberto = null; await this.carregar();
      this.renderPainel(error ? '' : 'Acesso removido. O instrutor não entra mais na área do instrutor.', error ? 'Não foi possível remover: ' + error.message : '');
    });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const email = form.querySelector('#ac-email').value.trim().toLowerCase(), senha = form.querySelector('#ac-senha').value;
      const erro = (m) => { let p = form.querySelector('.adm-erro'); if (!p) { p = document.createElement('p'); p.className = 'adm-erro'; p.setAttribute('role', 'alert'); form.querySelector('.adm-form-acoes').before(p); } p.textContent = m; };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { erro('Digite um e-mail válido.'); return; }
      if (senha.length < 8) { erro('A senha precisa ter pelo menos 8 caracteres.'); return; }
      const b = form.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Salvando…';
      const { error } = await NAC.db.rpc('definir_acesso_instrutor', { p_instrutor: id, p_email: email, p_senha: senha });
      if (error) { b.disabled = false; b.textContent = 'Tentar de novo'; erro('Não foi possível salvar o acesso: ' + error.message); return; }
      this.acessoAberto = null; await this.carregar();
      this.renderPainel(`Acesso salvo. Passe ao instrutor o e-mail ${email} e a senha ${senha}. Ele entra pelo ícone azul no topo do app.`);
    });
  },

  htmlForm(cad) {
    const e = NAC.esc;
    const item = this.editando.id ? this.dados[this.aba].find(x => x.id === this.editando.id) || {} : {};
    const campo = (c) => {
      const id = `f-${c.nome}`, v = item[c.nome] ?? '';
      const req = c.obrigatorio ? 'required' : '';
      const rotulo = `<label for="${id}">${e(c.label)}${c.obrigatorio ? ' *' : ''}</label>`;
      if (c.tipo === 'select') return `<div class="adm-campo">${rotulo}
        <select id="${id}" name="${c.nome}" ${req}>
          <option value="">${c.obrigatorio ? 'Escolha…' : 'Nenhum'}</option>
          ${c.opcoes().map(o => `<option value="${e(o.valor)}" ${o.valor === v ? 'selected' : ''}>${e(o.texto)}</option>`).join('')}
        </select></div>`;
      if (c.tipo === 'textarea') return `<div class="adm-campo largo">${rotulo}<textarea id="${id}" name="${c.nome}" rows="3">${e(v)}</textarea></div>`;
      if (c.tipo === 'foto') return `<div class="adm-campo largo"><span class="rotulo">${e(c.label)}</span>
        <div class="adm-foto">
          <span class="avatar-prev" id="foto-prev">${v ? `<img src="${e(v)}" alt="">` : 'Sem foto'}</span>
          <div class="adm-foto-acoes">
            <label class="botao secundario" for="f-foto">Escolher foto</label>
            <input id="f-foto" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only">
            ${v ? '<label class="adm-check"><input type="checkbox" id="f-foto-remover"> Remover foto</label>' : ''}
            <p class="dica">JPG, PNG ou WEBP. A foto é reduzida automaticamente.</p>
          </div>
        </div></div>`;
      if (c.tipo === 'turmas') {
        const marcadas = (item.matriculas || []).map(m => m.turma_id);
        return `<fieldset class="adm-campo largo"><legend>${e(c.label)}</legend>
          ${this.dados.turmas.length ? `<div class="adm-checks">${this.dados.turmas.map(t => `
            <label><input type="checkbox" name="turmas" value="${e(t.id)}" ${marcadas.includes(t.id) ? 'checked' : ''}> ${e(t.nome)}</label>`).join('')}</div>`
          : '<p class="dica">Cadastre turmas primeiro.</p>'}
        </fieldset>`;
      }
      return `<div class="adm-campo">${rotulo}<input id="${id}" name="${c.nome}" type="${c.tipo || 'text'}" value="${e(v)}" ${req} ${c.dica ? `placeholder="${e(c.dica)}"` : ''}></div>`;
    };
    return `
      <form class="adm-form" id="form" novalidate>
        <h2>${this.editando.id ? 'Editar' : 'Novo'} ${e(cad.singular)}</h2>
        ${this.aba === 'alunos' ? `<p class="dica">${item.codigo ? `Código da família: <strong class="codigo">${e(item.codigo)}</strong> (não muda).` : 'O código da família (4 letras e 4 números) é criado automaticamente ao salvar.'}</p>` : ''}
        ${cad.aviso ? `<p class="dica">${e(cad.aviso)}</p>` : ''}
        <div class="adm-campos">${cad.campos.map(campo).join('')}</div>
        <p class="adm-erro" role="alert"></p>
        <div class="adm-form-acoes">
          <button class="botao" type="submit">Salvar</button>
          <button class="botao secundario" type="button" id="cancelar">Cancelar</button>
        </div>
      </form>`;
  },

  ligarEventos(cad) {
    const el = this.el;
    el.querySelector('#sair').addEventListener('click', async () => {
      await NAC.db.auth.signOut();
      this.editando = null;
      this.dados = { instrutores: [], turmas: [], alunos: [], agenda: [], equipe: [] };
      this.renderLogin();
    });
    el.querySelectorAll('[data-aba]').forEach(b => b.addEventListener('click', () => {
      this.aba = b.dataset.aba; this.editando = null; this.cfgAparencia = null; this.acessoAberto = null; this.respondendo = null; this.pastaFig = null; this.renomeandoFig = null; this.renderPainel();
    }));
    const novo = el.querySelector('#novo');
    if (novo) novo.addEventListener('click', () => { this.editando = { tipo: this.aba, id: null }; this.renderPainel(); });
    el.querySelectorAll('[data-editar]').forEach(b => b.addEventListener('click', () => {
      this.editando = { tipo: this.aba, id: b.dataset.editar }; this.renderPainel();
    }));
    // Excluir pede confirmação no próprio botão (2º clique confirma)
    el.querySelectorAll('[data-excluir]').forEach(b => b.addEventListener('click', async () => {
      if (!b.classList.contains('confirmar')) {
        b.classList.add('confirmar'); b.textContent = 'Confirmar exclusão?';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = 'Excluir'; } }, 4000);
        return;
      }
      b.disabled = true;
      const { error } = await NAC.db.from(cad.tabela).delete().eq('id', b.dataset.excluir);
      await this.carregar();
      if (error) this.renderPainel('', 'Não foi possível excluir: ' + error.message);
      else this.renderPainel('Cadastro excluído.');
    }));
    const form = el.querySelector('#form');
    if (form) {
      form.querySelector('#cancelar').addEventListener('click', () => { this.editando = null; this.renderPainel(); });
      form.addEventListener('submit', (ev) => { ev.preventDefault(); this.salvar(cad, form); });
      const primeiro = form.querySelector('input, select'); if (primeiro) primeiro.focus();
      const foto = form.querySelector('#f-foto');
      if (foto) foto.addEventListener('change', () => {
        const prev = form.querySelector('#foto-prev');
        if (foto.files[0]) prev.innerHTML = `<img src="${URL.createObjectURL(foto.files[0])}" alt="">`;
      });
    }
    el.querySelectorAll('[data-acesso]').forEach(b => b.addEventListener('click', () => {
      this.acessoAberto = this.acessoAberto === b.dataset.acesso ? null : b.dataset.acesso; this.renderPainel();
    }));
    const fa = el.querySelector('#form-acesso');
    if (fa) this.ligarAcesso(fa);
    el.querySelectorAll('[data-copiar]').forEach(b => b.addEventListener('click', async () => {
      const codigo = b.dataset.copiar;
      try { await navigator.clipboard.writeText(codigo); b.textContent = 'Copiado!'; }
      catch (err) { b.textContent = codigo; return; }
      setTimeout(() => { if (b.isConnected) b.textContent = codigo; }, 1500);
    }));
    const intro = el.querySelector('#form-intro');
    if (intro) intro.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const botao = intro.querySelector('button'); botao.disabled = true; botao.textContent = 'Salvando…';
      const agora = new Date().toISOString();
      const linhas = [['nac_sobre', '#sobre'], ['equipe_intro', '#intro']]
        .map(([chave, sel]) => ({ chave, valor: intro.querySelector(sel).value.trim() || null, atualizado_em: agora }));
      const { error } = await NAC.db.from('textos').upsert(linhas);
      if (error) { this.renderPainel('', 'Não foi possível salvar os textos: ' + error.message); return; }
      this.textos = { ...(this.textos || {}), ...Object.fromEntries(linhas.map(l => [l.chave, l.valor])) };
      this.renderPainel('Textos salvos.');
    });
  },

  /* Reduz a foto para no máximo 600px (JPEG) e envia ao Storage; devolve o endereço público */
  async enviarFoto(arquivo) {
    const img = await createImageBitmap(arquivo);
    const escala = Math.min(1, 600 / Math.max(img.width, img.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.85));
    const caminho = `${crypto.randomUUID()}.jpg`;
    const { error } = await NAC.db.storage.from('equipe').upload(caminho, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    return NAC.db.storage.from('equipe').getPublicUrl(caminho).data.publicUrl;
  },

  apagarFoto(url) {
    const caminho = String(url).split('/equipe/').pop();
    if (caminho) NAC.db.storage.from('equipe').remove([caminho]);   // melhor esforço
  },

  async salvar(cad, form) {
    const erroEl = form.querySelector('.adm-erro');
    const faltando = cad.campos.filter(c => c.obrigatorio && !form.elements[c.nome].value.trim());
    if (faltando.length) { erroEl.textContent = 'Preencha: ' + faltando.map(c => c.label).join(', ') + '.'; form.elements[faltando[0].nome].focus(); return; }

    const registro = {};
    cad.campos.filter(c => c.tipo !== 'turmas' && c.tipo !== 'foto').forEach(c => {
      const v = form.elements[c.nome].value.trim();
      registro[c.nome] = v === '' ? null : v;
    });
    const botao = form.querySelector('[type=submit]');
    botao.disabled = true; botao.textContent = 'Salvando…';

    const id = this.editando.id;
    if (cad.campos.some(c => c.tipo === 'foto')) {
      const antiga = id ? (this.dados[this.aba].find(x => x.id === id) || {}).foto_url : null;
      const arquivo = form.querySelector('#f-foto').files[0];
      const remover = form.querySelector('#f-foto-remover');
      try {
        if (arquivo) registro.foto_url = await this.enviarFoto(arquivo);
        else if (remover && remover.checked) registro.foto_url = null;
        if (antiga && (arquivo || (remover && remover.checked))) this.apagarFoto(antiga);
      } catch (err) {
        botao.disabled = false; botao.textContent = 'Salvar';
        erroEl.textContent = 'Não foi possível enviar a foto: ' + (err.message || err); return;
      }
    }
    const q = NAC.db.from(cad.tabela);
    const { data, error } = id
      ? await q.update(registro).eq('id', id).select('id').single()
      : await q.insert(registro).select('id').single();

    let erro = error;
    if (!erro && this.aba === 'alunos') {
      const turmas = [...form.querySelectorAll('input[name=turmas]:checked')].map(c => c.value);
      const del = await NAC.db.from('matriculas').delete().eq('aluno_id', data.id);
      erro = del.error;
      if (!erro && turmas.length) {
        const ins = await NAC.db.from('matriculas').insert(turmas.map(turma_id => ({ aluno_id: data.id, turma_id })));
        erro = ins.error;
      }
    }
    if (erro) { botao.disabled = false; botao.textContent = 'Salvar'; erroEl.textContent = 'Não foi possível salvar: ' + erro.message; return; }

    this.editando = null;
    await this.carregar();
    this.renderPainel(id ? 'Alterações salvas.' : 'Cadastro criado.');
  }
};
