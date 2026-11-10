-- =====================================================================
-- Permissões (RLS): o isolamento entre empresas é regra do banco.
--   Nível 1 · ISG: vê tudo, exceto o texto restrito do médico.
--   Nível 2 · Fornecedor: só clientes atribuídos; profissional só as próprias OS.
--   Nível 3 · Cliente: só a própria empresa; nunca dado clínico.
-- Escritas do fluxo passam pelas funções da migração seguinte.
-- =====================================================================

create or replace function eh_isg() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and papel = 'isg_admin' and ativo);
$$;

create or replace function orgs_do_usuario(p_papeis papel[] default null) returns setof uuid
language sql stable security definer set search_path = public as $$
  select organizacao_id from vinculos
  where usuario_id = auth.uid() and ativo and (p_papeis is null or papel = any (p_papeis));
$$;

create or replace function eh_membro_cliente(p_cliente uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo
                 and organizacao_id = p_cliente and papel in ('cliente_dono', 'cliente_rh'));
$$;

create or replace function eh_rh_cliente(p_cliente uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_isg() or eh_membro_cliente(p_cliente);
$$;

-- fornecedor do usuário atende este cliente?
create or replace function fornecedor_atende(p_cliente uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from atribuicoes a join vinculos v on v.organizacao_id = a.fornecedor_id
    where a.cliente_id = p_cliente and a.ativo and v.usuario_id = auth.uid() and v.ativo
      and v.papel in ('fornecedor_gestor', 'medico', 'tecnico'));
$$;

create or replace function eh_gestor_fornecedor(p_fornecedor uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo
                 and organizacao_id = p_fornecedor and papel = 'fornecedor_gestor');
$$;

create or replace function pode_ver_cliente(p_cliente uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_isg() or eh_membro_cliente(p_cliente) or fornecedor_atende(p_cliente);
$$;

-- fornecedor vê só trabalhadores que têm OS com ele (minimização de dados)
create or replace function fornecedor_ve_trabalhador(p_trab uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from ordens_servico o join vinculos v on v.organizacao_id = o.fornecedor_id
    where o.trabalhador_id = p_trab and v.usuario_id = auth.uid() and v.ativo
      and (v.papel = 'fornecedor_gestor' or o.profissional_id = auth.uid()));
$$;

create or replace function pode_ver_os(p_os uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from ordens_servico o
    where o.id = p_os and (
      eh_isg() or eh_membro_cliente(o.cliente_id) or o.profissional_id = auth.uid()
      or eh_gestor_fornecedor(o.fornecedor_id)));
$$;

-- ativa RLS em tudo
do $$
declare t text;
begin
  foreach t in array array['organizacoes','perfis','vinculos','atribuicoes','treinamentos','funcoes_modelo','modelo_riscos',
    'modelo_exames','modelo_treinamentos','modelo_epis','unidades','funcoes','funcao_riscos','funcao_exames','funcao_treinamentos',
    'funcao_epis','trabalhadores','historico_funcao','treinamentos_realizados','pedidos','pedido_log','ordens_servico','os_exames',
    'asos','aso_observacao_restrita','eventos_esocial','tarefas','tokens_acesso','audit_log']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- organizações
create policy org_ler on organizacoes for select to authenticated using (
  eh_isg() or id in (select orgs_do_usuario()) or (tipo = 'cliente' and fornecedor_atende(id)));
create policy org_isg on organizacoes for all to authenticated using (eh_isg()) with check (eh_isg());

-- perfis e vínculos
create policy perfil_ler on perfis for select to authenticated using (
  id = auth.uid() or eh_isg()
  or id in (select v.usuario_id from vinculos v where v.organizacao_id in (select orgs_do_usuario())));
create policy perfil_proprio on perfis for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy perfil_isg on perfis for all to authenticated using (eh_isg()) with check (eh_isg());
create policy vinc_ler on vinculos for select to authenticated using (
  usuario_id = auth.uid() or eh_isg() or eh_gestor_fornecedor(organizacao_id) or eh_membro_cliente(organizacao_id));
create policy vinc_isg on vinculos for all to authenticated using (eh_isg()) with check (eh_isg());
create policy atrib_ler on atribuicoes for select to authenticated using (
  eh_isg() or fornecedor_id in (select orgs_do_usuario()) or eh_membro_cliente(cliente_id));
create policy atrib_isg on atribuicoes for all to authenticated using (eh_isg()) with check (eh_isg());

-- catálogo: todos leem, só a ISG altera
do $$
declare t text;
begin
  foreach t in array array['treinamentos','funcoes_modelo','modelo_riscos','modelo_exames','modelo_treinamentos','modelo_epis']
  loop
    execute format('create policy cat_ler on %I for select to authenticated using (true)', t);
    execute format('create policy cat_isg on %I for all to authenticated using (eh_isg()) with check (eh_isg())', t);
  end loop;
end $$;

-- estrutura do cliente: quem pode ver o cliente lê; só a ISG altera
do $$
declare t text;
begin
  foreach t in array array['unidades','funcoes','funcao_riscos','funcao_exames','funcao_treinamentos','funcao_epis']
  loop
    execute format('create policy est_ler on %I for select to authenticated using (pode_ver_cliente(cliente_id))', t);
    execute format('create policy est_isg on %I for all to authenticated using (eh_isg()) with check (eh_isg())', t);
  end loop;
end $$;

-- trabalhadores e históricos
create policy trab_ler on trabalhadores for select to authenticated using (
  eh_isg() or eh_membro_cliente(cliente_id) or fornecedor_ve_trabalhador(id));
create policy trab_isg on trabalhadores for all to authenticated using (eh_isg()) with check (eh_isg());
create policy hist_ler on historico_funcao for select to authenticated using (
  eh_isg() or eh_membro_cliente(cliente_id) or fornecedor_ve_trabalhador(trabalhador_id));
create policy trein_ler on treinamentos_realizados for select to authenticated using (eh_isg() or eh_membro_cliente(cliente_id));

-- pedidos: ISG e o próprio cliente
create policy ped_ler on pedidos for select to authenticated using (eh_isg() or eh_membro_cliente(cliente_id));
create policy pedlog_ler on pedido_log for select to authenticated using (eh_isg() or eh_membro_cliente(cliente_id));

-- ordens de serviço
create policy os_ler on ordens_servico for select to authenticated using (
  eh_isg() or eh_membro_cliente(cliente_id) or profissional_id = auth.uid() or eh_gestor_fornecedor(fornecedor_id));
create policy osex_ler on os_exames for select to authenticated using (pode_ver_os(os_id));

-- ASO: sem resultado de exame; o cliente vê só a conclusão
create policy aso_ler on asos for select to authenticated using (
  eh_isg() or eh_membro_cliente(cliente_id) or (os_id is not null and pode_ver_os(os_id) and not eh_membro_cliente(cliente_id)));
create policy asoobs_ler on aso_observacao_restrita for select to authenticated using (eh_isg() or criado_por = auth.uid());

-- eSocial, tarefas e auditoria: só a ISG
create policy ev_ler on eventos_esocial for select to authenticated using (eh_isg());
create policy tar_ler on tarefas for select to authenticated using (eh_isg());
create policy aud_ler on audit_log for select to authenticated using (eh_isg());
-- tokens_acesso: nenhuma política = ninguém lê pela API
