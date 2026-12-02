-- Operação completa: contrato e implantação, ISG admitindo pelo RH, periódicos e desligamentos,
-- documentos com validade e financeiro (fatura mensal única e comissões).

-- ---------------------------------------------------------------------
-- Quem é quem no financeiro
-- ---------------------------------------------------------------------
create or replace function eh_financeiro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel in ('isg_admin', 'isg_financeiro'));
$$;
create or replace function eh_fin_cliente(p_cliente uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and organizacao_id = p_cliente
                 and papel in ('cliente_dono', 'cliente_financeiro'));
$$;

-- ---------------------------------------------------------------------
-- 1. Contrato e implantação
-- ---------------------------------------------------------------------
create table if not exists contratos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  cliente_id uuid not null references organizacoes (id),
  proposta_id uuid references propostas (id),
  inicio date not null,
  vigencia_meses smallint not null default 12 check (vigencia_meses between 1 and 60),
  mensalidade numeric(12, 2) not null check (mensalidade >= 0),
  vidas integer,
  dia_vencimento smallint not null default 10 check (dia_vencimento between 1 and 28),
  status text not null default 'implantacao' check (status in ('implantacao', 'ativo', 'encerrado')),
  assinado_em date,
  riscos_revisados boolean not null default false,
  observacoes text,
  implantado_em timestamptz,
  criado_por uuid references auth.users (id),
  criado_em timestamptz not null default now()
);
create unique index if not exists um_contrato_vigente on contratos (cliente_id) where status <> 'encerrado';
alter table contratos enable row level security;
create policy contr_ler on contratos for select to authenticated using (eh_interno() or eh_membro_cliente(cliente_id) or eh_fin_cliente(cliente_id));

create or replace function isg_criar_contrato(p_prop uuid, p_inicio date, p_dia smallint, p_vigencia smallint) returns uuid
language plpgsql security definer set search_path = public as $$
declare pr propostas; v_cli uuid; v_id uuid; v_num bigint;
begin
  if not (eh_isg() or eh_comercial()) then raise exception 'Sem permissão para criar contrato'; end if;
  select * into pr from propostas where id = p_prop;
  if not found or pr.status <> 'aceita' then raise exception 'O contrato nasce de uma proposta aceita'; end if;
  select organizacao_id into v_cli from oportunidades where id = pr.oportunidade_id;
  if exists (select 1 from contratos where cliente_id = v_cli and status <> 'encerrado') then raise exception 'Este cliente já tem contrato vigente'; end if;
  if p_inicio is null then raise exception 'Informe a data de início'; end if;
  insert into contratos (cliente_id, proposta_id, inicio, vigencia_meses, mensalidade, vidas, dia_vencimento, criado_por)
  values (v_cli, pr.id, p_inicio, coalesce(p_vigencia, 12), pr.mensalidade, pr.vidas, coalesce(p_dia, 10), auth.uid())
  returning id, numero into v_id, v_num;
  update organizacoes set status_conta = 'cliente' where id = v_cli;
  perform interno.fechar_tarefas(p_prop, 'implantar');
  perform interno.tarefa(v_cli, 'atribuir', 'Implantação · ' || (select coalesce(nome_fantasia, nome) from organizacoes where id = v_cli),
    'Contrato ' || v_num || ' · unidades, funções, funcionários e clínica', 'implantacao', v_id);
  perform interno.audit('criar_contrato', 'contratos', v_id);
  return v_id;
end $$;

create or replace function isg_atualizar_contrato(p_contrato uuid, p_dados jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (eh_isg() or eh_financeiro()) then raise exception 'Sem permissão'; end if;
  update contratos set
    dia_vencimento = coalesce((p_dados->>'dia_vencimento')::smallint, dia_vencimento),
    assinado_em = case when p_dados ? 'assinado_em' then nullif(p_dados->>'assinado_em', '')::date else assinado_em end,
    riscos_revisados = coalesce((p_dados->>'riscos_revisados')::boolean, riscos_revisados),
    observacoes = case when p_dados ? 'observacoes' then nullif(trim(p_dados->>'observacoes'), '') else observacoes end
  where id = p_contrato;
  if not found then raise exception 'Contrato não encontrado'; end if;
  perform interno.audit('atualizar_contrato', 'contratos', p_contrato, p_dados);
end $$;

create or replace function isg_concluir_implantacao(p_contrato uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c contratos;
begin
  if not eh_isg() then raise exception 'Sem permissão'; end if;
  select * into c from contratos where id = p_contrato for update;
  if not found then raise exception 'Contrato não encontrado'; end if;
  if c.status <> 'implantacao' then raise exception 'Esta implantação já foi concluída'; end if;
  if not exists (select 1 from unidades where cliente_id = c.cliente_id and ativo) then raise exception 'Cadastre ao menos uma unidade'; end if;
  if not exists (select 1 from funcoes where cliente_id = c.cliente_id and ativo) then raise exception 'Cadastre ao menos uma função'; end if;
  if not exists (select 1 from atribuicoes where cliente_id = c.cliente_id and ativo) then raise exception 'Escolha a clínica que atende este cliente'; end if;
  update contratos set status = 'ativo', implantado_em = now() where id = c.id;
  perform interno.fechar_tarefas(c.id, 'implantacao');
  perform interno.audit('concluir_implantacao', 'contratos', c.id);
end $$;

-- Funcionários que já trabalham no cliente, vindos de planilha
create or replace function isg_importar_trabalhadores(p_cliente uuid, p_linhas jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l jsonb; i int := 0; v_cpf text; v_func uuid; v_uni uuid; v_trab uuid; v_adm date; v_aso date; criados int := 0; erros jsonb := '[]';
  v_unica uuid;
begin
  if not eh_isg() then raise exception 'Só a ISG importa funcionários'; end if;
  if jsonb_typeof(p_linhas) <> 'array' then raise exception 'Lista inválida'; end if;
  select case when count(*) = 1 then min(id::text)::uuid end into v_unica from unidades where cliente_id = p_cliente and ativo;
  for l in select * from jsonb_array_elements(p_linhas) loop
    i := i + 1;
    begin
      v_cpf := interno.so_digitos(l->>'cpf');
      if coalesce(trim(l->>'nome'), '') = '' then raise exception 'sem nome'; end if;
      if length(v_cpf) <> 11 then raise exception 'CPF precisa ter 11 números'; end if;
      if exists (select 1 from trabalhadores where cliente_id = p_cliente and cpf = v_cpf) then raise exception 'CPF já cadastrado'; end if;
      select id into v_func from funcoes where cliente_id = p_cliente and ativo and lower(nome) = lower(trim(l->>'funcao')) limit 1;
      if v_func is null then raise exception 'função "%" não existe neste cliente', coalesce(l->>'funcao', ''); end if;
      v_uni := null;
      if coalesce(trim(l->>'unidade'), '') <> '' then
        select id into v_uni from unidades where cliente_id = p_cliente and ativo and lower(nome) = lower(trim(l->>'unidade')) limit 1;
        if v_uni is null then raise exception 'unidade "%" não existe', l->>'unidade'; end if;
      else v_uni := v_unica; end if;
      v_adm := nullif(l->>'admissao', '')::date;
      v_aso := nullif(l->>'ultimo_aso', '')::date;
      if v_aso > current_date then raise exception 'data do último ASO no futuro'; end if;
      insert into trabalhadores (cliente_id, nome, cpf, celular, status, admissao)
      values (p_cliente, trim(l->>'nome'), v_cpf, nullif(trim(l->>'celular'), ''), 'ativo', v_adm) returning id into v_trab;
      insert into historico_funcao (cliente_id, trabalhador_id, funcao_id, unidade_id, inicio)
      values (p_cliente, v_trab, v_func, v_uni, coalesce(v_adm, current_date));
      if v_aso is not null then
        insert into asos (cliente_id, trabalhador_id, tipo, data_exame, medico_nome, crm, conclusao, conferido, criado_por)
        values (p_cliente, v_trab, 'Histórico importado', v_aso, 'Informado na planilha', '—', 'apto', true, auth.uid());
      end if;
      criados := criados + 1;
    exception when others then
      erros := erros || jsonb_build_object('linha', i, 'nome', l->>'nome', 'motivo', sqlerrm);
    end;
  end loop;
  perform interno.audit('importar_trabalhadores', 'organizacoes', p_cliente, jsonb_build_object('criados', criados, 'erros', jsonb_array_length(erros)));
  return jsonb_build_object('criados', criados, 'erros', erros);
end $$;

-- ---------------------------------------------------------------------
-- 2. A ISG admite em nome do RH (pedido que chegou por WhatsApp, e-mail…)
-- ---------------------------------------------------------------------
create or replace function isg_admitir(p_cliente uuid, p_nome text, p_cpf text, p_celular text, p_unidade uuid, p_funcao uuid, p_inicio date, p_canal text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if not eh_isg() then raise exception 'Só a ISG lança admissão em nome do RH'; end if;
  if coalesce(trim(p_canal), '') = '' then raise exception 'Informe como o RH pediu'; end if;
  r := rh_admitir(p_cliente, p_nome, p_cpf, p_celular, p_unidade, p_funcao, p_inicio);
  perform interno.log((r->>'pedido_id')::uuid, 'Pedido feito pelo RH por ' || trim(p_canal) || ' e lançado pela ISG');
  return r;
end $$;

-- ---------------------------------------------------------------------
-- 3. Periódicos, retorno e desligamento
-- ---------------------------------------------------------------------
create or replace function interno.pedir_exame(p_trab uuid, p_tipo pedido_tipo, p_dados jsonb, p_quem text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t trabalhadores; v_ped uuid; v_rot text;
begin
  select * into t from trabalhadores where id = p_trab for update;
  if not found then raise exception 'Funcionário não encontrado'; end if;
  if exists (select 1 from pedidos where trabalhador_id = p_trab and etapa not in ('concluido', 'inapto')) then
    raise exception '% já tem um pedido em andamento', t.nome; end if;
  if p_tipo = 'periodico' and t.status <> 'ativo' then raise exception '% não está ativo', t.nome; end if;
  if p_tipo = 'desligamento' and t.status not in ('ativo', 'afastado') then raise exception '% não está ativo', t.nome; end if;
  if p_tipo = 'retorno' and t.status <> 'afastado' then raise exception '% não está afastado', t.nome; end if;
  insert into pedidos (cliente_id, tipo, trabalhador_id, etapa, dados, criado_por)
  values (t.cliente_id, p_tipo, t.id, 'validacao', coalesce(p_dados, '{}'), auth.uid()) returning id into v_ped;
  v_rot := case p_tipo when 'periodico' then 'Exame periódico' when 'desligamento' then 'Desligamento' when 'retorno' then 'Retorno ao trabalho' else initcap(p_tipo::text) end;
  perform interno.log(v_ped, v_rot || ' pedido por ' || p_quem);
  perform interno.tarefa(t.cliente_id, 'atribuir', v_rot || ' · ' || t.nome,
    (select coalesce(nome_fantasia, nome) from organizacoes where id = t.cliente_id) || ' · gerar a OS para a clínica', 'gerar_os', v_ped);
  perform interno.audit('pedir_' || p_tipo::text, 'pedidos', v_ped);
  return v_ped;
end $$;

create or replace function isg_pedir_exame(p_trab uuid, p_tipo pedido_tipo) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not eh_isg() then raise exception 'Sem permissão'; end if;
  if p_tipo not in ('periodico', 'retorno', 'desligamento') then raise exception 'Tipo de pedido não suportado aqui'; end if;
  return interno.pedir_exame(p_trab, p_tipo, null, 'ISG');
end $$;

create or replace function rh_pedir_desligamento(p_trab uuid, p_data date, p_motivo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_cli uuid;
begin
  select cliente_id into v_cli from trabalhadores where id = p_trab;
  if v_cli is null or not eh_rh_cliente(v_cli) then raise exception 'Sem permissão'; end if;
  if p_data is null then raise exception 'Informe a data do desligamento'; end if;
  return interno.pedir_exame(p_trab, 'desligamento', jsonb_build_object('data', p_data, 'motivo', nullif(trim(p_motivo), '')),
    case when eh_isg() then 'ISG' else 'RH' end);
end $$;

-- ao concluir o desligamento, fecha a função atual
create or replace function interno.fechar_funcao_desligado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'desligado' and old.status is distinct from 'desligado' then
    update historico_funcao set fim = greatest(inicio, current_date) where trabalhador_id = new.id and fim is null;
  end if;
  return new;
end $$;
drop trigger if exists fechar_funcao_desligado on trabalhadores;
create trigger fechar_funcao_desligado after update of status on trabalhadores for each row execute function interno.fechar_funcao_desligado();

-- vencimentos de ASO (RLS das tabelas de baixo vale aqui)
create or replace view vw_vencimentos with (security_invoker = true) as
select v.*, (select coalesce(o.nome_fantasia, o.nome) from organizacoes o where o.id = v.cliente_id) as cliente_nome,
  exists (select 1 from pedidos p where p.trabalhador_id = v.id and p.etapa not in ('concluido', 'inapto')) as pedido_aberto
from vw_trabalhadores v where v.status = 'ativo';

-- ---------------------------------------------------------------------
-- 4. Documentos com validade (PGR, PCMSO, laudos)
-- ---------------------------------------------------------------------
create table if not exists documentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references organizacoes (id),
  unidade_id uuid references unidades (id),
  tipo text not null check (tipo in ('PGR', 'PCMSO', 'LTCAT', 'Laudo de insalubridade', 'Laudo de periculosidade', 'AET', 'Relatório anual do PCMSO', 'Outro')),
  titulo text not null,
  emissao date,
  validade date,
  responsavel text,
  arquivo_path text,
  substituido boolean not null default false,
  criado_por uuid references auth.users (id),
  criado_em timestamptz not null default now()
);
alter table documentos enable row level security;
create policy doc_ler on documentos for select to authenticated using (eh_isg() or eh_membro_cliente(cliente_id));

create or replace function isg_registrar_documento(p_cliente uuid, p_unidade uuid, p_tipo text, p_titulo text, p_emissao date, p_validade date,
  p_responsavel text, p_arquivo text, p_substitui uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not eh_isg() then raise exception 'Só a ISG registra documentos'; end if;
  if coalesce(trim(p_titulo), '') = '' then raise exception 'Dê um título ao documento'; end if;
  if p_validade is not null and p_emissao is not null and p_validade < p_emissao then raise exception 'A validade não pode ser antes da emissão'; end if;
  insert into documentos (cliente_id, unidade_id, tipo, titulo, emissao, validade, responsavel, arquivo_path, criado_por)
  values (p_cliente, p_unidade, p_tipo, trim(p_titulo), p_emissao, p_validade, nullif(trim(p_responsavel), ''), p_arquivo, auth.uid()) returning id into v;
  if p_substitui is not null then update documentos set substituido = true where id = p_substitui and cliente_id = p_cliente; end if;
  perform interno.audit('registrar_documento', 'documentos', v);
  return v;
end $$;

create or replace function pode_baixar_documento(p_doc uuid) returns text
language sql stable security definer set search_path = public as $$
  select arquivo_path from documentos where id = p_doc and (eh_isg() or eh_membro_cliente(cliente_id));
$$;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false) on conflict (id) do nothing;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. Financeiro: fatura mensal única e comissões
-- ---------------------------------------------------------------------
create table if not exists faturas (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  cliente_id uuid not null references organizacoes (id),
  contrato_id uuid not null references contratos (id),
  competencia date not null check (extract(day from competencia) = 1),
  vencimento date not null,
  valor_total numeric(12, 2) not null default 0,
  status text not null default 'aberta' check (status in ('aberta', 'paga', 'cancelada')),
  paga_em date,
  observacao text,
  criado_em timestamptz not null default now()
);
create unique index if not exists uma_fatura_por_mes on faturas (contrato_id, competencia) where status <> 'cancelada';
create table if not exists fatura_itens (
  id uuid primary key default gen_random_uuid(),
  fatura_id uuid not null references faturas (id) on delete cascade,
  cliente_id uuid not null references organizacoes (id),
  descricao text not null,
  categoria text not null check (categoria in ('mensalidade', 'exame', 'documento', 'outro')),
  quantidade numeric(12, 2) not null default 1,
  valor_unit numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  os_id uuid references ordens_servico (id)
);
create unique index if not exists os_cobrada_uma_vez on fatura_itens (os_id) where os_id is not null;
alter table faturas enable row level security;
alter table fatura_itens enable row level security;
create policy fat_ler on faturas for select to authenticated using (eh_financeiro() or eh_isg() or eh_fin_cliente(cliente_id));
create policy fatit_ler on fatura_itens for select to authenticated using (eh_financeiro() or eh_isg() or eh_fin_cliente(cliente_id));

create or replace function interno.preco_exame(p_exame text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select preco from servicos where codigo = case
    when p_exame ilike 'exame cl%nico%' then 'ASO'
    when p_exame ilike '%audiometria%' then 'AUDIO'
    else 'LAB' end), 0);
$$;

create or replace function isg_gerar_faturas(p_competencia date) returns integer
language plpgsql security definer set search_path = public as $$
declare c contratos; comp date := date_trunc('month', p_competencia)::date; fim date; v_fat uuid; v_n int := 0; o record; v_val numeric;
begin
  if not eh_financeiro() then raise exception 'Só o financeiro da ISG gera faturas'; end if;
  fim := (comp + interval '1 month - 1 day')::date;
  for c in select * from contratos where status in ('implantacao', 'ativo') and inicio <= fim loop
    if exists (select 1 from faturas where contrato_id = c.id and competencia = comp and status <> 'cancelada') then continue; end if;
    insert into faturas (cliente_id, contrato_id, competencia, vencimento)
    values (c.cliente_id, c.id, comp, (comp + interval '1 month')::date + (c.dia_vencimento - 1)) returning id into v_fat;
    insert into fatura_itens (fatura_id, cliente_id, descricao, categoria, quantidade, valor_unit, total)
    values (v_fat, c.cliente_id, 'Gestão de SST · mensalidade ' || to_char(comp, 'MM/YYYY'), 'mensalidade', 1, c.mensalidade, c.mensalidade);
    -- exames conferidos no mês e ainda não cobrados
    for o in
      select os.id, os.aso_tipo, t.nome, array_agg(e.exame) exames
      from ordens_servico os join asos a on a.os_id = os.id join trabalhadores t on t.id = os.trabalhador_id
      left join os_exames e on e.os_id = os.id
      where os.cliente_id = c.cliente_id and os.status = 'conferida' and a.data_exame <= fim
        and not exists (select 1 from fatura_itens fi join faturas f on f.id = fi.fatura_id where fi.os_id = os.id and f.status <> 'cancelada')
      group by os.id, os.aso_tipo, t.nome
    loop
      select coalesce(sum(interno.preco_exame(x)), interno.preco_exame('Exame clínico')) into v_val from unnest(o.exames) x where x is not null;
      insert into fatura_itens (fatura_id, cliente_id, descricao, categoria, quantidade, valor_unit, total, os_id)
      values (v_fat, c.cliente_id, 'ASO ' || lower(coalesce(o.aso_tipo, '')) || ' · ' || o.nome || coalesce(' (' || nullif(array_to_string(o.exames, ', '), '') || ')', ''),
        'exame', 1, v_val, v_val, o.id);
    end loop;
    update faturas set valor_total = (select coalesce(sum(total), 0) from fatura_itens where fatura_id = v_fat) where id = v_fat;
    v_n := v_n + 1;
  end loop;
  perform interno.audit('gerar_faturas', 'faturas', null, jsonb_build_object('competencia', comp, 'geradas', v_n));
  return v_n;
end $$;

create or replace function isg_fatura_item(p_fatura uuid, p_descricao text, p_valor numeric, p_quantidade numeric) returns void
language plpgsql security definer set search_path = public as $$
declare f faturas;
begin
  if not eh_financeiro() then raise exception 'Sem permissão'; end if;
  select * into f from faturas where id = p_fatura for update;
  if f.status <> 'aberta' then raise exception 'Só fatura em aberto recebe itens'; end if;
  if coalesce(trim(p_descricao), '') = '' then raise exception 'Descreva o item'; end if;
  insert into fatura_itens (fatura_id, cliente_id, descricao, categoria, quantidade, valor_unit, total)
  values (f.id, f.cliente_id, trim(p_descricao), 'outro', coalesce(p_quantidade, 1), p_valor, round(coalesce(p_quantidade, 1) * p_valor, 2));
  update faturas set valor_total = (select coalesce(sum(total), 0) from fatura_itens where fatura_id = f.id) where id = f.id;
end $$;

create or replace function isg_fatura_status(p_fatura uuid, p_status text, p_data date) returns void
language plpgsql security definer set search_path = public as $$
declare f faturas;
begin
  if not eh_financeiro() then raise exception 'Sem permissão'; end if;
  select * into f from faturas where id = p_fatura for update;
  if not found then raise exception 'Fatura não encontrada'; end if;
  if p_status = 'paga' then
    if f.status <> 'aberta' then raise exception 'Só fatura em aberto pode ser marcada como paga'; end if;
    update faturas set status = 'paga', paga_em = coalesce(p_data, current_date) where id = f.id;
  elsif p_status = 'aberta' then
    if f.status <> 'paga' then raise exception 'Só fatura paga pode voltar para em aberto'; end if;
    update faturas set status = 'aberta', paga_em = null where id = f.id;
  elsif p_status = 'cancelada' then
    if f.status = 'paga' then raise exception 'Fatura paga não pode ser cancelada; volte para em aberto antes'; end if;
    update faturas set status = 'cancelada' where id = f.id;
  else raise exception 'Situação inválida'; end if;
  perform interno.audit('fatura_' || p_status, 'faturas', f.id);
end $$;

-- comissão de 5% sobre a mensalidade de gestão das faturas pagas de clientes indicados
create or replace function comissoes(p_competencia date) returns table (
  parceiro_id uuid, parceiro text, cliente text, fatura_numero bigint, competencia date, paga_em date, base numeric, comissao numeric)
language sql stable security definer set search_path = public as $$
  select pa.id, pa.nome, coalesce(cl.nome_fantasia, cl.nome), f.numero, f.competencia, f.paga_em, fi.total, round(fi.total * 0.05, 2)
  from faturas f
  join fatura_itens fi on fi.fatura_id = f.id and fi.categoria = 'mensalidade'
  join organizacoes cl on cl.id = f.cliente_id
  join oportunidades op on op.organizacao_id = f.cliente_id and op.etapa = 'ganho'
  join indicacoes i on i.oportunidade_id = op.id
  join organizacoes pa on pa.id = i.parceiro_id
  where f.status = 'paga' and (p_competencia is null or f.competencia = date_trunc('month', p_competencia)::date)
    and (eh_financeiro() or pa.id in (select orgs_parceiro()))
  order by pa.nome, f.competencia;
$$;

-- ---------------------------------------------------------------------
-- Permissões das funções novas
-- ---------------------------------------------------------------------
do $$
declare fn text;
begin
  foreach fn in array array['eh_financeiro()', 'eh_fin_cliente(uuid)',
    'isg_criar_contrato(uuid,date,smallint,smallint)', 'isg_atualizar_contrato(uuid,jsonb)', 'isg_concluir_implantacao(uuid)',
    'isg_importar_trabalhadores(uuid,jsonb)', 'isg_admitir(uuid,text,text,text,uuid,uuid,date,text)',
    'isg_pedir_exame(uuid,pedido_tipo)', 'rh_pedir_desligamento(uuid,date,text)',
    'isg_registrar_documento(uuid,uuid,text,text,date,date,text,text,uuid)', 'pode_baixar_documento(uuid)',
    'isg_gerar_faturas(date)', 'isg_fatura_item(uuid,text,numeric,numeric)', 'isg_fatura_status(uuid,text,date)', 'comissoes(date)']
  loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from public, anon', fn);
    else
      execute format('revoke all on function %s from public', fn);
    end if;
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
revoke all on function interno.pedir_exame(uuid, pedido_tipo, jsonb, text) from public;
revoke all on function interno.preco_exame(text) from public;
grant select on contratos, documentos, faturas, fatura_itens, vw_vencimentos to authenticated;
