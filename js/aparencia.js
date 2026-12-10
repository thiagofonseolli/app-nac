/* Aparência do app: tamanho dos elementos da página inicial.
   Os valores (em %) ficam no banco, na tabela textos, chave "aparencia" (JSON),
   e valem para todos os visitantes. Cada grupo vira uma variável CSS de zoom
   (--z-<grupo>) usada em css/styles.css só na página inicial. */
window.NAC = window.NAC || {};

NAC.aparencia = {
  grupos: [
    { id: 'logo',    nome: 'Logo' },
    { id: 'textos',  nome: 'Textos e títulos' },
    { id: 'turmas',  nome: 'Cartões das turmas e filtros' },
    { id: 'agenda',  nome: 'Calendário da Agenda NAC' },
    { id: 'equipe',  nome: 'Cartões da equipe' }
  ],
  min: 70, max: 150, passo: 5, padrao: 100,

  /* Valores salvos (completa com 100% o que faltar) */
  ler() {
    let salvo = {};
    try { salvo = JSON.parse((NAC.textos || {}).aparencia || '{}') || {}; } catch (e) { salvo = {}; }
    return Object.fromEntries(this.grupos.map(g => {
      const v = Number(salvo[g.id]);
      return [g.id, v >= this.min && v <= this.max ? v : this.padrao];
    }));
  },

  /* Aplica num documento (o da página ou o da prévia no painel) */
  aplicar(valores, doc = document) {
    this.grupos.forEach(g => doc.documentElement.style.setProperty(`--z-${g.id}`, String((valores[g.id] || 100) / 100)));
  },

  /* Na prévia do painel (?previa=1) quem aplica é o painel */
  ehPrevia: /[?&]previa=1/.test(location.search)
};
