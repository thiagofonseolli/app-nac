/* Área da família (#/familia): a família digita o código do aluno e vê só a
   presença e as avaliações dele. Os dados vêm da função dados_da_familia
   (supabase/15-area-familia.sql), que só responde ao código certo.
   O código fica guardado só nesta aba do navegador (sessionStorage). */
window.NAC = window.NAC || {};
NAC.views = NAC.views || {};

NAC.views.familia = {
  chave: 'nac-familia-codigo',

  textos: {
    presenca: { presenca: ['Presente', 'ok'], falta: ['Falta', 'ruim'] },
    socioemocional: { iniciando: ['Iniciando', 'inicio'], em_consolidacao: ['Em consolidação', 'meio'], consolidado: ['Consolidado', 'ok'] },
    atividade: { em_desenvolvimento: ['Em desenvolvimento', 'meio'], consolidado: ['Consolidado', 'ok'] }
  },

  async render(el) {
    this.el = el;
    const salvo = sessionStorage.getItem(this.chave);
    if (salvo) await this.entrar(salvo, true);
    else this.renderLogin();
  },

  renderLogin(erro, codigo = '') {
    const e = NAC.esc;
    this.el.innerHTML = `
      <section class="saudacao">
        <p class="data">Área da família</p>
        <h1>Acompanhe seu filho</h1>
        <p>Digite o código do estudante, entregue pela coordenação do NAC, para ver a presença e as avaliações das aulas.</p>
      </section>
      <form class="adm-login" id="login" novalidate>
        <label for="codigo">Código do estudante</label>
        <input id="codigo" class="campo-codigo" type="text" inputmode="text" autocomplete="off" autocapitalize="characters"
          spellcheck="false" maxlength="9" placeholder="ABCD1234" value="${e(codigo)}" required>
        <p class="dica">4 letras e 4 números. Pode digitar em maiúsculas ou minúsculas.</p>
        <p class="adm-erro" role="alert">${erro ? e(erro) : ''}</p>
        <button class="botao familia" type="submit">Entrar</button>
      </form>`;
    const form = this.el.querySelector('#login'), campo = form.querySelector('#codigo');
    campo.focus();
    campo.addEventListener('input', () => { campo.value = campo.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    form.addEventListener('submit', (ev) => { ev.preventDefault(); this.entrar(campo.value, false); });
  },

  async entrar(bruto, automatico) {
    const codigo = String(bruto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z]{4}[0-9]{4}$/.test(codigo)) {
      sessionStorage.removeItem(this.chave);
      this.renderLogin(automatico ? '' : 'O código tem 4 letras seguidas de 4 números (ex.: ABCD1234).', codigo);
      return;
    }
    const b = this.el.querySelector('#login button');
    if (b) { b.disabled = true; b.textContent = 'Entrando…'; }
    if (!b) this.el.innerHTML = '<section class="saudacao"><p class="data">Carregando…</p></section>';
    const db = NAC.dbPublico || NAC.db;
    if (!db) { this.renderLogin('Não foi possível conectar. Verifique a internet e tente de novo.', codigo); return; }
    const { data, error } = await db.rpc('dados_da_familia', { p_codigo: codigo });
    if (error) { this.renderLogin(/tentativas/i.test(error.message) ? error.message : 'Não foi possível entrar agora. Tente de novo.', codigo); return; }
    if (!data) { sessionStorage.removeItem(this.chave); this.renderLogin(automatico ? '' : 'Código não encontrado. Confira as letras e os números.', codigo); return; }
    sessionStorage.setItem(this.chave, codigo);
    this.dados = data;
    this.renderPainel();
  },

  chip(tipo, valor) {
    const t = this.textos[tipo][valor];
    return t ? `<span class="fam-chip fam-${t[1]}">${NAC.esc(t[0])}</span>` : '<span class="fam-chip fam-vazio">Sem registro</span>';
  },

  dataBR(iso) { const [a, m, d] = String(iso).split('-'); return d ? `${d}/${m}/${a}` : iso; },

  renderPainel() {
    const e = NAC.esc, d = this.dados;
    const turmas = d.turmas || [], aulas = d.aulas || [];
    const blocoTurma = (t) => {
      const lista = aulas.filter(a => a.turma_id === t.id);
      const pres = lista.filter(a => a.presenca === 'presenca').length, falt = lista.filter(a => a.presenca === 'falta').length;
      const freq = pres + falt ? Math.round(100 * pres / (pres + falt)) : null;
      return `
        <section class="fam-turma">
          <div class="adm-barra"><h2>${e(t.nome)}</h2></div>
          <div class="fam-resumo">
            <div><strong>${lista.length}</strong><span>aula${lista.length === 1 ? '' : 's'}</span></div>
            <div><strong>${pres}</strong><span>presença${pres === 1 ? '' : 's'}</span></div>
            <div><strong>${falt}</strong><span>falta${falt === 1 ? '' : 's'}</span></div>
            <div><strong>${freq === null ? '–' : freq + '%'}</strong><span>frequência</span></div>
          </div>
          ${lista.length ? `<ul class="fam-aulas">${lista.map(a => `
            <li class="fam-aula">
              <div class="fam-aula-topo"><strong>Aula ${e(a.numero)}</strong><span>${e(this.dataBR(a.data))}</span></div>
              <dl class="fam-itens">
                <div><dt>Presença</dt><dd>${this.chip('presenca', a.presenca)}</dd></div>
                <div><dt>Habilidades socioemocionais</dt><dd>${this.chip('socioemocional', a.socioemocional)}</dd></div>
                ${(a.atividades || []).map(x => `
                  <div><dt><b>${e(x.codigo)}</b> ${e(x.descricao)}</dt><dd>${this.chip('atividade', x.status)}</dd></div>`).join('')}
              </dl>
            </li>`).join('')}</ul>`
            : '<section class="vazio"><p>Nenhuma aula registrada ainda nesta turma.</p></section>'}
        </section>`;
    };
    this.el.innerHTML = `
      <section class="saudacao adm-cabecalho">
        <div>
          <p class="data">Área da família</p>
          <h1>${e(d.nome)}</h1>
        </div>
        <button class="botao secundario" type="button" id="sair">Sair</button>
      </section>
      ${turmas.length ? turmas.map(blocoTurma).join('') : '<section class="vazio"><p>O estudante ainda não está matriculado em nenhuma turma.</p></section>'}`;
    this.el.querySelector('#sair').addEventListener('click', () => {
      sessionStorage.removeItem(this.chave); this.dados = null; this.renderLogin();
    });
  }
};
