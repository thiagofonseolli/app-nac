/* Conexão com o Supabase (banco de dados e login).
   A chave "publishable" pode ficar no site: quem protege os dados são as
   regras de acesso (RLS) de cada tabela no Supabase. Nunca coloque aqui a
   chave secreta (service_role / sb_secret_...). */
window.NAC = window.NAC || {};

NAC.supabaseConfig = {
  url: 'https://rsqpknkkwnjvrewqvaqy.supabase.co',
  chave: 'sb_publishable_ZoHQiy-Sxz2T8wbE9Q8vGg_EFbxQxe1'
};

/* NAC.db é o cliente do Supabase. Ex.: await NAC.db.from('turmas').select('*') */
NAC.db = (window.supabase && window.supabase.createClient)
  ? window.supabase.createClient(NAC.supabaseConfig.url, NAC.supabaseConfig.chave)
  : null;

/* NAC.dbPublico lê só o que é público (página inicial), sempre como visitante,
   mesmo com alguém logado no painel ou na área do instrutor. Não guarda sessão. */
NAC.dbPublico = (window.supabase && window.supabase.createClient)
  ? window.supabase.createClient(NAC.supabaseConfig.url, NAC.supabaseConfig.chave,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'nac-publico' } })
  : null;
