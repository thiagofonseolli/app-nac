/* Dados do app: áreas, turmas e atalhos. */
window.NAC = window.NAC || {};

NAC.areas = {
  esporte:      { nome: 'Esporte' },
  arte_cultura: { nome: 'Arte e Cultura' }
};

/* Registros antigos com "arte" ou "cultura" passam a contar como "Arte e Cultura" */
NAC.normArea = (a) => (a === 'arte' || a === 'cultura') ? 'arte_cultura' : a;

/* Turmas: carregadas do Supabase (cadastradas no painel #/admin) por NAC.carregarTurmas().
   Só campos públicos: visitantes podem ler nome, área, dias, horário, local e o
   nome do instrutor (supabase/02 e 11). Dados de alunos ficam só no painel. */
NAC.turmas = [];

NAC.carregarTurmas = async function () {
  if (!NAC.dbPublico) { NAC.turmasErro = 'sem conexão'; return NAC.turmas; }
  const { data, error } = await NAC.dbPublico.from('turmas').select('id, nome, area, dias, hora, local').order('nome');
  NAC.turmasErro = error ? error.message : '';
  if (!error && data) NAC.turmas = data.map(t => ({ ...t, area: NAC.normArea(t.area) }));
  // Nome do instrutor (se a regra pública ainda não existir, a página segue sem ele)
  const ref = await NAC.dbPublico.from('turmas').select('id, instrutor_id');
  const ids = [...new Set((ref.data || []).map(r => r.instrutor_id).filter(Boolean))];
  if (ids.length) {
    const inst = await NAC.dbPublico.from('instrutores').select('id, nome').in('id', ids);
    const nomes = Object.fromEntries((inst.data || []).map(i => [i.id, i.nome]));
    const porTurma = Object.fromEntries((ref.data || []).map(r => [r.id, nomes[r.instrutor_id] || '']));
    NAC.turmas.forEach(t => { t.instrutor = porTurma[t.id] || ''; });
  }
  return NAC.turmas;
};

/* Equipe NAC (seção "Nossa Equipe"): só dados públicos, sem contato pessoal. */
NAC.equipe = [];
NAC.carregarEquipe = async function () {
  if (!NAC.dbPublico) return NAC.equipe;
  const { data, error } = await NAC.dbPublico.from('equipe').select('id, nome, funcao, area, descricao, ordem, foto_url').order('ordem').order('nome');
  if (!error && data) NAC.equipe = data;
  return NAC.equipe;
};

/* Texto padrão "O que é o NAC" (ao lado da logo). Pode ser trocado no painel (chave nac_sobre).
   Base: guias e editais dos colégios maristas sobre o NAC e a página "Nosso Colégio"
   do Marista São José (Montes Claros). */
NAC.sobrePadrao = 'O NAC, Núcleo de Atividades Complementares do Colégio Marista São José, oferece escolinhas esportivas e cursos livres de arte e cultura. As atividades estimulam a sensibilidade, o desenvolvimento integral e hábitos de vida saudável, e criam espaços de convivência entre os estudantes, com o espírito de família marista.';

/* Agenda NAC: compromissos públicos do calendário (supabase/13-agenda.sql) */
NAC.agenda = [];
NAC.carregarAgenda = async function () {
  if (!NAC.dbPublico) return NAC.agenda;
  const { data, error } = await NAC.dbPublico.from('agenda').select('id, data, titulo, horario, local, descricao').order('data');
  if (!error && data) NAC.agenda = data;
  return NAC.agenda;
};

/* Textos editáveis no painel (nac_sobre = ao lado da logo, equipe_intro = topo de Nossa Equipe) */
NAC.textos = {};
NAC.carregarTextos = async function () {
  if (!NAC.dbPublico) return NAC.textos;
  const { data, error } = await NAC.dbPublico.from('textos').select('chave, valor');
  if (!error && data) NAC.textos = Object.fromEntries(data.map(x => [x.chave, x.valor]));
  return NAC.textos;
};

/* Atalhos da turma. O "id" define a rota #/turma/<turma>/<id> (js/app.js). */
NAC.acoes = [
  { id: 'chamada',   label: 'Fazer chamada',    cor: '#1E90D2', icone: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>' },
  { id: 'plano',     label: 'Plano de aula',    cor: '#123A5E', icone: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>' },
  { id: 'registro',  label: 'Registro da aula', cor: '#0E6E73', icone: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>' },
  { id: 'alunos',    label: 'Lista de alunos',  cor: '#8A6400', icone: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c1-3.5 3.8-5 7-5s6 1.5 7 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18.5 15c1.8.6 3 2.2 3.5 5"/>' }
];
