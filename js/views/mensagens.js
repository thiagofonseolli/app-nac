/* Lista de mensagens das famílias com "Responder" e "Marcar como lida".
   Usada na aba "Mensagens dos pais" (área do instrutor) e na aba "Mensagens"
   (painel do administrador, mensagens à coordenação). O "dono" é a tela que
   mostra a lista: precisa de mensagens, respondendo, renderPainel(aviso, erro)
   e recarregarMensagens(). Quem pode ler e responder é decidido pelo banco. */
window.NAC = window.NAC || {};

NAC.mensagensUI = {
  quando(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  },

  html(dono, o) {
    const e = NAC.esc, lista = dono.mensagens || [];
    return `
      <div class="adm-barra"><h2>${e(o.titulo)}</h2></div>
      ${lista.length ? `<ul class="msgs-pais">${lista.map(m => `
        <li class="msg-pais${m.lida ? '' : ' nova'}">
          <div class="msg-topo">
            <strong>Família de ${e(o.aluno(m.aluno_id))}</strong>
            <span>${[o.detalhe ? o.detalhe(m) : '', this.quando(m.criado_em)].filter(Boolean).map(e).join(' · ')}</span>
          </div>
          <p>${e(m.texto)}</p>
          ${m.resposta && dono.respondendo !== m.id ? `
            <div class="msg-resposta"><span>${e(o.rotuloResposta || 'Sua resposta')} · ${e(this.quando(m.respondida_em))}</span><p>${e(m.resposta)}</p></div>` : ''}
          ${dono.respondendo === m.id ? `
            <form class="msg-responder" data-form-resp="${e(m.id)}" novalidate>
              <label for="resp-${e(m.id)}" class="sr-only">Resposta para a família de ${e(o.aluno(m.aluno_id))}</label>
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
        : `<section class="vazio"><p>${e(o.vazio)}</p></section>`}`;
  },

  ligar(dono, el) {
    el.querySelectorAll('[data-responder]').forEach(b => b.addEventListener('click', () => { dono.respondendo = b.dataset.responder; dono.renderPainel(); }));
    const fr = el.querySelector('[data-form-resp]');
    if (fr) {
      const campo = fr.querySelector('textarea'); campo.focus();
      fr.querySelector('[data-cancelar-resp]').addEventListener('click', () => { dono.respondendo = null; dono.renderPainel(); });
      fr.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const texto = campo.value.trim(), botao = fr.querySelector('button[type=submit]');
        if (!texto) { fr.querySelector('.adm-erro').textContent = 'Escreva a resposta.'; return; }
        botao.disabled = true; botao.textContent = 'Enviando…';
        const { error } = await NAC.db.from('mensagens_familia').update({ resposta: texto }).eq('id', fr.dataset.formResp);
        if (error) { botao.disabled = false; botao.textContent = 'Enviar resposta'; fr.querySelector('.adm-erro').textContent = 'Não foi possível enviar: ' + error.message; return; }
        dono.respondendo = null;
        await dono.recarregarMensagens();
        dono.renderPainel('Resposta enviada. A família vê na área da família.');
      });
    }
    el.querySelectorAll('[data-lida]').forEach(b => b.addEventListener('click', async () => {
      const msg = dono.mensagens.find(x => x.id === b.dataset.lida), lida = !msg.lida;
      b.disabled = true;
      const { error } = await NAC.db.from('mensagens_familia').update({ lida }).eq('id', msg.id);
      if (error) { dono.renderPainel('', 'Não foi possível atualizar a mensagem: ' + error.message); return; }
      msg.lida = lida; dono.renderPainel();
    }));
  }
};
