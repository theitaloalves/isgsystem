-- Formulários: importação de funcionários com prévia (simula, mostra o resultado e só depois grava).
drop function if exists isg_importar_trabalhadores(uuid, jsonb);
create or replace function isg_importar_trabalhadores(p_cliente uuid, p_linhas jsonb, p_simular boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l jsonb; i int := 0; v_cpf text; v_func uuid; v_uni uuid; v_trab uuid; v_adm date; v_aso date; criados int := 0; erros jsonb := '[]'; oks jsonb := '[]';
  v_unica uuid;
begin
  if not eh_isg() then raise exception 'Só a ISG importa funcionários'; end if;
  if jsonb_typeof(p_linhas) <> 'array' then raise exception 'Lista inválida'; end if;
  select case when count(*) = 1 then min(id::text)::uuid end into v_unica from unidades where cliente_id = p_cliente and ativo;
  begin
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
      oks := oks || jsonb_build_object('linha', i, 'nome', trim(l->>'nome'), 'funcao', l->>'funcao', 'ultimo_aso', v_aso);
    exception when others then
      erros := erros || jsonb_build_object('linha', i, 'nome', l->>'nome', 'motivo', sqlerrm);
    end;
  end loop;
  -- na simulação, desfaz tudo o que foi inserido e devolve só o resultado
  if p_simular then raise exception using errcode = 'P0099', message = 'simulacao'; end if;
  exception when sqlstate 'P0099' then
    return jsonb_build_object('criados', criados, 'erros', erros, 'ok', oks, 'simulacao', true);
  end;
  perform interno.audit('importar_trabalhadores', 'organizacoes', p_cliente, jsonb_build_object('criados', criados, 'erros', jsonb_array_length(erros)));
  return jsonb_build_object('criados', criados, 'erros', erros, 'ok', oks);
end $$;
revoke all on function isg_importar_trabalhadores(uuid, jsonb, boolean) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke all on function isg_importar_trabalhadores(uuid, jsonb, boolean) from anon'; end if;
end $$;
grant execute on function isg_importar_trabalhadores(uuid, jsonb, boolean) to authenticated;
