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
        <div class="fig-botoes">
          <button class="botao secundario" type="button" id="fig-camera">📷 Tirar foto</button>
          <label class="botao" for="fig-arquivos">+ Adicionar fotos</label>
        </div>
        <input id="fig-arquivos" type="file" accept="image/jpeg,image/png,image/webp" multiple class="sr-only">
        <input id="fig-captura" type="file" accept="image/*" capture="environment" class="sr-only">
      </div>
      <p class="dica" id="fig-progresso">"Tirar foto" usa a webcam do computador ou a câmera do celular. Em "Adicionar fotos": JPG, PNG ou WEBP, várias de uma vez. As fotos são reduzidas automaticamente. Escreva a legenda embaixo de cada foto; ela é salva sozinha.</p>
      ${fotos.length ? `<div class="galeria adm-galeria">${fotos.map(f => `
        <figure class="galeria-foto">
          <img src="${e(f.url)}" alt="${e(f.legenda || '')}" loading="lazy">
          <label class="sr-only" for="leg-${e(f.id)}">Legenda da foto</label>
          <input id="leg-${e(f.id)}" class="fig-legenda" type="text" maxlength="120" data-fig-legenda="${e(f.id)}" value="${e(f.legenda || '')}" placeholder="Escrever legenda…">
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

  /* Envia uma lista de arquivos para a pasta aberta e recarrega o painel */
  async enviarLista(dono, el, lista, recarregar) {
    if (!lista.length) return;
    const prog = el.querySelector('#fig-progresso');
    let ok = 0; const falhas = [];
    for (const [i, arq] of lista.entries()) {
      prog.textContent = `Enviando foto ${i + 1} de ${lista.length}…`;
      try { await this.salvarFoto(dono, arq); ok++; }
      catch (err) { falhas.push(`${arq.name || 'foto'} (${err.message || err})`); }
    }
    recarregar(ok ? `${ok} foto${ok === 1 ? ' enviada' : 's enviadas'}.` : '', falhas.length ? 'Não foi possível enviar: ' + falhas.join('; ') : '');
  },

  async salvarFoto(dono, arq, legenda = '') {
    const { caminho, url } = await this.enviar(arq);
    const { error } = await NAC.db.from('acervo_fotos').insert({ pasta_id: dono.pastaFig, caminho, url, legenda: legenda.trim() || null });
    if (error) { NAC.db.storage.from('figurinos').remove([caminho]); throw error; }
  },

  /* Janela com a câmera ao vivo: capturar → conferir → enviar; pode tirar várias seguidas */
  abrirCamera(dono, recarregar, captura) {
    const dlg = document.createElement('dialog');
    dlg.className = 'popup popup-camera';
    dlg.setAttribute('aria-label', 'Tirar foto');
    dlg.innerHTML = `
      <button type="button" class="popup-fechar" aria-label="Fechar">×</button>
      <div class="camera-corpo">
        <h2>Tirar foto</h2>
        <div class="camera-quadro">
          <video playsinline muted autoplay></video>
          <img alt="Foto tirada" hidden>
        </div>
        <div class="adm-campo largo camera-legenda" hidden><label for="cam-legenda">Legenda (opcional)</label>
          <input id="cam-legenda" type="text" maxlength="120" placeholder="Ex.: Vestido da quadrilha, tamanho M"></div>
        <p class="camera-status" role="status">Abrindo a câmera…</p>
        <div class="camera-acoes">
          <button type="button" class="botao" data-c="capturar" disabled>📷 Capturar</button>
          <button type="button" class="botao secundario" data-c="trocar" hidden>🔄 Trocar câmera</button>
          <button type="button" class="botao" data-c="enviar" hidden>Enviar foto</button>
          <button type="button" class="botao secundario" data-c="refazer" hidden>Tirar de novo</button>
          <button type="button" class="botao secundario" data-c="fechar">Concluir</button>
        </div>
      </div>`;
    document.body.appendChild(dlg);
    const video = dlg.querySelector('video'), img = dlg.querySelector('img'), status = dlg.querySelector('.camera-status');
    const btn = n => dlg.querySelector(`[data-c="${n}"]`);
    let stream = null, frente = false, blob = null, enviadas = 0, enviando = false;

    const parar = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
    const modo = (conferir) => {
      video.hidden = conferir; img.hidden = !conferir;
      dlg.querySelector('.camera-legenda').hidden = !conferir;
      btn('capturar').hidden = conferir; btn('enviar').hidden = !conferir; btn('refazer').hidden = !conferir;
      btn('trocar').hidden = conferir || !dlg.dataset.variasCameras;
    };
    const ligarCamera = async () => {
      parar(); btn('capturar').disabled = true; status.textContent = 'Abrindo a câmera…';
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: frente ? 'user' : 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        video.srcObject = stream; await video.play().catch(() => {});
        video.classList.toggle('espelhado', frente);
        const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
        if (cams.length > 1) dlg.dataset.variasCameras = '1';
        modo(false); btn('capturar').disabled = false;
        status.textContent = enviadas ? `${enviadas} foto${enviadas === 1 ? ' enviada' : 's enviadas'}. Pode tirar outra.` : 'Enquadre o figurino e toque em "Capturar".';
      } catch (err) {
        parar();
        const negado = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
        status.textContent = negado ? 'O acesso à câmera foi bloqueado. Libere a câmera nas permissões do navegador (ícone ao lado do endereço) e tente de novo.'
          : 'Não foi possível abrir a câmera (' + ((err && err.message) || err) + ').';
        if (captura && !negado && /Android|iPhone|iPad/i.test(navigator.userAgent)) { fechar(false); captura.click(); }
      }
    };
    const fechar = (atualizar = true) => {
      parar(); if (dlg.open) dlg.close(); dlg.remove();
      if (atualizar && enviadas) recarregar(`${enviadas} foto${enviadas === 1 ? ' enviada' : 's enviadas'}.`);
    };

    btn('capturar').addEventListener('click', () => {
      if (!video.videoWidth) return;
      const c = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight });
      const ctx = c.getContext('2d');
      if (frente) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }   // a câmera frontal aparece espelhada; a foto sai igual ao que se viu
      ctx.drawImage(video, 0, 0);
      c.toBlob(b => {
        blob = b; if (img.src) URL.revokeObjectURL(img.src);
        img.src = URL.createObjectURL(b); modo(true);
        status.textContent = 'Ficou boa? Toque em "Enviar foto" ou tire de novo.';
      }, 'image/jpeg', 0.92);
    });
    btn('refazer').addEventListener('click', () => { blob = null; modo(false); status.textContent = 'Enquadre o figurino e toque em "Capturar".'; });
    btn('trocar').addEventListener('click', () => { frente = !frente; ligarCamera(); });
    btn('enviar').addEventListener('click', async () => {
      if (!blob || enviando) return;
      enviando = true; btn('enviar').disabled = btn('refazer').disabled = true; status.textContent = 'Enviando…';
      try {
        const leg = dlg.querySelector('#cam-legenda');
        await this.salvarFoto(dono, blob, leg.value);
        enviadas++; blob = null; leg.value = ''; modo(false);
        status.textContent = `${enviadas} foto${enviadas === 1 ? ' enviada' : 's enviadas'}. Pode tirar outra ou tocar em "Concluir".`;
      } catch (err) { status.textContent = 'Não foi possível enviar: ' + (err.message || err); }
      enviando = false; btn('enviar').disabled = btn('refazer').disabled = false;
    });
    btn('fechar').addEventListener('click', () => fechar());
    dlg.querySelector('.popup-fechar').addEventListener('click', () => fechar());
    dlg.addEventListener('cancel', (ev) => { ev.preventDefault(); fechar(); });
    dlg.showModal();
    ligarCamera();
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
    if (arquivos) arquivos.addEventListener('change', () => this.enviarLista(dono, el, [...arquivos.files], recarregar));
    // Tirar foto: câmera ao vivo (getUserMedia); sem ela, a câmera nativa do celular (input capture)
    const captura = el.querySelector('#fig-captura');
    if (captura) captura.addEventListener('change', () => this.enviarLista(dono, el, [...captura.files], recarregar));
    const camera = el.querySelector('#fig-camera');
    if (camera) camera.addEventListener('click', () => {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext) this.abrirCamera(dono, recarregar, captura);
      else captura.click();
    });
    // Legenda: salva ao sair do campo ou apertar Enter
    el.querySelectorAll('[data-fig-legenda]').forEach(inp => {
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } });
      inp.addEventListener('change', async () => {
        const f = fig.fotos.find(x => x.id === inp.dataset.figLegenda); if (!f) return;
        const legenda = inp.value.trim() || null;
        inp.classList.remove('salvo', 'falhou'); inp.classList.add('salvando');
        const { error } = await NAC.db.from('acervo_fotos').update({ legenda }).eq('id', f.id);
        inp.classList.remove('salvando');
        if (error) { inp.classList.add('falhou'); inp.title = 'Não foi possível salvar: ' + error.message; return; }
        f.legenda = legenda; inp.title = ''; inp.classList.add('salvo');
        setTimeout(() => inp.classList.remove('salvo'), 2000);
      });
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
