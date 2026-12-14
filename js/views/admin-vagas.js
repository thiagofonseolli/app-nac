/* Aba "Solicitações de vaga" do painel: pedidos feitos no popup de cada turma
   da página inicial (nome do estudante e telefone). A coordenação marca como
   contatado ou exclui. Banco: supabase/23-solicitacao-vaga.sql.
   O "dono" é o painel (NAC.views.admin). */
window.NAC = window.NAC || {};

NAC.vagasAdmin = {
  async carregar(dono) {
    const { data, error } = await NAC.db.from('solicitacoes_vaga')
      .select('id, turma_id, turma_nome, estudante, telefone, status, criado_em, contatado_em')
      .order('criado_em', { ascending: false });
    dono.vagas = {
      erro: error ? 'Não foi possível carregar as solicitações de vaga: ' + error.message : '',
      lista: data || []
    };
  },

  novas(dono) {
    return ((dono.vagas || {}).lista || []).filter(v => v.status === 'nova').length;
  },

  quando(iso) {
    return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  },

  html(dono) {
    const e = NAC.esc, va = dono.vagas || { lista: [] };
    const novas = va.lista.filter(v => v.status === 'nova');
    const contatadas = va.lista.filter(v => v.status === 'contatado');
    const item = (v, acoes) => `
      <li class="adm-item">
        <div class="adm-item-info">
          <strong>${e(v.estudante)}</strong>
          <span class="vaga-turma">Turma: ${e(v.turma_nome)}</span>
          <a class="vaga-tel" href="tel:+55${e(v.telefone.replace(/\D/g, ''))}">${e(v.telefone)}</a>
          <span>Pedido em ${e(this.quando(v.criado_em))}${v.contatado_em ? ` · contatado em ${e(this.quando(v.contatado_em))}` : ''}</span>
        </div>
        <div class="adm-item-acoes">${acoes(v)}</div>
      </li>`;
    return `
      ${va.erro ? `<p class="adm-erro" role="alert">${e(va.erro)}</p>` : ''}
      <div class="adm-barra"><h2>Novas solicitações</h2></div>
      <p class="dica">Pedidos feitos no botão "Solicitar vaga" de cada turma, na página inicial. Depois de falar com a família, marque como contatado.</p>
      ${novas.length ? `<ul class="adm-lista">${novas.map(v => item(v, x => `
          <button type="button" class="botao" data-vg-contatado="${e(x.id)}">Marcar como contatado</button>
          <button type="button" class="link perigo" data-vg-excluir="${e(x.id)}">Excluir</button>`)).join('')}</ul>`
        : '<section class="vazio"><p>Nenhuma solicitação nova.</p></section>'}

      <div class="adm-barra"><h2>Já contatados</h2></div>
      ${contatadas.length ? `<ul class="adm-lista">${contatadas.map(v => item(v, x => `
          <span class="selo contatado">Contatado</span>
          <button type="button" class="link" data-vg-reabrir="${e(x.id)}">Voltar para novas</button>
          <button type="button" class="link perigo" data-vg-excluir="${e(x.id)}">Excluir</button>`)).join('')}</ul>`
        : '<section class="vazio"><p>Nenhuma solicitação contatada ainda.</p></section>'}`;
  },

  ligar(dono, el) {
    const recarregar = async (aviso, erro) => { await this.carregar(dono); dono.renderPainel(aviso, erro); };
    const mudar = (id, status) => NAC.db.from('solicitacoes_vaga')
      .update({ status, contatado_em: status === 'contatado' ? new Date().toISOString() : null }).eq('id', id);
    el.querySelectorAll('[data-vg-contatado]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      const { error } = await mudar(b.dataset.vgContatado, 'contatado');
      recarregar(error ? '' : 'Solicitação marcada como contatada.', error ? 'Não foi possível salvar: ' + error.message : '');
    }));
    el.querySelectorAll('[data-vg-reabrir]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      const { error } = await mudar(b.dataset.vgReabrir, 'nova');
      recarregar(error ? '' : 'Solicitação voltou para as novas.', error ? 'Não foi possível salvar: ' + error.message : '');
    }));
    el.querySelectorAll('[data-vg-excluir]').forEach(b => b.addEventListener('click', async () => {
      if (!b.classList.contains('confirmar')) {
        b.classList.add('confirmar'); b.textContent = 'Excluir mesmo?';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = 'Excluir'; } }, 4000);
        return;
      }
      b.disabled = true;
      const { error } = await NAC.db.from('solicitacoes_vaga').delete().eq('id', b.dataset.vgExcluir);
      recarregar(error ? '' : 'Solicitação excluída.', error ? 'Não foi possível excluir: ' + error.message : '');
    }));
  }
};
