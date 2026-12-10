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
        return [idade !== null ? `${idade} anos` : '', a.responsavel ? `Resp.: ${a.responsavel}` : '', a.telefone, nomes.join(', ') || 'Sem turma'];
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
    if (data.session && await this.ehAdmin()) { await this.carregar(); this.abrir(); }
    else this.renderLogin();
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
      if (!(await this.ehAdmin())) {
        await NAC.db.auth.signOut();
        this.renderLogin('Senha correta, mas o banco ainda não reconhece este usuário como administrador. Rode o script supabase/01-painel-admin.sql.');
        return;
      }
      await this.carregar();
      this.abrir();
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
    const erro = i.error || t.error || a.error || q.error || ag.error;
    this.erroCarga = erro ? 'Não foi possível carregar os dados: ' + erro.message : '';
    const norm = (lista) => (lista || []).map(x => ({ ...x, area: NAC.normArea(x.area) }));
    this.dados = { instrutores: norm(i.data), turmas: norm(t.data), alunos: a.data || [], agenda: ag.data || [], equipe: q.data || [] };
  },

  /* ---------- Painel ---------- */
  renderPainel(aviso, erro) {
    const e = NAC.esc;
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
        <button type="button" role="tab" data-aba="aparencia" aria-selected="${this.aba === 'aparencia'}">Aparência do app</button>
      </nav>

      ${this.erroCarga || erro ? `<p class="adm-erro" role="alert">${e(erro || this.erroCarga)}</p>` : ''}
      ${aviso ? `<p class="adm-aviso" role="status">${e(aviso)}</p>` : ''}

      ${this.aba === 'aparencia' ? this.htmlAparencia() : form ? this.htmlForm(cad) : `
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
  },

  /* ---------- Aparência do app ---------- */
  htmlAparencia() {
    const e = NAC.esc, ap = NAC.aparencia;
    NAC.textos = this.textos || {};
    this.valoresAparencia = this.valoresAparencia || ap.ler();
    const v = this.valoresAparencia;
    return `
      <section class="adm-form aparencia">
        <h2>Aparência do app</h2>
        <p class="dica">Escolha o tamanho dos elementos da página inicial. A prévia ao lado mostra como fica; nada muda para os visitantes até você salvar.</p>
        <div class="aparencia-grade">
          <div class="aparencia-controles">
            ${ap.grupos.map(g => `
              <div class="aparencia-item">
                <label for="ap-${g.id}">${e(g.nome)} <output id="out-${g.id}">${v[g.id]}%</output></label>
                <input type="range" id="ap-${g.id}" data-grupo="${g.id}" min="${ap.min}" max="${ap.max}" step="${ap.passo}" value="${v[g.id]}">
              </div>`).join('')}
            <div class="adm-form-acoes">
              <button class="botao" type="button" id="ap-salvar">Salvar aparência</button>
              <button class="botao secundario" type="button" id="ap-padrao">Restaurar padrão</button>
            </div>
          </div>
          <div class="aparencia-previa">
            <span class="dica">Prévia da página inicial</span>
            <iframe id="ap-previa" title="Prévia da página inicial" src="?previa=1#/"></iframe>
          </div>
        </div>
      </section>`;
  },

  ligarAparencia() {
    const el = this.el, ap = NAC.aparencia;
    const previa = el.querySelector('#ap-previa');
    const aplicarPrevia = () => { try { ap.aplicar(this.valoresAparencia, previa.contentDocument); } catch (err) {} };
    previa.addEventListener('load', aplicarPrevia);
    el.querySelectorAll('[data-grupo]').forEach(r => r.addEventListener('input', () => {
      this.valoresAparencia[r.dataset.grupo] = Number(r.value);
      el.querySelector(`#out-${r.dataset.grupo}`).textContent = r.value + '%';
      aplicarPrevia();
    }));
    el.querySelector('#ap-padrao').addEventListener('click', () => {
      ap.grupos.forEach(g => {
        this.valoresAparencia[g.id] = ap.padrao;
        el.querySelector(`#ap-${g.id}`).value = ap.padrao;
        el.querySelector(`#out-${g.id}`).textContent = ap.padrao + '%';
      });
      aplicarPrevia();
    });
    el.querySelector('#ap-salvar').addEventListener('click', async (ev) => {
      const b = ev.currentTarget; b.disabled = true; b.textContent = 'Salvando…';
      const valor = JSON.stringify(this.valoresAparencia);
      const { error } = await NAC.db.from('textos').upsert({ chave: 'aparencia', valor, atualizado_em: new Date().toISOString() });
      if (error) { this.renderPainel('', 'Não foi possível salvar a aparência: ' + error.message); return; }
      this.textos = { ...(this.textos || {}), aparencia: valor };
      this.renderPainel('Aparência salva. Já vale para todos na página inicial.');
    });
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
          ${item.codigo ? `<span class="codigo-linha">Código da família: <button type="button" class="codigo" data-copiar="${e(item.codigo)}" title="Copiar código">${e(item.codigo)}</button></span>` : ''}
          <span>${linhas.map(e).join(' · ')}</span>
        </div>
        <div class="adm-item-acoes">
          <button type="button" class="link" data-editar="${e(item.id)}">Editar</button>
          <button type="button" class="link perigo" data-excluir="${e(item.id)}">Excluir</button>
        </div>
      </li>`;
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
      this.aba = b.dataset.aba; this.editando = null; this.valoresAparencia = null; this.renderPainel();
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
