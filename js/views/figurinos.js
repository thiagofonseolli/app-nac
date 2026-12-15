/* Acervo de figurinos (#/figurinos e #/figurinos/<pastaId>).
   1) pede o código de acesso (definido pelo administrador no painel, aba Figurinos);
   2) mostra as pastas (quadrados com nome);
   3) cada pasta abre a galeria de fotos dos figurinos.
   Os dados vêm só da função acervo_figurinos (supabase/20-acervo-figurinos.sql).
   O código fica guardado só nesta aba do navegador (sessionStorage). */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.iconeFigurino = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 4.2a1.8 1.8 0 1 1 1.7 2.4V8"/><path d="M12 8L3.5 12.6c-.6.3-.4 1.1.3 1.1h16.4c.7 0 .9-.8.3-1.1z"/><path d="M8.6 13.7L6.4 21h11.2l-2.2-7.3"/><path d="M9.5 17h5"/></svg>';

NAC.views.figurinos = {
  chave: 'nac-figurinos-codigo',

  async render(el, opts = {}) {
    this.el = el;
    this.pastaId = opts.pastaId || null;
    const salvo = sessionStorage.getItem(this.chave);
    if (this.dados && this.codigo && this.codigo === salvo) { this.mostrar(); return; }
    if (salvo) await this.entrar(salvo, true);
    else this.renderLogin();
  },

  renderLogin(erro, codigo = '') {
    const e = NAC.esc;
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Acervo de figurinos</p>
        <h1>Figurinos do NAC</h1>
        <p>Digite o código de acesso, entregue pela coordenação do NAC, para ver o acervo.</p>
      </section>
      <form class="adm-login" id="login" novalidate>
        <label for="codigo">Código de acesso</label>
        <input id="codigo" class="campo-codigo" type="text" autocomplete="off" autocapitalize="characters"
          spellcheck="false" maxlength="40" value="${e(codigo)}" required>
        <p class="dica">Pode digitar em maiúsculas ou minúsculas.</p>
        <p class="adm-erro" role="alert">${erro ? e(erro) : ''}</p>
        <button class="botao figurino" type="submit">Entrar</button>
      </form>
      <p><a href="#/">← Voltar à página inicial</a></p>`;
    const form = this.el.querySelector('#login'), campo = form.querySelector('#codigo');
    campo.focus();
    form.addEventListener('submit', (ev) => { ev.preventDefault(); this.entrar(campo.value, false); });
  },

  async entrar(bruto, automatico) {
    const codigo = String(bruto || '').trim().toUpperCase();
    if (!codigo) { this.renderLogin(automatico ? '' : 'Digite o código de acesso.'); return; }
    const b = this.el.querySelector('#login button');
    if (b) { b.disabled = true; b.textContent = 'Entrando…'; }
    else this.el.innerHTML = '<section class="saudacao"><p class="data">Carregando o acervo…</p></section>';
    const db = NAC.dbPublico || NAC.db;
    if (!db) { this.renderLogin('Não foi possível conectar. Verifique a internet e tente de novo.', codigo); return; }
    const { data, error } = await db.rpc('acervo_figurinos', { p_codigo: codigo });
    if (error) {
      const msg = /tentativas|configurado/i.test(error.message) ? error.message : 'Não foi possível entrar agora. Tente de novo.';
      this.renderLogin(msg, automatico ? '' : codigo); return;
    }
    if (!data) { sessionStorage.removeItem(this.chave); this.renderLogin(automatico ? '' : 'Código incorreto. Confira com a coordenação.', codigo); return; }
    sessionStorage.setItem(this.chave, codigo);
    this.codigo = codigo;
    this.dados = data;
    this.mostrar();
  },

  sair() {
    sessionStorage.removeItem(this.chave);
    this.codigo = null; this.dados = null;
    if (location.hash !== '#/figurinos') location.hash = '#/figurinos'; else this.renderLogin();
  },

  mostrar() {
    const pasta = this.pastaId && (this.dados.pastas || []).find(p => p.id === this.pastaId);
    if (pasta) this.renderPasta(pasta); else this.renderPastas();
  },

  /* Página 2: quadrados (pastas) */
  renderPastas() {
    const e = NAC.esc, pastas = this.dados.pastas || [];
    this.el.innerHTML = `
      <section class="saudacao adm-cabecalho">
        <div>
          <p class="data">Acervo de figurinos</p>
          <h1>Figurinos do NAC</h1>
          <p>Escolha uma pasta para ver as fotos.</p>
        </div>
        <button class="botao secundario" type="button" id="sair">Sair</button>
      </section>
      ${pastas.length ? `<div class="grade-pastas">${pastas.map(p => `
        <a class="pasta-figurino" href="#/figurinos/${e(p.id)}">
          <span class="pasta-capa">${p.fotos.length ? `<img src="${e(p.fotos[0].url)}" alt="" loading="lazy">` : NAC.iconeFigurino}</span>
          <span class="pasta-nome">${e(p.nome)}</span>
          <span class="pasta-qtd">${p.fotos.length} foto${p.fotos.length === 1 ? '' : 's'}</span>
        </a>`).join('')}</div>`
        : '<section class="vazio"><p>O acervo ainda não tem pastas. Em breve, as fotos dos figurinos.</p></section>'}
      <p><a href="#/">← Voltar à página inicial</a></p>`;
    this.el.querySelector('#sair').addEventListener('click', () => this.sair());
  },

  /* Página 3: fotos da pasta */
  renderPasta(pasta) {
    const e = NAC.esc, fotos = pasta.fotos || [];
    this.el.innerHTML = `
      <section class="saudacao adm-cabecalho">
        <div>
          <p class="data"><a href="#/figurinos">Acervo de figurinos</a></p>
          <h1>${e(pasta.nome)}</h1>
          <p>${fotos.length} foto${fotos.length === 1 ? '' : 's'}</p>
        </div>
        <a class="botao secundario" href="#/figurinos">← Pastas</a>
      </section>
      ${fotos.length ? `<div class="galeria">${fotos.map((f, i) => `
        <button type="button" class="galeria-foto" data-foto="${i}" aria-label="Ampliar foto ${i + 1}${f.legenda ? ': ' + e(f.legenda) : ''}">
          <img src="${e(f.url)}" alt="${e(f.legenda || '')}" loading="lazy">
          ${f.legenda ? `<span class="galeria-legenda">${e(f.legenda)}</span>` : ''}
        </button>`).join('')}</div>`
        : '<section class="vazio"><p>Ainda não há fotos nesta pasta.</p></section>'}`;
    this.el.querySelectorAll('[data-foto]').forEach(b => b.addEventListener('click', () => this.ampliar(fotos, Number(b.dataset.foto))));
  },

  /* Foto ampliada, com anterior/próxima (botões, setas do teclado ou deslizar no celular) */
  ampliar(fotos, i) {
    let d = document.getElementById('popup-foto');
    if (!d) {
      d = Object.assign(document.createElement('dialog'), { id: 'popup-foto', className: 'popup popup-foto' });
      document.body.appendChild(d);
      d.addEventListener('click', (ev) => {
        if (ev.target === d || ev.target.closest('[data-fechar]')) d.close();
        const n = ev.target.closest('[data-ir]'); if (n) d._ir(Number(n.dataset.ir));
      });
      d.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowLeft') d._ir(-1);
        if (ev.key === 'ArrowRight') d._ir(1);
      });
      let x0 = null;
      d.addEventListener('touchstart', (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
      d.addEventListener('touchend', (ev) => {
        if (x0 === null) return;
        const dx = ev.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 50) d._ir(dx < 0 ? 1 : -1);
      });
    }
    const e = NAC.esc;
    const mostrar = () => {
      const f = fotos[i];
      d.innerHTML = `
        <button type="button" class="popup-fechar" data-fechar aria-label="Fechar">×</button>
        <figure>
          <img src="${e(f.url)}" alt="${e(f.legenda || '')}">
          <figcaption>${f.legenda ? e(f.legenda) + ' · ' : ''}${i + 1} de ${fotos.length}</figcaption>
        </figure>
        ${fotos.length > 1 ? `
          <button type="button" class="foto-nav anterior" data-ir="-1" aria-label="Foto anterior">‹</button>
          <button type="button" class="foto-nav proxima" data-ir="1" aria-label="Próxima foto">›</button>` : ''}`;
    };
    d._ir = (passo) => { if (fotos.length < 2) return; i = (i + passo + fotos.length) % fotos.length; mostrar(); };
    mostrar();
    if (!d.open) d.showModal();
  }
};
