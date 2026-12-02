-- Usuários e acessos: a ISG (gestão geral) cria logins da equipe, do RH do cliente, das clínicas e dos parceiros.
-- A conta de login é criada pelo servidor (Auth); aqui ficam o perfil e o vínculo, com as regras de quem pode o quê.

create or replace function eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where usuario_id = auth.uid() and ativo and papel = 'isg_admin');
$$;

-- Procura um login pelo e-mail (só a gestão geral)
create or replace function admin_usuario_por_email(p_email text) returns uuid
language plpgsql stable security definer set search_path = public, auth as $$
declare v uuid;
begin
  if not eh_admin() then raise exception 'Só a gestão geral da ISG cuida dos acessos'; end if;
  select id into v from auth.users where lower(email) = lower(trim(p_email));
  return v;
end $$;

create or replace function admin_conceder_acesso(p_usuario uuid, p_nome text, p_email text, p_papel papel, p_org uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_tipo org_tipo; v_esperado org_tipo; v_vinc uuid;
begin
  if not eh_admin() then raise exception 'Só a gestão geral da ISG cuida dos acessos'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome da pessoa'; end if;
  select tipo into v_tipo from organizacoes where id = p_org;
  if not found then raise exception 'Empresa não encontrada'; end if;
  v_esperado := case
    when p_papel::text like 'isg_%' then 'isg'
    when p_papel::text like 'cliente_%' then 'cliente'
    when p_papel in ('fornecedor_gestor', 'medico', 'tecnico') then 'fornecedor'
    else 'indicador' end;
  if v_tipo <> v_esperado then raise exception 'Este tipo de acesso não combina com a empresa escolhida'; end if;
  insert into perfis (id, nome, email) values (p_usuario, trim(p_nome), lower(trim(p_email)))
    on conflict (id) do update set nome = excluded.nome, email = coalesce(excluded.email, perfis.email);
  insert into vinculos (usuario_id, organizacao_id, papel, ativo) values (p_usuario, p_org, p_papel, true)
    on conflict (usuario_id, organizacao_id, papel) do update set ativo = true
    returning id into v_vinc;
  perform interno.audit('conceder_acesso', 'vinculos', v_vinc, jsonb_build_object('papel', p_papel, 'org', p_org));
  return v_vinc;
end $$;

create or replace function admin_revogar_acesso(p_vinculo uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v vinculos;
begin
  if not eh_admin() then raise exception 'Só a gestão geral da ISG cuida dos acessos'; end if;
  select * into v from vinculos where id = p_vinculo for update;
  if not found then raise exception 'Acesso não encontrado'; end if;
  if v.usuario_id = auth.uid() and v.papel = 'isg_admin' then raise exception 'Você não pode tirar o seu próprio acesso de gestão geral'; end if;
  update vinculos set ativo = false where id = p_vinculo;
  perform interno.audit('revogar_acesso', 'vinculos', p_vinculo);
end $$;

-- Lista para a tela de acessos (inclui e-mail e último login, que ficam no Auth)
create or replace function admin_lista_acessos() returns table (
  vinculo uuid, usuario uuid, nome text, email text, papel papel, organizacao_id uuid, organizacao text, org_tipo org_tipo,
  ativo boolean, ultimo_login timestamptz, dois_fatores boolean)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not eh_admin() then raise exception 'Só a gestão geral da ISG cuida dos acessos'; end if;
  return query
  select v.id, v.usuario_id, coalesce(p.nome, u.email::text), u.email::text, v.papel, v.organizacao_id, o.nome, o.tipo, v.ativo, u.last_sign_in_at,
    exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified')
  from vinculos v join auth.users u on u.id = v.usuario_id left join perfis p on p.id = v.usuario_id join organizacoes o on o.id = v.organizacao_id
  order by o.tipo, o.nome, p.nome;
end $$;

do $$
declare fn text;
begin
  foreach fn in array array['eh_admin()', 'admin_usuario_por_email(text)', 'admin_conceder_acesso(uuid,text,text,papel,uuid)',
    'admin_revogar_acesso(uuid)', 'admin_lista_acessos()']
  loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from public, anon', fn);
    else
      execute format('revoke all on function %s from public', fn);
    end if;
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
