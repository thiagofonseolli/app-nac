# App Rotina NAC

Base em HTML, CSS e JavaScript puro (sem build). Abra `index.html` no navegador.

No ar em https://thiagofonseolli.github.io/app-nac/ (GitHub Pages, branch `main`). Banco e login: Supabase, cliente em `NAC.db` (`js/supabase.js`).

```
index.html          estrutura da página (topo com ondas e logo)
css/styles.css      cores da identidade visual (variáveis em :root) e estilos
js/supabase.js      conexão com o Supabase (NAC.db)
js/data.js          turmas e atalhos de exemplo
js/store.js         turma selecionada (salva no navegador) e utilitários
js/aparencia.js     Aparência do app: tamanho dos elementos da página inicial (zoom por grupo)
js/views/home.js    página inicial pública: turmas (área, dias, horário, local) e Nossa Equipe
js/views/em-breve.js tela provisória das funcionalidades
js/views/admin.js   painel de administração (#/admin): turmas, alunos, instrutores, equipe
js/views/admin-turma.js página da turma no painel (#/admin/turma/<id>): detalhes e aulas
js/views/admin-aula.js  registro da aula: atividades A1, A2…, presença, socioemocional, observações
js/views/figurinos.js   acervo de figurinos (#/figurinos): código de acesso, pastas e fotos
js/views/admin-figurinos.js aba Figurinos do painel: código, pastas e envio de fotos
js/views/auditorio.js   reserva de auditório/audiovisual (#/auditorio): e-mail + código e calendário
js/views/admin-auditorio.js aba de reservas do painel: aceitar/recusar pedidos e cadastrar acessos
js/views/admin-vagas.js aba Solicitações de vaga do painel: pedidos feitos nas turmas da página inicial
supabase/*.sql      scripts do banco (rodar no SQL Editor do Supabase)
js/app.js           roteador (#/ e #/turma/<id>/<acao>)
assets/logo-nac.png logo recortada da identidade visual
```

Ao alterar CSS/JS, troque o `?v=...` em todos os links do `index.html` (ex.: `?v=20261210b`) para os navegadores baixarem a versão nova em vez da guardada em cache.

Nova funcionalidade: crie `js/views/<nome>.js`, inclua o `<script>` em `index.html` e registre em `telas` no `js/app.js`.

## Painel de administração

Acesse `#/admin` (link "Administração" no rodapé) e digite a senha. A senha não fica no código: ela é a senha do usuário `admin@nac.app` no Supabase Auth, e as regras RLS só liberam os dados para quem está na tabela `admins`.

Configuração (uma vez):
1. Supabase → Authentication → Users → Add user → Create new user: e-mail `admin@nac.app`, a senha escolhida, marque "Auto Confirm User".
2. Crie um token em https://supabase.com/dashboard/account/tokens e guarde-o no GitHub em Settings → Secrets and variables → Actions → New repository secret, com o nome `SUPABASE_ACCESS_TOKEN`.

## Banco de dados (automático)

Os scripts ficam em `supabase/*.sql` e rodam em ordem de nome. A cada push na `main` que mexa neles, o GitHub Actions (`.github/workflows/supabase.yml`) aplica no Supabase só os que ainda não foram aplicados (anotados em `nac_controle.scripts_aplicados`). Para mudar o banco, crie um arquivo novo com o próximo número (ex.: `04-....sql`); não edite um script já aplicado, porque ele não roda de novo.

Trocar a senha: Authentication → Users → admin@nac.app → Reset/Update password.

## Área do instrutor (#/instrutor)

Ícone azul no topo. Cada instrutor entra com e-mail e senha próprios, criados pelo
administrador em **Painel → Instrutores → Criar acesso**. Ele só vê as turmas
atribuídas a ele e registra aulas, atividades, presença, avaliações e observações
dessas turmas. As regras ficam no banco (`supabase/14-area-instrutor.sql`).

## Área da família (#/familia)

Ícone azul claro no topo. A família digita o código do estudante (4 letras + 4 números,
sem diferenciar maiúsculas) e vê só a presença e as avaliações das aulas daquele aluno.
A única porta é a função `dados_da_familia` (`supabase/15-area-familia.sql`); depois de
10 códigos errados em 15 minutos, o mesmo endereço fica bloqueado por um tempo.

## Verificação em duas etapas do administrador

O painel pede a senha e um código de app authenticator (TOTP do Supabase). No primeiro
acesso depois da senha, o painel mostra o QR code para cadastrar o app. O banco só reconhece
o administrador no nível `aal2` (`supabase/16-admin-duas-etapas.sql`). Se o celular for
perdido: Supabase → Authentication → Users → admin@nac.app → remover o fator MFA; no
próximo login o painel mostra de novo o cadastro.

## Mensagens da família para o instrutor

Na área da família há o campo "Mensagem para o instrutor" (escolhendo a turma, se houver mais
de uma). A mensagem aparece na aba "Mensagens dos pais" da área do instrutor daquela turma.
Envio e consulta só pelas funções `enviar_mensagem_familia` e `mensagens_da_familia`, com o
código do aluno (`supabase/17-mensagens-familia.sql`); até 10 mensagens por aluno por dia.
O instrutor responde na própria aba; a resposta aparece para a família junto da mensagem
(`supabase/18-resposta-instrutor.sql`).
A família também envia "Mensagem à coordenação" (`enviar_mensagem_coordenacao`); essas chegam
na aba "Mensagens" do painel do administrador, que responde (`supabase/19-mensagem-coordenacao.sql`).

## Acervo de figurinos (#/figurinos)

Atalho "Acervo de figurinos" na página inicial (pode mudar de posição e de texto em Aparência do app).
A página pede um código de acesso; com o código certo aparecem as pastas (quadrados com nome) e cada
pasta abre a galeria de fotos. No painel, aba **Figurinos**: definir o código, criar/renomear/excluir
pastas e enviar ou excluir fotos (`js/views/admin-figurinos.js`). Visitantes só chegam aos dados pela
função `acervo_figurinos(codigo)` (`supabase/20-acervo-figurinos.sql`); 10 códigos errados em 15 minutos
bloqueiam o endereço por um tempo. Sem código definido, ninguém entra.

## Reserva de auditório/audiovisual (#/auditorio)

Atalho "Reserva de auditório/audiovisual" na página inicial (texto e posição em Aparência do app).
A página pede e-mail e código; com acesso, aparece um calendário. Tocar num dia mostra os horários
já pedidos e permite pedir outro, informando horário (ex.: das 07h às 11h) e evento (pré-reserva:
o dia fica amarelo para todos). Pode haver várias reservas no mesmo dia, sem horários que se cruzem
(`supabase/22-reserva-horario-evento.sql`). No painel, aba **Reserva de auditório/audiovisual**:
aceitar (o dia fica vermelho e mostra "Reservado", horário, evento e o e-mail do responsável) ou
recusar (o horário fica livre), cancelar reservas confirmadas e cadastrar quem pode pedir (e-mail + código)
(`js/views/admin-auditorio.js`). Visitantes só chegam aos
dados pelas funções `reserva_auditorio`, `reservar_auditorio` e `cancelar_pre_reserva`
(`supabase/21-reserva-auditorio.sql`); 10 tentativas erradas em 15 minutos bloqueiam o endereço por um tempo.

## Solicitação de vaga nas turmas

Na página inicial, o popup de cada turma (em "Nossas turmas") tem o botão "Solicitar vaga". O visitante
informa o nome do estudante e o telefone para contato com DDD, com máscara (XX) XXXXX-XXXX. O pedido chega
na aba **Solicitações de vaga** do painel, onde a coordenação marca como contatado (ou volta para novas) e
exclui (`js/views/admin-vagas.js`). Visitantes só gravam pela função `solicitar_vaga`, que confere nome e
telefone, recusa pedido repetido do mesmo estudante na mesma turma e limita a 5 pedidos por hora por
endereço (`supabase/23-solicitacao-vaga.sql`).
