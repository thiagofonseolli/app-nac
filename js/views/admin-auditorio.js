/* Aba "Reserva de auditório/audiovisual" do painel: pedidos de pré-reserva
   (aceitar ou recusar), reservas confirmadas e quem tem acesso (e-mail + código).
   Visitantes usam #/auditorio (js/views/auditorio.js).
   Banco: supabase/21-reserva-auditorio.sql. O "dono" é o painel (NAC.views.admin). */
window.NAC = window.NAC || {};

NAC.auditorioAdmin = {
  async carregar(dono) {
    const db = NAC.db;
    const [a, r] = await Promise.all([
      db.from('reserva_acessos').select('*').order('email'),
      db.from('reservas_auditorio').select('*').order('data').order('hora_inicio')
    ]);
    const erro = a.error || r.error;
    dono.auditorio = {
      erro: erro ? 'Não foi possível carregar as reservas do auditório: ' + erro.message : '',
      acessos: a.data || [],
      reservas: (r.data || []).map(x => ({ ...x, inicio: String(x.hora_inicio).slice(0, 5), fim: String(x.hora_fim).slice(0, 5) }))
    };
  },

  pendentes(dono) {
    const hoje = NAC.views.auditorio.hojeISO();
    return ((dono.auditorio || {}).reservas || []).filter(r => r.status === 'pendente' && r.data >= hoje).length;
  },

  data(iso) {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  },

  codigoAleatorio() {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', v = crypto.getRandomValues(new Uint8Array(6));
    return [...v].map(x => letras[x % letras.length]).join('');
  },

  html(dono) {
    const e = NAC.esc, au = dono.auditorio || { acessos: [], reservas: [] };
    const hoje = NAC.views.auditorio.hojeISO();
    const pedidos = au.reservas.filter(r => r.status === 'pendente' && r.data >= hoje);
    const confirmadas = au.reservas.filter(r => r.status === 'aceita' && r.data >= hoje);
    const item = (r, acoes) => `
      <li class="adm-item">
        <div class="adm-item-info">
          <strong class="primeira-maiuscula">${e(this.data(r.data))}</strong>
          <span class="reserva-hora">${e(NAC.views.auditorio.horario(r))} · ${e(r.evento)}</span>
          <span>${e(r.email)}</span>
        </div>
        <div class="adm-item-acoes">${acoes}</div>
      </li>`;
    return `
      ${au.erro ? `<p class="adm-erro" role="alert">${e(au.erro)}</p>` : ''}
      <div class="adm-barra"><h2>Pedidos aguardando resposta</h2></div>
      <p class="dica">Ao aceitar, o dia fica vermelho no calendário e, ao tocar, aparecem "Reservado", o horário, o evento e o e-mail do responsável. Ao recusar, o horário fica livre de novo.</p>
      ${pedidos.length ? `<ul class="adm-lista">${pedidos.map(r => item(r, `
          <button type="button" class="botao" data-au-aceitar="${e(r.id)}">Aceitar</button>
          <button type="button" class="botao secundario" data-au-recusar="${e(r.id)}">Recusar</button>`)).join('')}</ul>`
        : '<section class="vazio"><p>Nenhum pedido aguardando.</p></section>'}

      <div class="adm-barra"><h2>Reservas confirmadas</h2></div>
      ${confirmadas.length ? `<ul class="adm-lista">${confirmadas.map(r => item(r, `
          <span class="selo reservado">Reservado</span>
          <button type="button" class="link perigo" data-au-cancelar="${e(r.id)}">Cancelar reserva</button>`)).join('')}</ul>`
        : '<section class="vazio"><p>Nenhuma reserva confirmada a partir de hoje.</p></section>'}

      <form class="adm-form" id="au-acesso" novalidate>
        <h2>Quem pode pedir reserva</h2>
        <p class="dica">Cadastre o e-mail e o código de cada pessoa. Ela toca em "Reserva de auditório/audiovisual" na página inicial e entra com os dois.</p>
        <div class="adm-campos">
          <div class="adm-campo"><label for="au-email">E-mail</label>
            <input id="au-email" type="email" maxlength="120" autocomplete="off" spellcheck="false" placeholder="nome@exemplo.com"></div>
          <div class="adm-campo"><label for="au-codigo">Código</label>
            <div class="ac-senha-linha">
              <input id="au-codigo" type="text" maxlength="40" autocomplete="off" spellcheck="false" value="${e(this.codigoAleatorio())}">
              <button type="button" class="botao secundario" id="au-gerar">Gerar outro</button>
            </div></div>
        </div>
        <p class="dica">Se o e-mail já estiver cadastrado, o código dele é trocado pelo novo.</p>
        <div class="adm-form-acoes"><button class="botao" type="submit">Salvar acesso</button></div>
      </form>
      ${au.acessos.length ? `<ul class="adm-lista">${au.acessos.map(a => `
        <li class="adm-item">
          <div class="adm-item-info">
            <strong>${e(a.email)}</strong>
            <span>Código: ${e(a.codigo)}</span>
          </div>
          <div class="adm-item-acoes">
            <button type="button" class="link perigo" data-au-excluir="${e(a.id)}">Excluir</button>
          </div>
        </li>`).join('')}</ul>`
        : '<section class="vazio"><p>Ninguém cadastrado ainda. Sem cadastro, ninguém consegue pedir reserva.</p></section>'}`;
  },

  ligar(dono, el) {
    const recarregar = async (aviso, erro) => { await this.carregar(dono); dono.renderPainel(aviso, erro); };
    const reserva = (id) => dono.auditorio.reservas.find(r => r.id === id);
    const confirmar = (b, texto, original) => {
      if (b.classList.contains('confirmar')) return true;
      b.classList.add('confirmar'); b.textContent = texto;
      setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = original; } }, 4000);
      return false;
    };

    el.querySelectorAll('[data-au-aceitar]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Aceitando…';
      const r = reserva(b.dataset.auAceitar);
      const { error } = await NAC.db.from('reservas_auditorio')
        .update({ status: 'aceita', decidido_em: new Date().toISOString() }).eq('id', r.id);
      recarregar(error ? '' : `Reserva aceita: ${this.data(r.data)}, ${NAC.views.auditorio.horario(r)} (${r.evento}), para ${r.email}.`, error ? 'Não foi possível aceitar: ' + error.message : '');
    }));
    el.querySelectorAll('[data-au-recusar]').forEach(b => b.addEventListener('click', async () => {
      if (!confirmar(b, 'Recusar mesmo?', 'Recusar')) return;
      b.disabled = true;
      const r = reserva(b.dataset.auRecusar);
      const { error } = await NAC.db.from('reservas_auditorio').delete().eq('id', r.id);
      recarregar(error ? '' : 'Pedido recusado. O horário está livre de novo.', error ? 'Não foi possível recusar: ' + error.message : '');
    }));
    el.querySelectorAll('[data-au-cancelar]').forEach(b => b.addEventListener('click', async () => {
      if (!confirmar(b, 'Cancelar mesmo?', 'Cancelar reserva')) return;
      b.disabled = true;
      const { error } = await NAC.db.from('reservas_auditorio').delete().eq('id', b.dataset.auCancelar);
      recarregar(error ? '' : 'Reserva cancelada. O horário está livre de novo.', error ? 'Não foi possível cancelar: ' + error.message : '');
    }));

    const gerar = el.querySelector('#au-gerar');
    if (gerar) gerar.addEventListener('click', () => { el.querySelector('#au-codigo').value = this.codigoAleatorio(); });
    const form = el.querySelector('#au-acesso');
    if (form) form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const email = form.querySelector('#au-email').value.trim().toLowerCase();
      const codigo = form.querySelector('#au-codigo').value.trim().toUpperCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { dono.renderPainel('', 'Digite um e-mail válido.'); return; }
      if (!/^[\p{L}\p{N}]{4,40}$/u.test(codigo)) { dono.renderPainel('', 'O código precisa ter de 4 a 40 letras ou números, sem espaços.'); return; }
      const b = form.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Salvando…';
      const { error } = await NAC.db.from('reserva_acessos').upsert({ email, codigo }, { onConflict: 'email' });
      recarregar(error ? '' : `Acesso salvo. Passe a ${email} o código "${codigo}".`, error ? 'Não foi possível salvar o acesso: ' + error.message : '');
    });
    el.querySelectorAll('[data-au-excluir]').forEach(b => b.addEventListener('click', async () => {
      if (!confirmar(b, 'Excluir acesso?', 'Excluir')) return;
      b.disabled = true;
      const { error } = await NAC.db.from('reserva_acessos').delete().eq('id', b.dataset.auExcluir);
      recarregar(error ? '' : 'Acesso excluído. As reservas já feitas continuam no calendário.', error ? 'Não foi possível excluir: ' + error.message : '');
    }));
  }
};
