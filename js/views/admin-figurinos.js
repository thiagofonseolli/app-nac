/* Aba "Figurinos" do painel: código de acesso do acervo, pastas (quadrados com nome)
   e fotos de cada pasta. Visitantes veem em #/figurinos (js/views/figurinos.js).
   Banco: supabase/20-acervo-figurinos.sql. O "dono" é o painel (NAC.views.admin). */
window.NAC = window.NAC || {};

NAC.figurinosAdmin = {
  async carregar(dono) {
    const db = NAC.db;
    const [c, p, f] = await Promise.all([
      db.from('acervo_config').select('codigo').eq('id', 1).maybeSingle(),
      db.from('acervo_pastas').select('*').order('ordem', { nullsFirst: false }).order('nome'),
      db.from('acervo_fotos').select('*').order('criado_em')
    ]);
    const erro = c.error || p.error || f.error;
    dono.figurinos = {
      erro: erro ? 'Não foi possível carregar o acervo de figurinos: ' + erro.message : '',
      codigo: (c.data && c.data.codigo) || '',
      pastas: p.data || [],
      fotos: f.data || []
    };
  },

  fotosDa(dono, pastaId) { return dono.figurinos.fotos.filter(x => x.pasta_id === pastaId); },

  html(dono) {
    const e = NAC.esc, fig = dono.figurinos || { pastas: [], fotos: [], codigo: '' };
    const aberta = dono.pastaFig && fig.pastas.find(p => p.id === dono.pastaFig);
    if (aberta) return this.htmlPasta(dono, aberta);
    return `
      ${fig.erro ? `<p class="adm-erro" role="alert">${e(fig.erro)}</p>` : ''}
      <form class="adm-form" id="fig-codigo" novalidate>
        <h2>Código de acesso do acervo</h2>
        <p class="dica">Quem toca em "Acervo de figurinos" na página inicial precisa digitar este código. Sem código, ninguém entra.</p>
        <div class="adm-campo largo"><label for="fig-cod">Código</label>
          <div class="ac-senha-linha">
            <input id="fig-cod" type="text" maxlength="40" autocomplete="off" spellcheck="false" value="${e(fig.codigo)}" placeholder="Ex.: FIGURINO2026">
            <button class="botao" type="submit">Salvar código</button>
          </div>
          <p class="dica">Letras e números. Maiúsculas e minúsculas valem igual.</p></div>
      </form>

      <div class="adm-barra">
        <h2>Pastas do acervo</h2>
        <button class="botao" type="button" id="fig-nova">+ Nova pasta</button>
      </div>
      ${dono.renomeandoFig === 'nova' ? this.htmlNome('', 'Criar pasta') : ''}
      ${fig.pastas.length ? `<ul class="adm-lista">${fig.pastas.map(p => {
        const qtd = this.fotosDa(dono, p.id).length;
        return dono.renomeandoFig === p.id ? `<li class="adm-item">${this.htmlNome(p.nome, 'Salvar nome', p.id)}</li>` : `
        <li class="adm-item">
          <div class="adm-item-info">
            <strong>${e(p.nome)}</strong>
            <span>${qtd} foto${qtd === 1 ? '' : 's'}</span>
          </div>
          <div class="adm-item-acoes">
            <button type="button" class="link" data-fig-abrir="${e(p.id)}">Fotos</button>
            <button type="button" class="link" data-fig-renomear="${e(p.id)}">Renomear</button>
            <button type="button" class="link perigo" data-fig-excluir="${e(p.id)}">Excluir</button>
          </div>
        </li>`; }).join('')}</ul>`
        : '<section class="vazio"><p>Nenhuma pasta ainda. Crie a primeira, por exemplo "Festa Junina" ou "Espetáculo de fim de ano".</p></section>'}`;
  },

  htmlNome(valor, rotulo, id = '') {
    const e = NAC.esc;
    return `
      <form class="adm-form fig-nome" id="fig-form-nome" data-id="${e(id)}" novalidate>
        <div class="adm-campo largo"><label for="fig-nome">Nome da pasta</label>
          <input id="fig-nome" type="text" maxlength="80" value="${e(valor)}" required></div>
        <p class="adm-erro" role="alert"></p>
        <div class="adm-form-acoes">
          <button class="botao" type="submit">${e(rotulo)}</button>
          <button class="botao secundario" type="button" id="fig-cancelar">Cancelar</button>
        </div>
      </form>`;
  },

  htmlPasta(dono, p) {
    const e = NAC.esc, fotos = this.fotosDa(dono, p.id);
    return `
      <div class="adm-barra">
        <div>
          <button type="button" class="link" id="fig-voltar">← Todas as pastas</button>
          <h2>${e(p.nome)}</h2>
        </div>
        <label class="botao" for="fig-arquivos">+ Adicionar fotos</label>
        <input id="fig-arquivos" type="file" accept="image/jpeg,image/png,image/webp" multiple class="sr-only">
      </div>
      <p class="dica" id="fig-progresso">JPG, PNG ou WEBP. Pode escolher várias de uma vez; as fotos são reduzidas automaticamente.</p>
      ${fotos.length ? `<div class="galeria adm-galeria">${fotos.map(f => `
        <figure class="galeria-foto">
          <img src="${e(f.url)}" alt="" loading="lazy">
          <button type="button" class="link perigo" data-fig-foto="${e(f.id)}">Excluir</button>
        </figure>`).join('')}</div>`
        : '<section class="vazio"><p>Ainda não há fotos nesta pasta.</p></section>'}`;
  },

  /* Reduz a foto para no máximo 1600px (JPEG) e envia ao Storage */
  async enviar(arquivo) {
    const img = await createImageBitmap(arquivo);
    const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.85));
    const caminho = `${crypto.randomUUID()}.jpg`;
    const { error } = await NAC.db.storage.from('figurinos').upload(caminho, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    return { caminho, url: NAC.db.storage.from('figurinos').getPublicUrl(caminho).data.publicUrl };
  },

  ligar(dono, el) {
    const fig = dono.figurinos;
    const recarregar = async (aviso, erro) => { await this.carregar(dono); dono.renderPainel(aviso, erro); };

    const fc = el.querySelector('#fig-codigo');
    if (fc) fc.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const codigo = fc.querySelector('#fig-cod').value.trim();
      if (codigo && !/^[\p{L}\p{N}]{4,40}$/u.test(codigo)) { dono.renderPainel('', 'O código precisa ter de 4 a 40 letras ou números, sem espaços.'); return; }
      const b = fc.querySelector('button'); b.disabled = true; b.textContent = 'Salvando…';
      const { error } = await NAC.db.from('acervo_config').upsert({ id: 1, codigo: codigo || null, atualizado_em: new Date().toISOString() });
      if (error) { recarregar('', 'Não foi possível salvar o código: ' + error.message); return; }
      recarregar(codigo ? `Código salvo. Passe "${codigo}" a quem pode ver o acervo.` : 'Código apagado. Ninguém entra no acervo até você definir um código.');
    });

    const nova = el.querySelector('#fig-nova');
    if (nova) nova.addEventListener('click', () => { dono.renomeandoFig = 'nova'; dono.renderPainel(); });
    el.querySelectorAll('[data-fig-renomear]').forEach(b => b.addEventListener('click', () => { dono.renomeandoFig = b.dataset.figRenomear; dono.renderPainel(); }));
    el.querySelectorAll('[data-fig-abrir]').forEach(b => b.addEventListener('click', () => { dono.pastaFig = b.dataset.figAbrir; dono.renderPainel(); }));

    const fn = el.querySelector('#fig-form-nome');
    if (fn) {
      const campo = fn.querySelector('#fig-nome'); campo.focus();
      fn.querySelector('#fig-cancelar').addEventListener('click', () => { dono.renomeandoFig = null; dono.renderPainel(); });
      fn.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const nome = campo.value.trim();
        if (!nome) { fn.querySelector('.adm-erro').textContent = 'Digite o nome da pasta.'; return; }
        const b = fn.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Salvando…';
        const id = fn.dataset.id;
        const { error } = id ? await NAC.db.from('acervo_pastas').update({ nome }).eq('id', id)
          : await NAC.db.from('acervo_pastas').insert({ nome });
        if (error) { b.disabled = false; b.textContent = 'Salvar'; fn.querySelector('.adm-erro').textContent = 'Não foi possível salvar: ' + error.message; return; }
        dono.renomeandoFig = null;
        recarregar(id ? 'Nome da pasta salvo.' : 'Pasta criada. Toque em "Fotos" para enviar as fotos dos figurinos.');
      });
    }

    // Excluir pasta (2º clique confirma): apaga as fotos do Storage e a pasta
    el.querySelectorAll('[data-fig-excluir]').forEach(b => b.addEventListener('click', async () => {
      if (!b.classList.contains('confirmar')) {
        b.classList.add('confirmar'); b.textContent = 'Excluir pasta e fotos?';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = 'Excluir'; } }, 4000);
        return;
      }
      b.disabled = true;
      const id = b.dataset.figExcluir;
      const caminhos = this.fotosDa(dono, id).map(f => f.caminho);
      const { error } = await NAC.db.from('acervo_pastas').delete().eq('id', id);
      if (!error && caminhos.length) NAC.db.storage.from('figurinos').remove(caminhos);   // melhor esforço
      recarregar(error ? '' : 'Pasta excluída.', error ? 'Não foi possível excluir: ' + error.message : '');
    }));

    // Dentro da pasta
    const voltar = el.querySelector('#fig-voltar');
    if (voltar) voltar.addEventListener('click', () => { dono.pastaFig = null; dono.renderPainel(); });
    const arquivos = el.querySelector('#fig-arquivos');
    if (arquivos) arquivos.addEventListener('change', async () => {
      const lista = [...arquivos.files]; if (!lista.length) return;
      const prog = el.querySelector('#fig-progresso');
      let ok = 0; const falhas = [];
      for (const [i, arq] of lista.entries()) {
        prog.textContent = `Enviando foto ${i + 1} de ${lista.length}…`;
        try {
          const { caminho, url } = await this.enviar(arq);
          const { error } = await NAC.db.from('acervo_fotos').insert({ pasta_id: dono.pastaFig, caminho, url });
          if (error) { NAC.db.storage.from('figurinos').remove([caminho]); throw error; }
          ok++;
        } catch (err) { falhas.push(`${arq.name} (${err.message || err})`); }
      }
      recarregar(ok ? `${ok} foto${ok === 1 ? ' enviada' : 's enviadas'}.` : '', falhas.length ? 'Não foi possível enviar: ' + falhas.join('; ') : '');
    });
    el.querySelectorAll('[data-fig-foto]').forEach(b => b.addEventListener('click', async () => {
      if (!b.classList.contains('confirmar')) {
        b.classList.add('confirmar'); b.textContent = 'Confirmar?';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = 'Excluir'; } }, 4000);
        return;
      }
      b.disabled = true;
      const f = fig.fotos.find(x => x.id === b.dataset.figFoto);
      const { error } = await NAC.db.from('acervo_fotos').delete().eq('id', f.id);
      if (!error) NAC.db.storage.from('figurinos').remove([f.caminho]);
      recarregar(error ? '' : 'Foto excluída.', error ? 'Não foi possível excluir: ' + error.message : '');
    }));
  }
};
