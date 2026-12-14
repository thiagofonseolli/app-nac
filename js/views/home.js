/* Página inicial pública: turmas cadastradas com área, dias, horário e local.
   Nenhum dado de aluno ou contato aparece aqui (isso fica só em #/admin). */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.home = {
  filtro: '',

  async render(el) {
    el.innerHTML = '<section class="saudacao"><p class="data">Carregando turmas…</p></section>';
    await Promise.all([NAC.carregarTurmas(), NAC.carregarEquipe(), NAC.carregarTextos(), NAC.carregarAgenda()]);
    this.montar(el);
  },

  /* Monta a página com a configuração da Aparência do app (ordem, tamanhos e textos).
     O painel chama de novo a cada ajuste, para atualizar a prévia sem recarregar. */
  montar(el) {
    const e = NAC.esc, ap = NAC.aparencia, cfg = ap.atual();
    const t = (id) => e(ap.texto(cfg, id));
    document.body.classList.add('pagina-inicial');
    document.body.classList.toggle('previa', ap.ehPrevia);

    const blocos = {
      apresentacao: `
        <section class="saudacao bloco-apresentacao">
          <p class="data" data-el="data">${e(NAC.hoje())}</p>
          <p class="sobre-nac" data-el="sobre">${t('sobre')}</p>
        </section>`,
      atalhos: `
        <nav class="bloco-atalhos" aria-label="Atalhos">
          <a class="atalho atalho-figurinos" href="#/figurinos" data-el="atalho_figurinos">
            <span class="atalho-icone">${NAC.iconeFigurino}</span>
            <span class="atalho-texto">${t('atalho_figurinos')}</span>
            <span class="atalho-seta" aria-hidden="true">›</span>
          </a>
          <a class="atalho atalho-auditorio" href="#/auditorio" data-el="atalho_auditorio">
            <span class="atalho-icone">${NAC.iconeAuditorio}</span>
            <span class="atalho-texto">${t('atalho_auditorio')}</span>
            <span class="atalho-seta" aria-hidden="true">›</span>
          </a>
        </nav>`,
      turmas: `
        <div class="bloco-turmas">
          <section class="saudacao">
            <h1 data-el="turmas_titulo">${t('turmas_titulo')}</h1>
            <p data-el="turmas_sub">${t('turmas_sub')}</p>
          </section>
          ${NAC.turmas.length ? `
            <nav class="adm-abas" id="filtros" data-el="filtros" aria-label="Filtrar por área">
              <button type="button" data-area="" aria-pressed="${!this.filtro}">Todas</button>
              ${Object.entries(NAC.areas).map(([id, a]) => `
                <button type="button" data-area="${e(id)}" aria-pressed="${this.filtro === id}">${e(a.nome)}</button>`).join('')}
            </nav>
            <div class="grade-turmas" id="grade" data-el="grade"></div>`
          : `<section class="vazio">
              <p>${NAC.turmasErro ? 'Não foi possível carregar as turmas agora. Tente recarregar a página.' : 'Nenhuma turma cadastrada ainda.'}</p>
            </section>`}
        </div>`,
      agenda: `
        <aside class="bloco-agenda" aria-labelledby="titulo-agenda">
          <section class="saudacao agenda-titulo">
            <h2 id="titulo-agenda" data-el="agenda_titulo">${t('agenda_titulo')}</h2>
            <p data-el="agenda_sub">${t('agenda_sub')}</p>
          </section>
          <section class="calendario" id="calendario" data-el="calendario" aria-label="Calendário da Agenda NAC"></section>
        </aside>`,
      equipe: `
        <div class="bloco-equipe">
          <section class="saudacao">
            <h2 data-el="equipe_titulo">${t('equipe_titulo')}</h2>
            <p class="texto-livre" data-el="equipe_intro">${t('equipe_intro')}</p>
          </section>
          ${NAC.equipe.length ? `<div class="grade-equipe" data-el="equipe_cartoes">${NAC.equipe.map(m => this.htmlMembro(m)).join('')}</div>`
            : '<section class="vazio" data-el="equipe_cartoes"><p>Em breve, a apresentação da nossa equipe.</p></section>'}
        </div>`
    };

    /* Agenda lateral: vem primeiro e flutua no canto superior direito. No celular
       (css), volta para o fluxo logo depois das turmas, pela propriedade order. */
    const lateral = cfg.agendaLateral;
    const ordem = lateral ? ['agenda', ...cfg.ordem.filter(b => b !== 'agenda')] : cfg.ordem;
    const posTurmas = cfg.ordem.filter(b => b !== 'agenda' || !lateral).indexOf('turmas');
    el.innerHTML = `<div class="inicio${lateral ? ' agenda-lateral' : ''}">${ordem.map(b => {
      const pos = b === 'agenda' && lateral ? posTurmas * 2 + 1 : cfg.ordem.filter(x => x !== 'agenda' || !lateral).indexOf(b) * 2;
      return blocos[b].replace(/^(\s*<\w+ class="[^"]*")/, `$1 style="order:${pos}" data-bloco="${b}"`);
    }).join('')}</div>`;

    el.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => {
      this.filtro = b.dataset.area;
      el.querySelectorAll('[data-area]').forEach(x => x.setAttribute('aria-pressed', x === b));
      this.renderGrade(el.querySelector('#grade'));
    }));
    this.renderGrade(el.querySelector('#grade'));
    this.renderCalendario(el.querySelector('#calendario'));
    el.querySelectorAll('[data-membro]').forEach(b => b.addEventListener('click', () => this.abrirMembro(b.dataset.membro)));
    ap.aplicar(cfg);
  },

  iniciais(nome) {
    return (nome.match(/\p{L}+/gu) || ['?']).map(p => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
  },

  avatar(m, classe) {
    const e = NAC.esc;
    return `<span class="${classe}" aria-hidden="true">${m.foto_url ? `<img src="${e(m.foto_url)}" alt="" loading="lazy">` : e(this.iniciais(m.nome))}</span>`;
  },

  /* Cartão: só foto, nome e função. O resto abre no popup (abrirMembro). */
  htmlMembro(m) {
    const e = NAC.esc;
    return `
      <button type="button" class="membro ${NAC.areas[m.area] ? `area-${e(m.area)}` : ''}" data-membro="${e(m.id)}" aria-haspopup="dialog">
        ${this.avatar(m, 'avatar')}
        <span class="membro-info">
          <strong>${e(m.nome)}</strong>
          ${m.funcao ? `<span class="funcao">${e(m.funcao)}</span>` : ''}
        </span>
      </button>`;
  },

  abrirMembro(id) {
    const m = NAC.equipe.find(x => x.id === id);
    if (!m) return;
    const e = NAC.esc;
    const area = NAC.areas[m.area];
    this.popup(area ? `area-${m.area}` : '', `
        ${this.avatar(m, 'avatar grande')}
        <h2>${e(m.nome)}</h2>
        ${m.funcao ? `<p class="funcao">${e(m.funcao)}</p>` : ''}
        ${area ? `<span class="chip">${e(area.nome)}</span>` : ''}
        ${m.descricao ? `<p class="popup-texto">${e(m.descricao)}</p>` : ''}`);
  },

  renderGrade(grade) {
    if (!grade) return;
    const e = NAC.esc;
    const lista = NAC.turmas.filter(t => !this.filtro || t.area === this.filtro);
    grade.innerHTML = lista.length ? lista.map(t => `
      <button type="button" class="cartao turma-botao area-${e(t.area)}" data-turma="${e(t.id)}" aria-haspopup="dialog">
        <span class="faixa" aria-hidden="true"></span>
        <span class="corpo"><span class="nome">${e(t.nome)}</span></span>
      </button>`).join('')
      : '<p class="dica">Nenhuma turma nesta área.</p>';
    grade.querySelectorAll('[data-turma]').forEach(b => b.addEventListener('click', () => this.abrirTurma(b.dataset.turma)));
  },

  /* ---------- Agenda NAC (calendário mensal) ---------- */
  mesAtual: null,   // Date no dia 1 do mês mostrado

  renderCalendario(cal) {
    if (!cal) return;
    const e = NAC.esc;
    const hoje = new Date();
    if (!this.mesAtual) this.mesAtual = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const ano = this.mesAtual.getFullYear(), mes = this.mesAtual.getMonth();
    const iso = (d) => `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const hojeISO = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
    const porDia = {};
    NAC.agenda.forEach(c => { (porDia[c.data] = porDia[c.data] || []).push(c); });
    const nomeMes = this.mesAtual.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const inicio = new Date(ano, mes, 1).getDay();
    const dias = new Date(ano, mes + 1, 0).getDate();
    const celulas = [];
    for (let i = 0; i < inicio; i++) celulas.push('<span class="cal-dia cal-vazio" aria-hidden="true"></span>');
    for (let d = 1; d <= dias; d++) {
      const data = iso(d), eventos = porDia[data] || [];
      const classes = ['cal-dia', data === hojeISO ? 'hoje' : '', eventos.length ? 'com-evento' : ''].filter(Boolean).join(' ');
      celulas.push(eventos.length
        ? `<button type="button" class="${classes}" data-dia="${data}" aria-label="${d} de ${e(nomeMes)}: ${eventos.map(x => e(x.titulo)).join(', ')}">${d}</button>`
        : `<span class="${classes}">${d}</span>`);
    }
    const doMes = NAC.agenda.filter(c => c.data.startsWith(iso(1).slice(0, 7)));
    cal.innerHTML = `
      <div class="cal-topo">
        <button type="button" class="cal-nav" data-mes="-1" aria-label="Mês anterior">‹</button>
        <strong class="cal-mes">${e(nomeMes)}</strong>
        <button type="button" class="cal-nav" data-mes="1" aria-label="Próximo mês">›</button>
      </div>
      <div class="cal-semana" aria-hidden="true">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(s => `<span>${s}</span>`).join('')}</div>
      <div class="cal-grade">${celulas.join('')}</div>
      <p class="cal-rodape">${doMes.length ? `${doMes.length} compromisso${doMes.length === 1 ? '' : 's'} neste mês` : 'Nenhum compromisso neste mês'}</p>`;
    cal.querySelectorAll('[data-mes]').forEach(b => b.addEventListener('click', () => {
      this.mesAtual = new Date(ano, mes + Number(b.dataset.mes), 1);
      this.renderCalendario(cal);
    }));
    cal.querySelectorAll('[data-dia]').forEach(b => b.addEventListener('click', () => this.abrirDia(b.dataset.dia, porDia[b.dataset.dia])));
  },

  abrirDia(data, eventos) {
    const e = NAC.esc;
    const [a, m, d] = data.split('-').map(Number);
    const titulo = new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    this.popup('agenda', `
      <p class="data cal-pop-data">${e(titulo)}</p>
      ${eventos.map(c => `
        <article class="compromisso">
          <h2>${e(c.titulo)}</h2>
          ${c.horario || c.local ? `<dl class="info-turma">
            ${c.horario ? `<div class="info-item"><dt>Horário</dt><dd>${e(c.horario)}</dd></div>` : ''}
            ${c.local ? `<div class="info-item"><dt>Local</dt><dd>${e(c.local)}</dd></div>` : ''}
          </dl>` : ''}
          ${c.descricao ? `<p class="popup-texto">${e(c.descricao)}</p>` : ''}
        </article>`).join('')}`);
  },

  /* Popup único da página inicial (turmas e equipe) */
  popup(classe, html) {
    let d = document.getElementById('popup-membro');
    if (!d) {
      d = Object.assign(document.createElement('dialog'), { id: 'popup-membro', className: 'popup' });
      document.body.appendChild(d);
      d.addEventListener('click', (ev) => { if (ev.target === d || ev.target.closest('[data-fechar]')) d.close(); });
    }
    d.className = `popup ${classe}`;
    d.innerHTML = `<button type="button" class="popup-fechar" data-fechar aria-label="Fechar">×</button><div class="popup-corpo">${html}</div>`;
    d.showModal();
  },

  abrirTurma(id) {
    const t = NAC.turmas.find(x => x.id === id);
    if (!t) return;
    const e = NAC.esc;
    const area = NAC.areas[t.area];
    const item = (rotulo, valor) => `<div class="info-item"><dt>${e(rotulo)}</dt><dd>${e(valor)}</dd></div>`;
    this.popup(area ? `area-${t.area}` : '', `
      ${area ? `<span class="chip">${e(area.nome)}</span>` : ''}
      <h2>${e(t.nome)}</h2>
      <dl class="info-turma">
        ${item('Horário', [t.dias, t.hora].filter(Boolean).join(' · ') || 'A definir')}
        ${item('Local', t.local || 'A definir')}
        ${item('Instrutor', t.instrutor || 'A definir')}
      </dl>
      <button type="button" class="botao botao-vaga" id="abrir-vaga">Solicitar vaga</button>
      <form class="form-vaga" id="form-vaga" novalidate hidden>
        <h3>Solicitar vaga</h3>
        <div class="adm-campo"><label for="vaga-nome">Nome do estudante</label>
          <input id="vaga-nome" type="text" maxlength="120" autocomplete="name" required></div>
        <div class="adm-campo"><label for="vaga-tel">Telefone para contato (com DDD)</label>
          <input id="vaga-tel" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(XX) XXXXX-XXXX" maxlength="15" required></div>
        <p class="adm-erro" id="vaga-erro" role="alert"></p>
        <div class="form-vaga-acoes">
          <button class="botao" type="submit">Enviar pedido</button>
          <button class="botao secundario" type="button" id="cancelar-vaga">Cancelar</button>
        </div>
      </form>
      <p class="vaga-ok" id="vaga-ok" role="status" hidden></p>`);
    this.ligarVaga(t);
  },

  /* Máscara (XX) XXXXX-XXXX enquanto digita */
  mascaraTelefone(v) {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (!d) return '';
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  },

  /* Pedido de vaga: grava pela função solicitar_vaga (supabase/23-solicitacao-vaga.sql)
     e aparece na aba "Solicitações de vaga" do painel. */
  ligarVaga(t) {
    const d = document.getElementById('popup-membro');
    const abrir = d.querySelector('#abrir-vaga'), form = d.querySelector('#form-vaga');
    const nome = d.querySelector('#vaga-nome'), tel = d.querySelector('#vaga-tel');
    const erro = d.querySelector('#vaga-erro'), ok = d.querySelector('#vaga-ok');
    abrir.addEventListener('click', () => { abrir.hidden = true; form.hidden = false; nome.focus(); });
    d.querySelector('#cancelar-vaga').addEventListener('click', () => { form.hidden = true; abrir.hidden = false; erro.textContent = ''; });
    tel.addEventListener('input', () => { tel.value = this.mascaraTelefone(tel.value); erro.textContent = ''; });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      erro.textContent = '';
      const n = nome.value.trim().replace(/\s+/g, ' ');
      const dig = tel.value.replace(/\D/g, '');
      if (n.length < 2) { erro.textContent = 'Informe o nome do estudante.'; nome.focus(); return; }
      if (!/^[1-9]\d9\d{8}$/.test(dig)) { erro.textContent = 'Informe o telefone com DDD no formato (XX) XXXXX-XXXX.'; tel.focus(); return; }
      if (!NAC.dbPublico) { erro.textContent = 'Sem conexão agora. Tente de novo mais tarde.'; return; }
      const b = form.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Enviando…';
      const { error } = await NAC.dbPublico.rpc('solicitar_vaga', { p_turma: t.id, p_estudante: n, p_telefone: tel.value });
      b.disabled = false; b.textContent = 'Enviar pedido';
      if (error) { erro.textContent = error.message || 'Não foi possível enviar o pedido. Tente de novo.'; return; }
      form.hidden = true;
      ok.hidden = false;
      ok.textContent = `Pedido enviado! A coordenação vai entrar em contato pelo telefone ${tel.value} sobre a vaga de ${n} em ${t.nome}.`;
    });
  }
};
