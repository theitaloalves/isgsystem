-- =====================================================================
-- Bloco B · Cadastro e vendas
--   Cadastro único para CRM e operação: grupo econômico, empresa, unidade,
--   contato e papéis, fornecedor executor. Dado estimado guarda fonte,
--   data e se foi confirmado.
--   Funil de seis etapas, catálogo configurável, proposta versionada
--   (travada depois de enviada) e parceiros comissionados.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Papéis internos
-- ---------------------------------------------------------------------
create or replace function eh_isg() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel in ('isg_admin', 'isg_operacao'));
$$;
create or replace function eh_comercial() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel in ('isg_admin', 'isg_comercial'));
$$;
create or replace function eh_interno() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel in ('isg_admin', 'isg_comercial', 'isg_operacao', 'isg_financeiro'));
$$;
create or replace function orgs_parceiro() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organizacao_id from vinculos where usuario_id = auth.uid() and ativo and papel = 'parceiro_comercial';
$$;

-- ---------------------------------------------------------------------
-- Cadastro
-- ---------------------------------------------------------------------
create type status_conta as enum ('lead', 'negociacao', 'cliente', 'encerrado');
create type decisao_grupo as enum ('centralizada', 'por_unidade');
create type contato_papel as enum ('decisor', 'signatario', 'rh_dp', 'financeiro', 'responsavel_local', 'contador', 'escalonamento');

create table grupos_economicos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  decisao decisao_grupo not null default 'centralizada',
  criado_em timestamptz not null default now()
);

alter table organizacoes
  add column nome_fantasia text,
  add column segmento text,
  add column municipio text,
  add column uf char(2),
  add column origem text,
  add column status_conta status_conta,
  add column grupo_id uuid references grupos_economicos (id),
  add column cnae_fonte text,
  add column cnae_confirmado boolean not null default false,
  add column grau_fonte text,
  add column grau_confirmado boolean not null default false,
  -- fornecedor executor
  add column servicos text[],
  add column regioes text[],
  add column prazos_acordados text,
  add column contrato_situacao text,
  add column observacoes text,
  add column atualizado_em timestamptz not null default now();
update organizacoes set status_conta = 'cliente' where tipo = 'cliente' and status_conta is null;

alter table unidades
  add column cnpj text,
  add column municipio text,
  add column uf char(2),
  add column trabalhadores integer check (trabalhadores >= 0),
  add column trabalhadores_data_ref date,
  add column trabalhadores_fonte text,
  add column trabalhadores_confirmado boolean not null default false,
  add column setores text,
  add column turnos text,
  add column condicoes_acesso text;

create table contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cargo text,
  email text,
  telefone text,
  canal_preferido text check (canal_preferido in ('whatsapp', 'email', 'telefone')),
  consentimento_lgpd boolean not null default false,
  consentimento_em timestamptz,
  criado_em timestamptz not null default now()
);
create table contato_vinculos (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references contatos (id) on delete cascade,
  organizacao_id uuid not null references organizacoes (id),
  unidade_id uuid references unidades (id),
  papel contato_papel not null,
  unique (contato_id, organizacao_id, papel)
);

-- ---------------------------------------------------------------------
-- Catálogo e faixas da mensalidade (configuráveis, sem reprogramar)
-- ---------------------------------------------------------------------
create type servico_categoria as enum ('gestao', 'implantacao', 'incluido', 'avulso', 'adicional');
create type quem as enum ('isg', 'fornecedor');

create table servicos (
  id uuid primary key default gen_random_uuid(),
  codigo text unique not null,
  nome text not null,
  categoria servico_categoria not null,
  unidade_cobranca text not null,              -- mês, exame, laudo, visita, turma, km
  preco numeric(12, 2) not null default 0,
  custo numeric(12, 2) not null default 0,
  executor quem not null default 'isg',
  emissor_fiscal quem not null default 'isg',
  prazo_dias integer,
  cobertura text,
  pre_requisitos text,
  ativo boolean not null default true
);

create table tabelas_mensalidade (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  vigente boolean not null default false,
  criado_em timestamptz not null default now()
);
create unique index uma_tabela_vigente on tabelas_mensalidade (vigente) where vigente;
create table faixas_mensalidade (
  id uuid primary key default gen_random_uuid(),
  tabela_id uuid not null references tabelas_mensalidade (id) on delete cascade,
  vidas_min integer not null,
  vidas_max integer,                           -- nulo = sem teto (escalonada)
  valor numeric(12, 2) not null,               -- preço fixo da faixa (ou base da escalonada)
  valor_vida_adicional numeric(12, 2) not null default 0,
  check (vidas_max is null or vidas_max >= vidas_min)
);

-- ---------------------------------------------------------------------
-- Funil
-- ---------------------------------------------------------------------
create type etapa_funil as enum ('novo_lead', 'qualificado', 'diagnostico', 'proposta_enviada', 'negociacao', 'ganho', 'perdido', 'adiado');
create type motivo_perda as enum ('preco', 'concorrente', 'timing', 'escopo');

create table oportunidades (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  organizacao_id uuid not null references organizacoes (id),
  titulo text not null,
  etapa etapa_funil not null default 'novo_lead',
  responsavel_id uuid references auth.users (id),
  proxima_acao text,
  proxima_data date,
  origem text,
  canal text,
  parceiro_id uuid references organizacoes (id),
  contato_id uuid references contatos (id),
  necessidade text,
  faixa_trabalhadores text,
  vidas_estimadas integer,
  diagnostico jsonb not null default '{}',
  motivo_perda motivo_perda,
  motivo_detalhe text,
  data_retomada date,
  concorrente text,
  criado_por uuid references auth.users (id),
  criado_em timestamptz not null default now(),
  movimentada_em timestamptz not null default now()
);

create table atividades_comerciais (
  id bigint generated always as identity primary key,
  oportunidade_id uuid references oportunidades (id),
  organizacao_id uuid not null references organizacoes (id),
  tipo text not null default 'nota' check (tipo in ('nota', 'ligacao', 'reuniao', 'whatsapp', 'email', 'sistema')),
  texto text not null,
  quando timestamptz not null default now(),
  autor uuid references auth.users (id)
);

-- ---------------------------------------------------------------------
-- Proposta versionada
-- ---------------------------------------------------------------------
create type status_proposta as enum ('rascunho', 'enviada', 'aceita', 'recusada', 'substituida');

create table propostas (
  id uuid primary key default gen_random_uuid(),
  oportunidade_id uuid not null references oportunidades (id),
  versao integer not null,
  status status_proposta not null default 'rascunho',
  vidas integer not null default 0,
  unidades_cobertas uuid[] not null default '{}',
  tabela_snapshot jsonb not null,              -- faixas e catálogo da data de criação
  mensalidade numeric(12, 2) not null default 0,
  valor_avulso numeric(12, 2) not null default 0,
  custo_mensal numeric(12, 2) not null default 0,
  custo_avulso numeric(12, 2) not null default 0,
  premissas text,
  regra_reenquadramento text not null default 'Mudança no nº de vidas abre revisão comercial; o preço vigente segue o contrato até a revisão ser aprovada.',
  validade date,
  destinatarios text,
  enviada_em timestamptz,
  decidida_em timestamptz,
  motivo_recusa text,
  criado_por uuid references auth.users (id),
  criado_em timestamptz not null default now(),
  unique (oportunidade_id, versao)
);
create table proposta_itens (
  id uuid primary key default gen_random_uuid(),
  proposta_id uuid not null references propostas (id) on delete cascade,
  servico_id uuid references servicos (id),
  descricao text not null,
  categoria servico_categoria not null,
  recorrente boolean not null default false,
  quantidade numeric(12, 2) not null default 1,
  preco_unit numeric(12, 2) not null default 0,
  custo_unit numeric(12, 2) not null default 0,
  executor quem not null,
  emissor_fiscal quem not null,
  ordem integer not null default 0
);

-- proposta enviada não muda mais: nova negociação = nova versão
create or replace function interno.travar_proposta() returns trigger
language plpgsql as $$
declare st status_proposta;
begin
  if tg_table_name = 'propostas' then
    if old.status <> 'rascunho' and (new.mensalidade, new.valor_avulso, new.vidas, new.unidades_cobertas, new.tabela_snapshot, new.premissas)
        is distinct from (old.mensalidade, old.valor_avulso, old.vidas, old.unidades_cobertas, old.tabela_snapshot, old.premissas) then
      raise exception 'Proposta enviada não pode ser alterada. Crie uma nova versão.';
    end if;
    return new;
  end if;
  select status into st from propostas where id = coalesce(new.proposta_id, old.proposta_id);
  if st is distinct from 'rascunho' then raise exception 'Proposta enviada não pode ser alterada. Crie uma nova versão.'; end if;
  return coalesce(new, old);
end $$;
create trigger travar_proposta before update on propostas for each row execute function interno.travar_proposta();
create trigger travar_itens before insert or update or delete on proposta_itens for each row execute function interno.travar_proposta();

-- ---------------------------------------------------------------------
-- Parceiros comissionados
-- ---------------------------------------------------------------------
create table indicacoes (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references organizacoes (id),
  cnpj text not null check (cnpj ~ '^\d{14}$'),
  empresa_nome text not null,
  contato_nome text,
  contato_telefone text,
  cidade text,
  observacao text,
  oportunidade_id uuid references oportunidades (id),
  registrada_em timestamptz not null default now(),
  registrada_por uuid references auth.users (id),
  expira_em timestamptz not null default now() + interval '90 days'
);

create view vw_indicacoes with (security_invoker = true) as
select i.*, o.etapa,
  case when o.etapa = 'ganho' then 'convertida'
       when o.etapa = 'perdido' then 'perdida'
       when i.expira_em < now() then 'expirada'
       else 'ativa' end as situacao
from indicacoes i left join oportunidades o on o.id = i.oportunidade_id;

-- ---------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['grupos_economicos','contatos','contato_vinculos','servicos','tabelas_mensalidade','faixas_mensalidade',
    'oportunidades','atividades_comerciais','propostas','proposta_itens','indicacoes']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- equipe interna lê o cadastro; o comercial altera
create policy grupo_ler on grupos_economicos for select to authenticated using (eh_interno());
create policy grupo_com on grupos_economicos for all to authenticated using (eh_comercial()) with check (eh_comercial());
create policy contato_ler on contatos for select to authenticated using (eh_interno());
create policy contato_com on contatos for all to authenticated using (eh_comercial()) with check (eh_comercial());
create policy cv_ler on contato_vinculos for select to authenticated using (eh_interno());
create policy cv_com on contato_vinculos for all to authenticated using (eh_comercial()) with check (eh_comercial());
create policy org_interno on organizacoes for select to authenticated using (eh_interno());
create policy org_com on organizacoes for all to authenticated using (eh_comercial()) with check (eh_comercial() and tipo <> 'isg');
create policy org_parceiro on organizacoes for select to authenticated using (id in (select orgs_parceiro()));
create policy uni_interno on unidades for select to authenticated using (eh_interno());
create policy uni_com on unidades for all to authenticated using (eh_comercial()) with check (eh_comercial());

-- catálogo: equipe interna lê, só o administrador altera preços
create policy serv_ler on servicos for select to authenticated using (eh_interno());
create policy serv_adm on servicos for all to authenticated using (exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel = 'isg_admin'))
  with check (exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel = 'isg_admin'));
create policy tab_ler on tabelas_mensalidade for select to authenticated using (eh_interno());
create policy tab_adm on tabelas_mensalidade for all to authenticated using (exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel = 'isg_admin'))
  with check (exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel = 'isg_admin'));
create policy faixa_ler on faixas_mensalidade for select to authenticated using (eh_interno());
create policy faixa_adm on faixas_mensalidade for all to authenticated using (exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel = 'isg_admin'))
  with check (exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel = 'isg_admin'));

-- funil e propostas: equipe interna lê; escrita pelo comercial (propostas só por funções)
create policy op_ler on oportunidades for select to authenticated using (eh_interno());
create policy op_com on oportunidades for update to authenticated using (eh_comercial()) with check (eh_comercial());
create policy at_ler on atividades_comerciais for select to authenticated using (eh_interno());
create policy prop_ler on propostas for select to authenticated using (eh_interno());
create policy pi_ler on proposta_itens for select to authenticated using (eh_interno());

-- indicações: o parceiro vê só as próprias; a equipe interna vê todas
create policy ind_ler on indicacoes for select to authenticated using (eh_interno() or parceiro_id in (select orgs_parceiro()));

-- vínculos do parceiro aparecem para ele
create policy vinc_parceiro on vinculos for select to authenticated using (organizacao_id in (select orgs_parceiro()) and usuario_id = auth.uid());

-- ---------------------------------------------------------------------
-- Funções do funil
-- ---------------------------------------------------------------------
create or replace function interno.atividade(p_op uuid, p_org uuid, p_texto text, p_tipo text default 'sistema') returns void
language sql security definer set search_path = public as $$
  insert into atividades_comerciais (oportunidade_id, organizacao_id, tipo, texto, autor) values (p_op, p_org, p_tipo, p_texto, auth.uid());
$$;

-- novo lead: empresa (reaproveita pelo CNPJ), contato e oportunidade
create or replace function comercial_novo_lead(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_cont uuid; v_op uuid; v_cnpj text := nullif(interno.so_digitos(p->>'cnpj'), '');
begin
  if not eh_comercial() then raise exception 'Sem permissão para registrar leads'; end if;
  if coalesce(trim(p->>'empresa'), '') = '' then raise exception 'Informe o nome da empresa'; end if;
  if v_cnpj is not null and length(v_cnpj) <> 14 then raise exception 'CNPJ precisa ter 14 números'; end if;
  if v_cnpj is not null then select id into v_org from organizacoes where cnpj = v_cnpj; end if;
  if v_org is null then
    insert into organizacoes (tipo, nome, cnpj, municipio, uf, origem, status_conta)
    values ('cliente', trim(p->>'empresa'), v_cnpj, p->>'municipio', upper(nullif(p->>'uf', '')), p->>'origem', 'lead') returning id into v_org;
  end if;
  if coalesce(trim(p->>'contato_nome'), '') <> '' then
    insert into contatos (nome, cargo, email, telefone, canal_preferido)
    values (trim(p->>'contato_nome'), p->>'contato_cargo', nullif(p->>'contato_email', ''), nullif(p->>'contato_telefone', ''), coalesce(nullif(p->>'canal_preferido', ''), 'whatsapp'))
    returning id into v_cont;
    insert into contato_vinculos (contato_id, organizacao_id, papel) values (v_cont, v_org, coalesce(nullif(p->>'contato_papel', ''), 'decisor')::contato_papel);
  end if;
  insert into oportunidades (organizacao_id, titulo, responsavel_id, origem, canal, parceiro_id, contato_id, necessidade, faixa_trabalhadores,
    vidas_estimadas, proxima_acao, proxima_data, criado_por)
  values (v_org, coalesce(nullif(trim(p->>'titulo'), ''), 'Gestão de SST · ' || trim(p->>'empresa')), coalesce((p->>'responsavel')::uuid, auth.uid()),
    p->>'origem', p->>'canal', nullif(p->>'parceiro', '')::uuid, v_cont, p->>'necessidade', p->>'faixa_trabalhadores',
    nullif(p->>'vidas_estimadas', '')::int, coalesce(nullif(p->>'proxima_acao', ''), 'Primeiro contato'), coalesce(nullif(p->>'proxima_data', '')::date, current_date + 1), auth.uid())
  returning id into v_op;
  update organizacoes set status_conta = 'negociacao' where id = v_org and status_conta = 'lead';
  perform interno.atividade(v_op, v_org, 'Lead registrado' || coalesce(' · origem: ' || nullif(p->>'origem', ''), ''));
  perform interno.audit('novo_lead', 'oportunidades', v_op);
  return v_op;
end $$;

-- mover no funil, conferindo o mínimo de cada etapa
create or replace function comercial_mover(p_op uuid, p_etapa etapa_funil, p_dados jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare o oportunidades; v_falta text;
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  select * into o from oportunidades where id = p_op for update;
  if o.etapa in ('ganho', 'perdido') and p_etapa not in ('novo_lead', 'qualificado', 'diagnostico') then raise exception 'Negócio encerrado. Reabra antes de mover.'; end if;
  -- aplica os dados enviados junto
  update oportunidades set
    necessidade = coalesce(nullif(p_dados->>'necessidade', ''), necessidade),
    faixa_trabalhadores = coalesce(nullif(p_dados->>'faixa_trabalhadores', ''), faixa_trabalhadores),
    vidas_estimadas = coalesce(nullif(p_dados->>'vidas_estimadas', '')::int, vidas_estimadas),
    motivo_perda = coalesce(nullif(p_dados->>'motivo_perda', '')::motivo_perda, case when p_etapa = 'perdido' then motivo_perda end),
    motivo_detalhe = coalesce(nullif(p_dados->>'motivo_detalhe', ''), motivo_detalhe),
    concorrente = coalesce(nullif(p_dados->>'concorrente', ''), concorrente),
    data_retomada = coalesce(nullif(p_dados->>'data_retomada', '')::date, data_retomada)
  where id = p_op returning * into o;

  v_falta := case p_etapa
    when 'qualificado' then case
      when coalesce(o.necessidade, '') = '' then 'a necessidade'
      when coalesce(o.faixa_trabalhadores, '') = '' and o.vidas_estimadas is null then 'a faixa de trabalhadores'
      when (select municipio from organizacoes where id = o.organizacao_id) is null then 'a cidade'
      when not exists (select 1 from contato_vinculos where organizacao_id = o.organizacao_id and papel = 'decisor') then 'o decisor (contato com papel de decisor)' end
    when 'diagnostico' then case when o.diagnostico = '{}'::jsonb then 'o roteiro do diagnóstico' end
    when 'proposta_enviada' then case when not exists (select 1 from propostas where oportunidade_id = p_op and status = 'enviada') then 'uma proposta enviada' end
    when 'ganho' then case when not exists (select 1 from propostas where oportunidade_id = p_op and status = 'aceita') then 'uma proposta aceita' end
    when 'perdido' then case when o.motivo_perda is null then 'o motivo da perda' end
    when 'adiado' then case when o.data_retomada is null then 'a data de retomada' end
  end;
  if v_falta is not null then raise exception 'Para avançar, falta registrar %', v_falta; end if;

  update oportunidades set etapa = p_etapa, movimentada_em = now() where id = p_op;
  update indicacoes set expira_em = now() + interval '90 days' where oportunidade_id = p_op and p_etapa not in ('ganho', 'perdido');
  if p_etapa = 'perdido' then
    update organizacoes set status_conta = 'lead' where id = o.organizacao_id and status_conta = 'negociacao'
      and not exists (select 1 from oportunidades where organizacao_id = o.organizacao_id and id <> p_op and etapa not in ('ganho', 'perdido', 'adiado'));
  end if;
  perform interno.atividade(p_op, o.organizacao_id, 'Etapa: ' || p_etapa
    || case when p_etapa = 'perdido' then ' · motivo: ' || o.motivo_perda || coalesce(' (' || o.motivo_detalhe || ')', '') else '' end
    || case when p_etapa = 'adiado' then ' · retomar em ' || to_char(o.data_retomada, 'DD/MM/YYYY') else '' end);
end $$;

create or replace function comercial_proxima_acao(p_op uuid, p_texto text, p_data date) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  if coalesce(trim(p_texto), '') = '' or p_data is null then raise exception 'Toda oportunidade aberta precisa de próxima ação e data'; end if;
  update oportunidades set proxima_acao = trim(p_texto), proxima_data = p_data where id = p_op returning organizacao_id into v_org;
end $$;

create or replace function comercial_registrar(p_op uuid, p_tipo text, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  if coalesce(trim(p_texto), '') = '' then raise exception 'Escreva o que aconteceu'; end if;
  select organizacao_id into v_org from oportunidades where id = p_op;
  perform interno.atividade(p_op, v_org, trim(p_texto), p_tipo);
end $$;

create or replace function comercial_diagnostico(p_op uuid, p_respostas jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  update oportunidades set diagnostico = p_respostas,
    vidas_estimadas = coalesce(nullif(p_respostas->>'trabalhadores', '')::int, vidas_estimadas)
  where id = p_op returning organizacao_id into v_org;
  perform interno.atividade(p_op, v_org, 'Diagnóstico comercial registrado');
end $$;

-- ---------------------------------------------------------------------
-- Funções da proposta
-- ---------------------------------------------------------------------
create or replace function interno.snapshot_tabela() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tabela', (select jsonb_build_object('id', id, 'nome', nome) from tabelas_mensalidade where vigente),
    'faixas', coalesce((select jsonb_agg(jsonb_build_object('min', f.vidas_min, 'max', f.vidas_max, 'valor', f.valor, 'adicional', f.valor_vida_adicional) order by f.vidas_min)
                        from faixas_mensalidade f join tabelas_mensalidade t on t.id = f.tabela_id and t.vigente), '[]'),
    'data', current_date);
$$;

create or replace function interno.mensalidade(p_snapshot jsonb, p_vidas int) returns numeric
language plpgsql immutable as $$
declare f jsonb;
begin
  for f in select * from jsonb_array_elements(p_snapshot->'faixas') loop
    if p_vidas >= (f->>'min')::int and (f->>'max' is null or p_vidas <= (f->>'max')::int) then
      -- faixa fixa: adicional = 0; faixa escalonada: base + valor por vida acima do mínimo
      return (f->>'valor')::numeric + greatest(0, p_vidas - (f->>'min')::int) * coalesce((f->>'adicional')::numeric, 0);
    end if;
  end loop;
  raise exception 'Nenhuma faixa da tabela cobre % vidas', p_vidas;
end $$;

create or replace function interno.recalcular_proposta(p_prop uuid) returns void
language plpgsql security definer set search_path = public as $$
declare pr propostas; v_mens numeric;
begin
  select * into pr from propostas where id = p_prop;
  v_mens := case when pr.vidas > 0 then interno.mensalidade(pr.tabela_snapshot, pr.vidas) else 0 end;
  update proposta_itens set preco_unit = v_mens where proposta_id = p_prop and categoria = 'gestao';
  update propostas set
    mensalidade = coalesce((select sum(quantidade * preco_unit) from proposta_itens where proposta_id = p_prop and recorrente), 0),
    valor_avulso = coalesce((select sum(quantidade * preco_unit) from proposta_itens where proposta_id = p_prop and not recorrente), 0),
    custo_mensal = coalesce((select sum(quantidade * custo_unit) from proposta_itens where proposta_id = p_prop and recorrente), 0),
    custo_avulso = coalesce((select sum(quantidade * custo_unit) from proposta_itens where proposta_id = p_prop and not recorrente), 0)
  where id = p_prop;
end $$;

create or replace function proposta_criar(p_op uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare o oportunidades; v_prop uuid; v_versao int; v_vidas int; v_unis uuid[];
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  select * into o from oportunidades where id = p_op;
  if o.etapa in ('ganho', 'perdido') then raise exception 'Negócio encerrado'; end if;
  if not exists (select 1 from tabelas_mensalidade where vigente) then raise exception 'Nenhuma tabela de mensalidade vigente. Configure no catálogo.'; end if;
  select coalesce(max(versao), 0) + 1 into v_versao from propostas where oportunidade_id = p_op;
  select coalesce(array_agg(id), '{}'), coalesce(sum(trabalhadores), 0) into v_unis, v_vidas from unidades where cliente_id = o.organizacao_id and ativo;
  v_vidas := coalesce(nullif(v_vidas, 0), o.vidas_estimadas, 0);
  insert into propostas (oportunidade_id, versao, vidas, unidades_cobertas, tabela_snapshot, validade, criado_por,
    premissas)
  values (p_op, v_versao, v_vidas, v_unis, interno.snapshot_tabela(), current_date + 15, auth.uid(),
    'Contrato de 12 meses com renovação automática e reajuste anual pelo IPCA. Valores válidos para o nº de vidas e as unidades informadas.')
  returning id into v_prop;
  insert into proposta_itens (proposta_id, servico_id, descricao, categoria, recorrente, quantidade, preco_unit, custo_unit, executor, emissor_fiscal, ordem)
  select v_prop, s.id, s.nome, s.categoria, s.categoria in ('gestao', 'incluido'), 1, case when s.categoria = 'gestao' then 0 else s.preco end, s.custo, s.executor, s.emissor_fiscal,
    case s.categoria when 'gestao' then 0 when 'implantacao' then 1 else 2 end
  from servicos s where s.ativo and s.categoria in ('gestao', 'implantacao', 'incluido');
  perform interno.recalcular_proposta(v_prop);
  perform interno.atividade(p_op, o.organizacao_id, 'Proposta v' || v_versao || ' criada');
  return v_prop;
end $$;

create or replace function interno.proposta_editavel(p_prop uuid) returns propostas
language plpgsql security definer set search_path = public as $$
declare pr propostas;
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  select * into pr from propostas where id = p_prop for update;
  if pr.status <> 'rascunho' then raise exception 'Proposta enviada não pode ser alterada. Crie uma nova versão.'; end if;
  return pr;
end $$;

create or replace function proposta_definir(p_prop uuid, p_vidas int, p_unidades uuid[], p_premissas text, p_validade date) returns void
language plpgsql security definer set search_path = public as $$
declare pr propostas;
begin
  pr := interno.proposta_editavel(p_prop);
  if p_vidas is null or p_vidas < 1 then raise exception 'Informe o nº de vidas'; end if;
  update propostas set vidas = p_vidas, unidades_cobertas = coalesce(p_unidades, '{}'), premissas = p_premissas, validade = p_validade where id = p_prop;
  perform interno.recalcular_proposta(p_prop);
end $$;

create or replace function proposta_item_adicionar(p_prop uuid, p_servico uuid, p_quantidade numeric, p_preco numeric default null) returns void
language plpgsql security definer set search_path = public as $$
declare pr propostas; s servicos;
begin
  pr := interno.proposta_editavel(p_prop);
  select * into s from servicos where id = p_servico and ativo;
  if not found then raise exception 'Serviço inválido'; end if;
  if s.categoria in ('gestao', 'incluido', 'implantacao') then raise exception 'Este item já faz parte da proposta'; end if;
  if coalesce(p_quantidade, 0) <= 0 then raise exception 'Quantidade precisa ser maior que zero'; end if;
  insert into proposta_itens (proposta_id, servico_id, descricao, categoria, recorrente, quantidade, preco_unit, custo_unit, executor, emissor_fiscal, ordem)
  values (p_prop, s.id, s.nome, s.categoria, false, p_quantidade, coalesce(p_preco, s.preco), s.custo, s.executor, s.emissor_fiscal, 3);
  perform interno.recalcular_proposta(p_prop);
end $$;

create or replace function proposta_item_remover(p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_prop uuid; v_cat servico_categoria;
begin
  select proposta_id, categoria into v_prop, v_cat from proposta_itens where id = p_item;
  perform interno.proposta_editavel(v_prop);
  if v_cat in ('gestao', 'incluido', 'implantacao') then raise exception 'Este item é fixo da proposta'; end if;
  delete from proposta_itens where id = p_item;
  perform interno.recalcular_proposta(v_prop);
end $$;

create or replace function proposta_enviar(p_prop uuid, p_destinatarios text, p_validade date) returns void
language plpgsql security definer set search_path = public as $$
declare pr propostas; o oportunidades;
begin
  pr := interno.proposta_editavel(p_prop);
  if pr.vidas < 1 or pr.mensalidade <= 0 then raise exception 'Defina o nº de vidas antes de enviar'; end if;
  if coalesce(trim(p_destinatarios), '') = '' then raise exception 'Informe para quem a proposta foi enviada'; end if;
  if p_validade is null or p_validade < current_date then raise exception 'A validade precisa ser uma data futura'; end if;
  update propostas set status = 'substituida' where oportunidade_id = pr.oportunidade_id and status = 'enviada';
  update propostas set validade = p_validade, destinatarios = trim(p_destinatarios), enviada_em = now() where id = p_prop;
  update propostas set status = 'enviada' where id = p_prop;
  select * into o from oportunidades where id = pr.oportunidade_id;
  if o.etapa in ('novo_lead', 'qualificado', 'diagnostico') then
    update oportunidades set etapa = 'proposta_enviada', movimentada_em = now(),
      proxima_acao = 'Retorno da proposta v' || pr.versao, proxima_data = current_date + 3 where id = o.id;
    update indicacoes set expira_em = now() + interval '90 days' where oportunidade_id = o.id;
  end if;
  perform interno.atividade(o.id, o.organizacao_id, 'Proposta v' || pr.versao || ' enviada para ' || trim(p_destinatarios) || ', válida até ' || to_char(p_validade, 'DD/MM/YYYY'));
end $$;

create or replace function proposta_nova_versao(p_prop uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare pr propostas; v_nova uuid; v_versao int; o oportunidades;
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  select * into pr from propostas where id = p_prop;
  select * into o from oportunidades where id = pr.oportunidade_id;
  if o.etapa in ('ganho', 'perdido') then raise exception 'Negócio encerrado'; end if;
  if exists (select 1 from propostas where oportunidade_id = pr.oportunidade_id and status = 'rascunho') then raise exception 'Já existe uma versão em rascunho'; end if;
  select max(versao) + 1 into v_versao from propostas where oportunidade_id = pr.oportunidade_id;
  insert into propostas (oportunidade_id, versao, vidas, unidades_cobertas, tabela_snapshot, premissas, regra_reenquadramento, validade, criado_por)
  values (pr.oportunidade_id, v_versao, pr.vidas, pr.unidades_cobertas, interno.snapshot_tabela(), pr.premissas, pr.regra_reenquadramento, current_date + 15, auth.uid())
  returning id into v_nova;
  insert into proposta_itens (proposta_id, servico_id, descricao, categoria, recorrente, quantidade, preco_unit, custo_unit, executor, emissor_fiscal, ordem)
  select v_nova, servico_id, descricao, categoria, recorrente, quantidade, preco_unit, custo_unit, executor, emissor_fiscal, ordem from proposta_itens where proposta_id = p_prop;
  perform interno.recalcular_proposta(v_nova);
  perform interno.atividade(o.id, o.organizacao_id, 'Proposta v' || v_versao || ' criada a partir da v' || pr.versao);
  return v_nova;
end $$;

create or replace function proposta_decidir(p_prop uuid, p_aceita boolean, p_motivo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare pr propostas; o oportunidades;
begin
  if not eh_comercial() then raise exception 'Sem permissão'; end if;
  select * into pr from propostas where id = p_prop for update;
  if pr.status <> 'enviada' then raise exception 'Só uma proposta enviada pode ser aceita ou recusada'; end if;
  if pr.validade < current_date and p_aceita then raise exception 'Proposta vencida. Crie uma nova versão.'; end if;
  select * into o from oportunidades where id = pr.oportunidade_id for update;
  if p_aceita then
    update propostas set status = 'aceita', decidida_em = now() where id = p_prop;
    update propostas set status = 'substituida' where oportunidade_id = o.id and id <> p_prop and status in ('enviada', 'rascunho');
    update oportunidades set etapa = 'ganho', movimentada_em = now(), proxima_acao = 'Gerar contrato e implantação', proxima_data = current_date where id = o.id;
    update organizacoes set status_conta = 'cliente' where id = o.organizacao_id;
    perform interno.tarefa(o.organizacao_id, 'atribuir', 'Proposta aceita · ' || (select nome from organizacoes where id = o.organizacao_id),
      'v' || pr.versao || ' · gerar contrato e implantação a partir da proposta aceita', 'implantar', p_prop);
    perform interno.atividade(o.id, o.organizacao_id, 'Proposta v' || pr.versao || ' aceita');
  else
    if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo da recusa'; end if;
    update propostas set status = 'recusada', decidida_em = now(), motivo_recusa = trim(p_motivo) where id = p_prop;
    update oportunidades set etapa = 'negociacao', movimentada_em = now() where id = o.id and etapa = 'proposta_enviada';
    perform interno.atividade(o.id, o.organizacao_id, 'Proposta v' || pr.versao || ' recusada: ' || trim(p_motivo));
  end if;
  perform interno.audit(case when p_aceita then 'proposta_aceita' else 'proposta_recusada' end, 'propostas', p_prop);
end $$;

-- ---------------------------------------------------------------------
-- Parceiros
-- ---------------------------------------------------------------------
create or replace function parceiro_indicar(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_parc uuid; v_cnpj text := interno.so_digitos(p->>'cnpj'); v_ind uuid; v_op uuid; v_org uuid; v_nome_parc text;
begin
  select organizacao_id into v_parc from vinculos where usuario_id = auth.uid() and ativo and papel = 'parceiro_comercial' limit 1;
  if v_parc is null and eh_comercial() then v_parc := nullif(p->>'parceiro', '')::uuid; end if;
  if v_parc is null then raise exception 'Sem permissão para registrar indicações'; end if;
  if length(v_cnpj) <> 14 then raise exception 'CNPJ precisa ter 14 números'; end if;
  if coalesce(trim(p->>'empresa'), '') = '' then raise exception 'Informe o nome da empresa'; end if;
  -- quem registrou primeiro leva a comissão
  if exists (select 1 from vw_indicacoes where cnpj = v_cnpj and situacao in ('ativa', 'convertida')) then
    raise exception 'Esta empresa já foi indicada por um parceiro'; end if;
  select id into v_org from organizacoes where cnpj = v_cnpj;
  if v_org is not null and exists (select 1 from organizacoes where id = v_org and status_conta = 'cliente') then
    raise exception 'Esta empresa já é cliente da ISG'; end if;
  if v_org is not null and exists (select 1 from oportunidades where organizacao_id = v_org and etapa not in ('ganho', 'perdido', 'adiado')) then
    raise exception 'Esta empresa já está em negociação com a ISG'; end if;

  if v_org is null then
    insert into organizacoes (tipo, nome, cnpj, municipio, origem, status_conta)
    values ('cliente', trim(p->>'empresa'), v_cnpj, nullif(p->>'cidade', ''), 'parceiro', 'negociacao') returning id into v_org;
  else
    update organizacoes set status_conta = 'negociacao' where id = v_org;
  end if;
  select nome into v_nome_parc from organizacoes where id = v_parc;
  insert into oportunidades (organizacao_id, titulo, origem, canal, parceiro_id, necessidade, proxima_acao, proxima_data)
  values (v_org, 'Gestão de SST · ' || trim(p->>'empresa'), 'parceiro', 'indicação', v_parc, nullif(p->>'observacao', ''),
    'Primeiro contato com ' || coalesce(nullif(trim(p->>'contato_nome'), ''), 'a empresa'), current_date + 1)
  returning id into v_op;
  insert into indicacoes (parceiro_id, cnpj, empresa_nome, contato_nome, contato_telefone, cidade, observacao, oportunidade_id, registrada_por)
  values (v_parc, v_cnpj, trim(p->>'empresa'), nullif(trim(p->>'contato_nome'), ''), nullif(p->>'contato_telefone', ''), nullif(p->>'cidade', ''), nullif(p->>'observacao', ''), v_op, auth.uid())
  returning id into v_ind;
  perform interno.atividade(v_op, v_org, 'Indicação de ' || v_nome_parc || ' registrada');
  perform interno.tarefa(v_org, 'atribuir', 'Nova indicação · ' || v_nome_parc, trim(p->>'empresa') || ' · fazer o primeiro contato', 'lead', v_op);
  perform interno.audit('indicacao', 'indicacoes', v_ind);
  return v_ind;
end $$;

-- extrato do parceiro: só o que é dele, sem detalhes internos da negociação
create or replace function parceiro_extrato() returns table (
  indicacao_id uuid, empresa text, registrada_em timestamptz, situacao text, etapa text, mensalidade numeric, comissao_mensal numeric, expira_em timestamptz)
language sql stable security definer set search_path = public as $$
  select i.id, i.empresa_nome, i.registrada_em, i.situacao,
    case i.etapa when 'novo_lead' then 'Primeiro contato' when 'qualificado' then 'Em conversa' when 'diagnostico' then 'Diagnóstico'
      when 'proposta_enviada' then 'Proposta enviada' when 'negociacao' then 'Negociação' when 'ganho' then 'Cliente'
      when 'perdido' then 'Não fechou' when 'adiado' then 'Adiado' end,
    pa.mensalidade, round(coalesce(pa.mensalidade_gestao, 0) * 0.05, 2), i.expira_em
  from vw_indicacoes i
  left join lateral (
    select p.mensalidade, (select sum(quantidade * preco_unit) from proposta_itens where proposta_id = p.id and categoria = 'gestao') as mensalidade_gestao
    from propostas p where p.oportunidade_id = i.oportunidade_id and p.status = 'aceita' limit 1) pa on true
  where i.parceiro_id in (select orgs_parceiro()) or (eh_interno() and i.parceiro_id is not null)
  order by i.registrada_em desc;
$$;

-- ---------------------------------------------------------------------
-- Bloco A · log de acesso a dados sensíveis (quem abriu o quê)
-- ---------------------------------------------------------------------
create or replace function registrar_acesso(p_tabela text, p_id uuid, p_detalhe jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into audit_log (usuario_id, acao, tabela, registro_id, detalhe) values (auth.uid(), 'acesso', p_tabela, p_id, p_detalhe);
$$;

-- ---------------------------------------------------------------------
-- Execução
-- ---------------------------------------------------------------------
do $$
declare fn text;
begin
  foreach fn in array array[
    'eh_comercial()', 'eh_interno()', 'comercial_novo_lead(jsonb)', 'comercial_mover(uuid,etapa_funil,jsonb)', 'comercial_proxima_acao(uuid,text,date)',
    'comercial_registrar(uuid,text,text)', 'comercial_diagnostico(uuid,jsonb)', 'proposta_criar(uuid)', 'proposta_definir(uuid,integer,uuid[],text,date)',
    'proposta_item_adicionar(uuid,uuid,numeric,numeric)', 'proposta_item_remover(uuid)', 'proposta_enviar(uuid,text,date)', 'proposta_nova_versao(uuid)',
    'proposta_decidir(uuid,boolean,text)', 'parceiro_indicar(jsonb)', 'parceiro_extrato()', 'registrar_acesso(text,uuid,jsonb)']
  loop
    execute format('revoke all on function %s from public', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;

-- operação também cadastra fornecedores executores
create policy org_ope_forn on organizacoes for insert to authenticated with check (eh_isg() and tipo = 'fornecedor');
create policy org_ope_forn_upd on organizacoes for update to authenticated using (eh_isg() and tipo = 'fornecedor') with check (eh_isg() and tipo = 'fornecedor');
