-- A ISG registra em nome da clínica o que chegou por WhatsApp, e-mail ou telefone.
-- Motivo: nem toda clínica parceira vai usar o sistema no começo. A informação entra do mesmo jeito,
-- com o canal anotado, e o ASO continua passando pela conferência da ISG antes do eSocial.

alter table ordens_servico add column if not exists canal_registro text;
alter table asos add column if not exists canal_registro text;

-- 1) Agendamento informado pela clínica (sem exigir profissional cadastrado; data passada é aceita,
--    porque a clínica às vezes só avisa depois que o exame aconteceu)
create or replace function isg_registrar_agendamento(p_os uuid, p_data date, p_hora time, p_canal text) returns void
language plpgsql security definer set search_path = public as $$
declare o ordens_servico;
begin
  if not eh_isg() then raise exception 'Só a ISG registra em nome da clínica'; end if;
  if coalesce(trim(p_canal), '') = '' then raise exception 'Informe como a clínica avisou'; end if;
  if p_data is null then raise exception 'Informe a data'; end if;
  select * into o from ordens_servico where id = p_os for update;
  if not found then raise exception 'OS não encontrada'; end if;
  if o.status not in ('nova', 'agendada') then raise exception 'Esta OS não pode mais ser agendada'; end if;
  update ordens_servico set agenda_data = p_data, agenda_hora = p_hora, status = 'agendada', canal_registro = trim(p_canal) where id = p_os;
  if o.pedido_id is not null then
    update pedidos set etapa = 'agendado' where id = o.pedido_id;
    perform interno.log(o.pedido_id, 'ISG registrou o agendamento informado pela clínica (' || trim(p_canal) || '): '
      || to_char(p_data, 'DD/MM') || coalesce(' às ' || to_char(p_hora, 'HH24:MI'), ''));
  end if;
  perform interno.audit('agendamento_pela_clinica', 'ordens_servico', p_os, jsonb_build_object('canal', trim(p_canal)));
end $$;

-- 2) A ISG também pode registrar o ASO (inclusive de OS ainda "nova", quando a clínica atendeu sem avisar a data)
create or replace function pode_registrar_aso(p_os uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from ordens_servico o where o.id = p_os and o.tipo = 'aso' and (
    (o.status in ('agendada', 'devolvida') and (o.profissional_id = auth.uid() or eh_gestor_fornecedor(o.fornecedor_id)))
    or (o.status in ('nova', 'agendada', 'devolvida') and eh_isg())));
$$;

create or replace function isg_registrar_aso(p_os uuid, p_data date, p_medico text, p_crm text, p_conclusao aso_conclusao, p_obs text, p_arquivo text, p_canal text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_aso uuid; o ordens_servico;
begin
  if not eh_isg() then raise exception 'Só a ISG registra em nome da clínica'; end if;
  if coalesce(trim(p_canal), '') = '' then raise exception 'Informe como o ASO chegou'; end if;
  v_aso := medico_registrar_aso(p_os, p_data, p_medico, p_crm, p_conclusao, p_obs, p_arquivo);
  update asos set canal_registro = trim(p_canal) where id = v_aso;
  select * into o from ordens_servico where id = p_os;
  if o.pedido_id is not null then
    perform interno.log(o.pedido_id, 'ISG lançou o ASO enviado pela clínica (' || trim(p_canal) || ')');
  end if;
  perform interno.audit('aso_pela_clinica', 'asos', v_aso, jsonb_build_object('canal', trim(p_canal)));
  return v_aso;
end $$;

do $$
declare fn text;
begin
  foreach fn in array array['isg_registrar_agendamento(uuid,date,time,text)', 'pode_registrar_aso(uuid)',
    'isg_registrar_aso(uuid,date,text,text,aso_conclusao,text,text,text)']
  loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from public, anon', fn);
    else
      execute format('revoke all on function %s from public', fn);
    end if;
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
