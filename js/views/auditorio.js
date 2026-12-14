/* Reserva de auditório/audiovisual (#/auditorio).
   1) pede e-mail e código (cadastrados pelo administrador no painel);
   2) mostra um calendário: livre, pré-reserva (amarelo) e reservado (vermelho);
   3) tocar num dia livre pede a pré-reserva; num dia vermelho mostra "Reservado"
      e o e-mail do responsável.
   O administrador aceita ou recusa na aba "Reserva de auditório/audiovisual".
   Dados só pelas funções de supabase/21-reserva-auditorio.sql.
   E-mail e código ficam guardados só nesta aba do navegador (sessionStorage). */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.iconeAuditorio = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2.5" width="16" height="9.5" rx="1.5"/><path d="M10.5 5.2l3.6 2.05-3.6 2.05z"/><path d="M2.5 16.5c4.6-1.9 14.4-1.9 19 0"/><path d="M4 21c4-1.6 12-1.6 16 0"/></svg>';

NAC.views.auditorio = {
  chave: 'nac-auditorio-acesso',
  mes: null,   // Date no dia 1 do mês mostrado

  async render(el) {
    this.el = el;
    let salvo = null;
    try { salvo = JSON.parse(sessionStorage.getItem(this.chave) || 'null'); } catch (err) { salvo = null; }
    if (this.dados && salvo && this.acesso && salvo.email === this.acesso.email) { this.renderCalendario(); return; }
    if (salvo && salvo.email && salvo.codigo) await this.entrar(salvo.email, salvo.codigo, true);
    else this.renderLogin();
  },

  renderLogin(erro, email = '', codigo = '') {
    const e = NAC.esc;
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Reserva de auditório/audiovisual</p>
        <h1>Reservar o auditório</h1>
        <p>Entre com o seu e-mail e o código entregue pela coordenação do NAC para ver o calendário e pedir uma data.</p>
      </section>
      <form class="adm-login" id="login" novalidate>
        <label for="email">E-mail</label>
        <input id="email" type="email" autocomplete="email" inputmode="email" spellcheck="false" maxlength="120" value="${e(email)}" required>
        <label for="codigo">Código de acesso</label>
        <input id="codigo" class="campo-codigo" type="text" autocomplete="off" autocapitalize="characters"
          spellcheck="false" maxlength="40" value="${e(codigo)}" required>
        <p class="dica">O código pode ser digitado em maiúsculas ou minúsculas.</p>
        <p class="adm-erro" role="alert">${erro ? e(erro) : ''}</p>
        <button class="botao auditorio" type="submit">Entrar</button>
      </form>
      <p><a href="#/">← Voltar à página inicial</a></p>`;
    const form = this.el.querySelector('#login');
    (email ? form.querySelector('#codigo') : form.querySelector('#email')).focus();
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      this.entrar(form.querySelector('#email').value, form.querySelector('#codigo').value, false);
    });
  },

  async entrar(emailBruto, codigoBruto, automatico) {
    const email = String(emailBruto || '').trim().toLowerCase();
    const codigo = String(codigoBruto || '').trim().toUpperCase();
    if (!email || !codigo) { this.renderLogin(automatico ? '' : 'Digite o e-mail e o código.', email, codigo); return; }
    const b = this.el.querySelector('#login button');
    if (b) { b.disabled = true; b.textContent = 'Entrando…'; }
    else this.el.innerHTML = '<section class="saudacao"><p class="data">Carregando o calendário…</p></section>';
    const db = NAC.dbPublico || NAC.db;
    if (!db) { this.renderLogin('Não foi possível conectar. Verifique a internet e tente de novo.', email, codigo); return; }
    const { data, error } = await db.rpc('reserva_auditorio', { p_email: email, p_codigo: codigo });
    if (error) {
      const msg = /tentativas/i.test(error.message) ? error.message : 'Não foi possível entrar agora. Tente de novo.';
      this.renderLogin(msg, email, automatico ? '' : codigo); return;
    }
    if (!data) {
      sessionStorage.removeItem(this.chave);
      this.renderLogin(automatico ? '' : 'E-mail ou código incorreto. Confira com a coordenação.', email, codigo); return;
    }
    this.acesso = { email, codigo };
    sessionStorage.setItem(this.chave, JSON.stringify(this.acesso));
    this.dados = data;
    this.renderCalendario();
  },

  sair() {
    sessionStorage.removeItem(this.chave);
    this.acesso = null; this.dados = null;
    this.renderLogin();
  },

  hojeISO() {
    const h = new Date();
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
  },

  dataLonga(iso) {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  },

  renderCalendario(aviso, erro) {
    const e = NAC.esc;
    const hoje = new Date(), hojeISO = this.hojeISO();
    if (!this.mes) this.mes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const ano = this.mes.getFullYear(), mes = this.mes.getMonth();
    const iso = (d) => `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const porDia = Object.fromEntries((this.dados.reservas || []).map(r => [r.data, r]));
    const nomeMes = this.mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const inicio = new Date(ano, mes, 1).getDay(), dias = new Date(ano, mes + 1, 0).getDate();
    const celulas = [];
    for (let i = 0; i < inicio; i++) celulas.push('<span class="cal-dia cal-vazio" aria-hidden="true"></span>');
    for (let d = 1; d <= dias; d++) {
      const data = iso(d), r = porDia[data], passado = data < hojeISO;
      const estado = r ? (r.status === 'aceita' ? 'reservado' : 'pedido') : passado ? 'passado' : 'livre';
      const rotulo = { reservado: 'reservado', pedido: 'pré-reserva aguardando aprovação', passado: 'data passada', livre: 'livre, toque para pedir' }[estado];
      const classes = ['cal-dia', estado, data === hojeISO ? 'hoje' : '', r && r.minha ? 'minha' : ''].filter(Boolean).join(' ');
      celulas.push(estado === 'passado'
        ? `<span class="${classes}">${d}</span>`
        : `<button type="button" class="${classes}" data-dia="${data}" aria-label="${d} de ${e(nomeMes)}: ${rotulo}">${d}</button>`);
    }
    const meus = (this.dados.reservas || []).filter(r => r.minha && r.data >= hojeISO);
    this.el.innerHTML = `
      <section class="saudacao adm-cabecalho">
        <div>
          <p class="data">Reserva de auditório/audiovisual</p>
          <h1>Calendário do auditório</h1>
          <p>Toque num dia livre para pedir a reserva do dia inteiro. A coordenação confirma ou recusa.</p>
        </div>
        <button class="botao secundario" type="button" id="sair">Sair</button>
      </section>
      ${erro ? `<p class="adm-erro" role="alert">${e(erro)}</p>` : ''}
      ${aviso ? `<p class="adm-aviso" role="status">${e(aviso)}</p>` : ''}
      <section class="calendario cal-reserva" aria-label="Calendário do auditório">
        <div class="cal-topo">
          <button type="button" class="cal-nav" data-mes="-1" aria-label="Mês anterior">‹</button>
          <strong class="cal-mes">${e(nomeMes)}</strong>
          <button type="button" class="cal-nav" data-mes="1" aria-label="Próximo mês">›</button>
        </div>
        <div class="cal-semana" aria-hidden="true">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(s => `<span>${s}</span>`).join('')}</div>
        <div class="cal-grade">${celulas.join('')}</div>
        <ul class="cal-legenda">
          <li><span class="marca livre"></span>Livre</li>
          <li><span class="marca pedido"></span>Pré-reserva (aguardando)</li>
          <li><span class="marca reservado"></span>Reservado</li>
        </ul>
      </section>
      <section class="meus-pedidos">
        <h2>Meus pedidos</h2>
        <p class="dica">Entrou como <strong>${e(this.acesso.email)}</strong>.</p>
        ${meus.length ? `<ul class="adm-lista">${meus.map(r => `
          <li class="adm-item">
            <div class="adm-item-info">
              <strong class="primeira-maiuscula">${e(this.dataLonga(r.data))}</strong>
              <span>${r.status === 'aceita' ? 'Reservado ✔' : 'Aguardando a coordenação'}</span>
            </div>
            <span class="selo ${r.status === 'aceita' ? 'reservado' : 'pedido'}">${r.status === 'aceita' ? 'Reservado' : 'Pré-reserva'}</span>
          </li>`).join('')}</ul>`
          : '<p class="dica">Você ainda não tem pedidos a partir de hoje.</p>'}
      </section>
      <p><a href="#/">← Voltar à página inicial</a></p>`;
    this.el.querySelector('#sair').addEventListener('click', () => this.sair());
    this.el.querySelectorAll('[data-mes]').forEach(b => b.addEventListener('click', () => {
      this.mes = new Date(ano, mes + Number(b.dataset.mes), 1); this.renderCalendario();
    }));
    this.el.querySelectorAll('[data-dia]').forEach(b => b.addEventListener('click', () => this.abrirDia(b.dataset.dia, porDia[b.dataset.dia])));
  },

  /* Popup do dia: pedir, ver pré-reserva ou ver "Reservado" + e-mail */
  abrirDia(data, r) {
    const e = NAC.esc;
    let d = document.getElementById('popup-auditorio');
    if (!d) {
      d = Object.assign(document.createElement('dialog'), { id: 'popup-auditorio', className: 'popup popup-reserva' });
      document.body.appendChild(d);
      d.addEventListener('click', (ev) => { if (ev.target === d || ev.target.closest('[data-fechar]')) d.close(); });
    }
    const titulo = `<p class="data cal-pop-data">${e(this.dataLonga(data))}</p>`;
    let corpo;
    if (r && r.status === 'aceita') {
      corpo = `${titulo}
        <span class="selo reservado grande">Reservado</span>
        <p class="popup-texto">Responsável pela reserva:<br><strong class="email-resp">${e(r.email || '')}</strong></p>`;
    } else if (r) {
      corpo = `${titulo}
        <span class="selo pedido grande">Pré-reserva</span>
        <p class="popup-texto">${r.minha ? 'Você pediu este dia. Aguarde a confirmação da coordenação.' : 'Este dia já foi pedido e aguarda a confirmação da coordenação.'}</p>
        ${r.minha ? '<div class="adm-form-acoes"><button type="button" class="botao secundario" id="desistir">Desistir do pedido</button></div>' : ''}`;
    } else {
      corpo = `${titulo}
        <h2>Pedir este dia?</h2>
        <p class="popup-texto">O auditório fica reservado para <strong>${e(this.acesso.email)}</strong> o dia inteiro, depois que a coordenação aprovar.</p>
        <p class="adm-erro" role="alert"></p>
        <div class="adm-form-acoes">
          <button type="button" class="botao auditorio" id="pedir">Pedir pré-reserva</button>
          <button type="button" class="botao secundario" data-fechar>Cancelar</button>
        </div>`;
    }
    d.innerHTML = `<button type="button" class="popup-fechar" data-fechar aria-label="Fechar">×</button><div class="popup-corpo">${corpo}</div>`;
    const acao = async (botao, funcao, textoEspera, aviso) => {
      botao.disabled = true; botao.textContent = textoEspera;
      const { data: novo, error } = await (NAC.dbPublico || NAC.db).rpc(funcao, { p_email: this.acesso.email, p_codigo: this.acesso.codigo, p_data: data });
      if (error || !novo) {
        const msg = error ? (/data|dia|pedido|tentativas/i.test(error.message) ? error.message : 'Não foi possível concluir agora. Tente de novo.')
          : 'Seu acesso mudou. Entre de novo com o e-mail e o código.';
        if (!novo && !error) { d.close(); this.sair(); return; }
        d.close(); await this.atualizar(); this.renderCalendario('', msg); return;
      }
      this.dados = novo; d.close(); this.renderCalendario(aviso);
    };
    const pedir = d.querySelector('#pedir');
    if (pedir) pedir.addEventListener('click', () => acao(pedir, 'reservar_auditorio', 'Enviando…', 'Pré-reserva enviada. O dia aparece em amarelo até a coordenação responder.'));
    const desistir = d.querySelector('#desistir');
    if (desistir) desistir.addEventListener('click', () => acao(desistir, 'cancelar_pre_reserva', 'Desistindo…', 'Pedido retirado. O dia está livre de novo.'));
    if (!d.open) d.showModal();
  },

  async atualizar() {
    const { data } = await (NAC.dbPublico || NAC.db).rpc('reserva_auditorio', { p_email: this.acesso.email, p_codigo: this.acesso.codigo });
    if (data) this.dados = data;
  }
};
