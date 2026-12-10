/* Dados de exemplo. Futuramente virão de uma API ou banco de dados. */
window.NAC = window.NAC || {};

NAC.areas = {
  esporte: { nome: 'Esporte' },
  arte:    { nome: 'Arte' },
  cultura: { nome: 'Cultura' }
};

NAC.turmas = [
  { id: 'futsal',   nome: 'Futsal Sub-11',    area: 'esporte', dias: 'Seg e Qua', hora: '14h00', local: 'Quadra 1',       alunos: 18, proxima: 'hoje, 14h00' },
  { id: 'ballet',   nome: 'Ballet Infantil',  area: 'arte',    dias: 'Ter e Qui', hora: '9h00',  local: 'Sala de Dança',  alunos: 15, proxima: 'amanhã, 9h00' },
  { id: 'teatro',   nome: 'Teatro Juvenil',   area: 'cultura', dias: 'Sex',       hora: '15h30', local: 'Auditório',      alunos: 12, proxima: 'sexta, 15h30' },
  { id: 'volei',    nome: 'Vôlei Sub-15',     area: 'esporte', dias: 'Ter e Qui', hora: '16h00', local: 'Quadra 2',       alunos: 20, proxima: 'amanhã, 16h00' },
  { id: 'violao',   nome: 'Violão Iniciante', area: 'arte',    dias: 'Qua',       hora: '10h00', local: 'Sala de Música', alunos: 10, proxima: 'quarta, 10h00' },
  { id: 'capoeira', nome: 'Capoeira',         area: 'cultura', dias: 'Seg e Sex', hora: '8h00',  local: 'Pátio',          alunos: 22, proxima: 'sexta, 8h00' }
];

/* Atalhos da turma. O "id" define a rota #/turma/<turma>/<id> (js/app.js). */
NAC.acoes = [
  { id: 'chamada',   label: 'Fazer chamada',    cor: '#1E90D2', icone: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>' },
  { id: 'plano',     label: 'Plano de aula',    cor: '#123A5E', icone: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>' },
  { id: 'registro',  label: 'Registro da aula', cor: '#0E6E73', icone: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>' },
  { id: 'alunos',    label: 'Lista de alunos',  cor: '#8A6400', icone: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c1-3.5 3.8-5 7-5s6 1.5 7 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18.5 15c1.8.6 3 2.2 3.5 5"/>' }
];
