/* Estado do app e utilitários. A turma escolhida fica salva no navegador. */
window.NAC = window.NAC || {};

NAC.store = {
  _chave: 'nac.turmaSelecionada',
  getTurmaId() { try { return localStorage.getItem(this._chave) || ''; } catch (e) { return ''; } },
  setTurmaId(id) { try { id ? localStorage.setItem(this._chave, id) : localStorage.removeItem(this._chave); } catch (e) {} },
  getTurma(id) { return NAC.turmas.find(t => t.id === (id ?? this.getTurmaId())) || null; }
};

/* Escapa texto antes de colocar em HTML */
NAC.esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

NAC.hoje = () => {
  try { return new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); }
  catch (e) { return ''; }
};
