-- =====================================================================
-- ISG · Gestão de SST — esquema do núcleo (Fase 1)
-- Regras de modelagem:
--   1. Toda linha de dado de cliente carrega cliente_id (base das permissões).
--   2. Histórico nunca é sobrescrito: registros fecham com data de fim.
--   3. Risco do PGR e agente nocivo do S-2240 ficam separados.
--   4. Dado clínico mínimo; observação do médico em tabela restrita.
--   5. Evento do eSocial é sempre gerado a partir de um fato, nunca digitado.
--   6. Catálogos pertencem à ISG; o cliente recebe uma cópia ajustável.
--   7. Nada é apagado; o audit_log registra ações sensíveis.
-- =====================================================================

create type org_tipo as enum ('isg', 'cliente', 'fornecedor', 'indicador');
create type papel as enum ('isg_admin', 'fornecedor_gestor', 'medico', 'tecnico', 'cliente_dono', 'cliente_rh');
create type trab_status as enum ('admissao', 'ativo', 'afastado', 'desligado');
create type pedido_tipo as enum ('admissao', 'mudanca', 'desligamento', 'afastamento', 'retorno', 'acidente', 'periodico');
create type pedido_etapa as enum ('precadastro', 'validacao', 'agendamento', 'agendado', 'resultado', 'transmissao', 'concluido', 'inapto');
create type os_tipo as enum ('aso', 'visita', 'documento');
create type os_status as enum ('nova', 'agendada', 'entregue', 'conferida', 'devolvida');
create type tarefa_grupo as enum ('urgente', 'conferir', 'atribuir');
create type evento_status as enum ('rascunho', 'conferido', 'transmitido', 'aceito', 'rejeitado');
create type aso_conclusao as enum ('apto', 'inapto');

-- ---------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------
create table organizacoes (
  id uuid primary key default gen_random_uuid(),
  tipo org_tipo not null,
  nome text not null,
  cnpj text unique,
  cnae text,
  grau_risco smallint check (grau_risco between 1 and 4),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text,
  registro_profissional text,          -- CRM, CREA, MTE
  registro_validade date,
  criado_em timestamptz not null default now()
);

create table vinculos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  organizacao_id uuid not null references organizacoes (id),
  papel papel not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (usuario_id, organizacao_id, papel)
);

-- qual fornecedor atende qual cliente
create table atribuicoes (
  fornecedor_id uuid not null references organizacoes (id),
  cliente_id uuid not null references organizacoes (id),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  primary key (fornecedor_id, cliente_id)
);

-- ---------------------------------------------------------------------
-- Catálogo da ISG (modelos)
-- ---------------------------------------------------------------------
create table treinamentos (
  id text primary key,
  nome text not null,
  norma text not null,
  validade_meses smallint not null
);

create table funcoes_modelo (
  id text primary key,
  nome text not null,
  setor text not null,
  periodicidade_meses smallint not null,
  codigo_s2240 text not null default '09.01.001'   -- Tabela 24 do eSocial
);
create table modelo_riscos (
  id uuid primary key default gen_random_uuid(),
  funcao_modelo_id text not null references funcoes_modelo (id),
  tipo text not null check (tipo in ('Físico', 'Químico', 'Biológico', 'Ergonômico', 'Acidente', 'Psicossocial')),
  descricao text not null
);
create table modelo_exames (
  funcao_modelo_id text not null references funcoes_modelo (id),
  exame text not null,
  primary key (funcao_modelo_id, exame)
);
create table modelo_treinamentos (
  funcao_modelo_id text not null references funcoes_modelo (id),
  treinamento_id text not null references treinamentos (id),
  primary key (funcao_modelo_id, treinamento_id)
);
create table modelo_epis (
  funcao_modelo_id text not null references funcoes_modelo (id),
  epi text not null,
  primary key (funcao_modelo_id, epi)
);

-- ---------------------------------------------------------------------
-- Estrutura do cliente (cópias ajustáveis do catálogo)
-- ---------------------------------------------------------------------
create table unidades (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  nome text not null,
  endereco text,
  ativo boolean not null default true
);

create table funcoes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  modelo_id text references funcoes_modelo (id),
  nome text not null,
  setor text not null,
  periodicidade_meses smallint not null,
  codigo_s2240 text not null,
  ativo boolean not null default true
);
create table funcao_riscos (          -- inventário de riscos do PGR
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  funcao_id uuid not null references funcoes (id),
  tipo text not null,
  descricao text not null,
  vigencia_inicio date not null default current_date,
  vigencia_fim date
);
create table funcao_exames (          -- protocolo do PCMSO
  cliente_id uuid not null references organizacoes (id),
  funcao_id uuid not null references funcoes (id),
  exame text not null,
  primary key (funcao_id, exame)
);
create table funcao_treinamentos (
  cliente_id uuid not null references organizacoes (id),
  funcao_id uuid not null references funcoes (id),
  treinamento_id text not null references treinamentos (id),
  primary key (funcao_id, treinamento_id)
);
create table funcao_epis (
  cliente_id uuid not null references organizacoes (id),
  funcao_id uuid not null references funcoes (id),
  epi text not null,
  primary key (funcao_id, epi)
);

-- ---------------------------------------------------------------------
-- Trabalhadores
-- ---------------------------------------------------------------------
create table trabalhadores (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  nome text not null,
  cpf text not null check (cpf ~ '^\d{11}$'),
  nascimento date,
  celular text,
  cep text,
  endereco text,
  status trab_status not null default 'admissao',
  admissao date,
  epi_assinado boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (cliente_id, cpf)
);

create table historico_funcao (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  trabalhador_id uuid not null references trabalhadores (id),
  funcao_id uuid not null references funcoes (id),
  unidade_id uuid references unidades (id),
  inicio date not null,
  fim date,
  check (fim is null or fim >= inicio)
);
create unique index historico_funcao_atual on historico_funcao (trabalhador_id) where fim is null;

create table treinamentos_realizados (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  trabalhador_id uuid not null references trabalhadores (id),
  treinamento_id text not null references treinamentos (id),
  realizado_em date not null,
  certificado_path text
);

-- ---------------------------------------------------------------------
-- Operação
-- ---------------------------------------------------------------------
create table pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  cliente_id uuid not null references organizacoes (id),
  tipo pedido_tipo not null,
  trabalhador_id uuid not null references trabalhadores (id),
  etapa pedido_etapa not null,
  dados jsonb not null default '{}',
  criado_por uuid references auth.users (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table pedido_log (
  id bigint generated always as identity primary key,
  cliente_id uuid not null references organizacoes (id),
  pedido_id uuid not null references pedidos (id),
  quando timestamptz not null default now(),
  texto text not null,
  autor uuid references auth.users (id)
);

create table ordens_servico (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  cliente_id uuid not null references organizacoes (id),
  fornecedor_id uuid not null references organizacoes (id),
  profissional_id uuid references auth.users (id),
  tipo os_tipo not null,
  aso_tipo text,
  titulo text,
  trabalhador_id uuid references trabalhadores (id),
  pedido_id uuid references pedidos (id),
  prazo date not null,
  status os_status not null default 'nova',
  agenda_data date,
  agenda_hora time,
  confirmado_rh boolean not null default false,
  motivo_devolucao text,
  criado_em timestamptz not null default now()
);

create table os_exames (
  os_id uuid not null references ordens_servico (id),
  cliente_id uuid not null references organizacoes (id),
  exame text not null,
  primary key (os_id, exame)
);

create table asos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  os_id uuid unique references ordens_servico (id),
  trabalhador_id uuid not null references trabalhadores (id),
  tipo text not null,
  data_exame date not null,
  medico_nome text not null,
  crm text not null,
  conclusao aso_conclusao not null,
  arquivo_path text,
  conferido boolean not null default false,
  criado_por uuid references auth.users (id),
  criado_em timestamptz not null default now()
);

-- só a ISG e o médico que escreveu leem; o cliente nunca
create table aso_observacao_restrita (
  aso_id uuid primary key references asos (id),
  cliente_id uuid not null references organizacoes (id),
  texto text not null,
  criado_por uuid references auth.users (id)
);

create table eventos_esocial (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  cliente_id uuid not null references organizacoes (id),
  tipo text not null check (tipo in ('S-2210', 'S-2220', 'S-2221', 'S-2240')),
  trabalhador_id uuid references trabalhadores (id),
  pedido_id uuid references pedidos (id),
  aso_id uuid references asos (id),
  status evento_status not null default 'rascunho',
  descricao text,
  payload jsonb not null default '{}',
  recibo text,
  erro text,
  conferido_por uuid references auth.users (id),
  conferido_em timestamptz,
  transmitido_em timestamptz,
  criado_em timestamptz not null default now()
);

create table tarefas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references organizacoes (id),
  grupo tarefa_grupo not null,
  titulo text not null,
  detalhe text,
  acao text not null,               -- gerar_os, conferir_aso, transmitir, contato_inapto
  ref_id uuid not null,
  feito boolean not null default false,
  feito_em timestamptz,
  criado_em timestamptz not null default now()
);
create index tarefas_abertas on tarefas (grupo) where not feito;

-- link sem senha do funcionário (só o hash fica guardado)
create table tokens_acesso (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  trabalhador_id uuid not null references trabalhadores (id),
  token_hash text not null unique,
  finalidade text not null default 'funcionario',
  expira_em timestamptz not null,
  ultimo_uso timestamptz,
  criado_em timestamptz not null default now()
);

create table audit_log (
  id bigint generated always as identity primary key,
  usuario_id uuid,
  acao text not null,
  tabela text,
  registro_id uuid,
  detalhe jsonb,
  quando timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Visão do trabalhador com situação calculada (respeita RLS de quem consulta)
-- ---------------------------------------------------------------------
create view vw_trabalhadores with (security_invoker = true) as
select
  t.id, t.cliente_id, t.nome, t.cpf, t.celular, t.status, t.admissao, t.epi_assinado,
  h.funcao_id, f.nome as funcao_nome, f.setor, f.periodicidade_meses, u.nome as unidade_nome,
  a.data_exame as ultimo_aso_data, a.tipo as ultimo_aso_tipo,
  case when a.data_exame is not null then (a.data_exame + make_interval(months => f.periodicidade_meses))::date end as proximo_aso
from trabalhadores t
left join historico_funcao h on h.trabalhador_id = t.id and h.fim is null
left join funcoes f on f.id = h.funcao_id
left join unidades u on u.id = h.unidade_id
left join lateral (
  select data_exame, tipo from asos
  where trabalhador_id = t.id and conclusao = 'apto' and conferido
  order by data_exame desc limit 1
) a on true;
