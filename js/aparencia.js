/* Aparência do app: ordem dos campos, tamanho e texto de cada elemento da página inicial.
   Tudo fica no banco, na tabela textos, chave "aparencia" (JSON), e vale para todos:
     { ordem: ['apresentacao','atalhos','turmas','agenda','equipe'], agendaLateral: true,
       elementos: { <id>: { tamanho: 100, texto: '...' } } }
   Os textos "sobre o NAC" e "apresentação da equipe" continuam nas chaves nac_sobre e
   equipe_intro (as mesmas da aba Equipe). Na página, cada elemento tem data-el="<id>". */
window.NAC = window.NAC || {};

NAC.aparencia = {
  min: 50, max: 200, passo: 5, padrao: 100,

  blocos: [
    { id: 'apresentacao', nome: 'Data e texto sobre o NAC' },
    { id: 'atalhos',      nome: 'Atalhos (Acervo de figurinos e Reserva de auditório)' },
    { id: 'turmas',       nome: 'Nossas turmas' },
    { id: 'agenda',       nome: 'Agenda NAC' },
    { id: 'equipe',       nome: 'Nossa Equipe' }
  ],

  /* texto: padrão editável; chave: texto guardado em textos.<chave>; longo: caixa de várias linhas */
  elementos: [
    { id: 'logo',           nome: 'Logomarca' },
    { id: 'data',           nome: 'Data do dia' },
    { id: 'sobre',          nome: 'Texto sobre o NAC', chave: 'nac_sobre', longo: true },
    { id: 'atalho_figurinos', nome: 'Atalho "Acervo de figurinos"', texto: 'Acervo de figurinos' },
    { id: 'atalho_auditorio', nome: 'Atalho "Reserva de auditório/audiovisual"', texto: 'Reserva de auditório/audiovisual' },
    { id: 'turmas_titulo',  nome: 'Título "Nossas turmas"', texto: 'Nossas turmas' },
    { id: 'turmas_sub',     nome: 'Subtítulo das turmas', texto: 'Esporte, arte e cultura: veja os dias, horários e locais de cada turma.', longo: true },
    { id: 'filtros',        nome: 'Botões de filtro das turmas' },
    { id: 'grade',          nome: 'Cartões das turmas' },
    { id: 'agenda_titulo',  nome: 'Título "Agenda NAC"', texto: 'Agenda NAC' },
    { id: 'agenda_sub',     nome: 'Subtítulo da agenda', texto: 'Toque numa data destacada para ver o compromisso.', longo: true },
    { id: 'calendario',     nome: 'Calendário' },
    { id: 'equipe_titulo',  nome: 'Título "Nossa Equipe"', texto: 'Nossa Equipe' },
    { id: 'equipe_intro',   nome: 'Apresentação da equipe', chave: 'equipe_intro', longo: true, padraoTexto: 'Conheça as pessoas que fazem o NAC acontecer.' },
    { id: 'equipe_cartoes', nome: 'Cartões da equipe' }
  ],

  el(id) { return this.elementos.find(x => x.id === id); },

  /* Configuração salva, completada com o padrão. Aceita o formato antigo (zoom por grupo). */
  ler(textos = NAC.textos || {}) {
    let s = {};
    try { s = JSON.parse(textos.aparencia || '{}') || {}; } catch (e) { s = {}; }
    const ids = this.blocos.map(b => b.id);
    const ordem = (Array.isArray(s.ordem) ? s.ordem : []).filter(id => ids.includes(id));
    ids.forEach(id => {   // campo novo entra na posição padrão (ex.: atalhos logo depois da apresentação)
      if (ordem.includes(id)) return;
      const antes = ids[ids.indexOf(id) - 1], pos = antes ? ordem.indexOf(antes) : -1;
      ordem.splice(pos >= 0 ? pos + 1 : ordem.length, 0, id);
    });
    const elementos = {};
    this.elementos.forEach(x => {
      const v = (s.elementos || {})[x.id] || {};
      const t = Number(v.tamanho);
      elementos[x.id] = { tamanho: t >= this.min && t <= this.max ? t : this.padrao };
      if (x.chave) elementos[x.id].texto = textos[x.chave] || '';
      else if (typeof v.texto === 'string') elementos[x.id].texto = v.texto;
    });
    if (!s.elementos) {   // formato antigo: { logo: 120, textos: 90, ... }
      const g = (k) => Number(s[k]) >= 50 && Number(s[k]) <= 200 ? Number(s[k]) : null;
      if (g('logo')) elementos.logo.tamanho = g('logo');
      if (g('turmas')) elementos.grade.tamanho = elementos.filtros.tamanho = g('turmas');
      if (g('agenda')) elementos.calendario.tamanho = g('agenda');
      if (g('equipe')) elementos.equipe_cartoes.tamanho = g('equipe');
    }
    return { ordem, agendaLateral: s.agendaLateral !== false, elementos };
  },

  /* Configuração em uso: a da prévia (definida pelo painel) ou a salva */
  atual() { return this.previa || this.ler(); },

  /* Texto de um elemento (o personalizado ou o padrão) */
  texto(cfg, id) {
    const x = this.el(id), v = (cfg.elementos[id] || {}).texto;
    if (v && v.trim()) return v;
    return x.chave === 'nac_sobre' ? NAC.sobrePadrao : (x.texto || x.padraoTexto || '');
  },

  /* Aplica os tamanhos aos elementos marcados com data-el (e à logo, no topo) */
  aplicar(cfg, doc = document) {
    doc.querySelectorAll('[data-el]').forEach(n => {
      const v = (cfg.elementos[n.dataset.el] || {}).tamanho || 100;
      n.style.zoom = v === 100 ? '' : String(v / 100);
    });
  },

  /* Ao sair da página inicial, a logo volta ao normal */
  limpar(doc = document) { doc.querySelectorAll('.logo-blob[data-el]').forEach(n => { n.style.zoom = ''; }); },

  /* Na prévia do painel (?previa=1) quem define a configuração é o painel */
  ehPrevia: /[?&]previa=1/.test(location.search)
};
