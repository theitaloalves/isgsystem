-- =====================================================================
-- Fluxo: cada passo é uma função que confere quem chama e muda o estado
-- de forma atômica (pedido, OS, tarefas, log e auditoria juntos).
-- =====================================================================

create schema if not exists interno;
revoke all on schema interno from public;

create or replace function interno.log(p_pedido uuid, p_texto text) returns void
language sql security definer set search_path = public as $$
  insert into pedido_log (cliente_id, pedido_id, texto, autor)
  select cliente_id, id, p_texto, auth.uid() from pedidos where id = p_pedido;
  update pedidos set atualizado_em = now() where id = p_pedido;
$$;

create or replace function interno.audit(p_acao text, p_tabela text, p_id uuid, p_detalhe jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into audit_log (usuario_id, acao, tabela, registro_id, detalhe) values (auth.uid(), p_acao, p_tabela, p_id, p_detalhe);
$$;

create or replace function interno.tarefa(p_cliente uuid, p_grupo tarefa_grupo, p_titulo text, p_detalhe text, p_acao text, p_ref uuid) returns void
language sql security definer set search_path = public as $$
  insert into tarefas (cliente_id, grupo, titulo, detalhe, acao, ref_id) values (p_cliente, p_grupo, p_titulo, p_detalhe, p_acao, p_ref);
$$;

create or replace function interno.fechar_tarefas(p_ref uuid, p_acao text default null) returns void
language sql security definer set search_path = public as $$
  update tarefas set feito = true, feito_em = now() where ref_id = p_ref and not feito and (p_acao is null or acao = p_acao);
$$;

create or replace function interno.hash(p_token text) returns text
language sql immutable as $$ select encode(sha256(convert_to(p_token, 'UTF8')), 'hex'); $$;

create or replace function interno.trabalhador_do_token(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  update tokens_acesso set ultimo_uso = now()
  where token_hash = interno.hash(p_token) and expira_em > now()
  returning trabalhador_id into v;
  if v is null then raise exception 'Link inválido ou expirado. Peça um novo ao RH.' using errcode = 'P0001'; end if;
  return v;
end $$;

create or replace function interno.so_digitos(p text) returns text
language sql immutable as $$ select regexp_replace(coalesce(p, ''), '\D', '', 'g'); $$;

-- ---------------------------------------------------------------------
-- Catálogo → cliente
-- ---------------------------------------------------------------------
create or replace function interno.copiar_funcao(p_cliente uuid, p_modelo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid; m funcoes_modelo;
begin
  select * into m from funcoes_modelo where id = p_modelo;
  if not found then raise exception 'Função-modelo % não existe', p_modelo; end if;
  insert into funcoes (cliente_id, modelo_id, nome, setor, periodicidade_meses, codigo_s2240)
  values (p_cliente, m.id, m.nome, m.setor, m.periodicidade_meses, m.codigo_s2240) returning id into v;
  insert into funcao_riscos (cliente_id, funcao_id, tipo, descricao) select p_cliente, v, tipo, descricao from modelo_riscos where funcao_modelo_id = m.id;
  insert into funcao_exames (cliente_id, funcao_id, exame) select p_cliente, v, exame from modelo_exames where funcao_modelo_id = m.id;
  insert into funcao_treinamentos (cliente_id, funcao_id, treinamento_id) select p_cliente, v, treinamento_id from modelo_treinamentos where funcao_modelo_id = m.id;
  insert into funcao_epis (cliente_id, funcao_id, epi) select p_cliente, v, epi from modelo_epis where funcao_modelo_id = m.id;
  return v;
end $$;

create or replace function copiar_funcao_modelo(p_cliente uuid, p_modelo text) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not eh_isg() then raise exception 'Só a ISG altera a estrutura do cliente'; end if;
  return interno.copiar_funcao(p_cliente, p_modelo);
end $$;

-- ---------------------------------------------------------------------
-- 1. RH pede a admissão
-- ---------------------------------------------------------------------
create or replace function rh_admitir(p_cliente uuid, p_nome text, p_cpf text, p_celular text, p_unidade uuid, p_funcao uuid, p_inicio date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_trab uuid; v_ped uuid; v_token text; v_cpf text := interno.so_digitos(p_cpf);
begin
  if not eh_rh_cliente(p_cliente) then raise exception 'Sem permissão para admitir nesta empresa'; end if;
  if length(v_cpf) <> 11 then raise exception 'CPF precisa ter 11 números'; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome'; end if;
  if not exists (select 1 from funcoes where id = p_funcao and cliente_id = p_cliente and ativo) then raise exception 'Função inválida para esta empresa'; end if;
  if p_unidade is not null and not exists (select 1 from unidades where id = p_unidade and cliente_id = p_cliente) then raise exception 'Unidade inválida para esta empresa'; end if;
  if exists (select 1 from trabalhadores where cliente_id = p_cliente and cpf = v_cpf) then raise exception 'Já existe um funcionário com este CPF'; end if;

  insert into trabalhadores (cliente_id, nome, cpf, celular, status, admissao)
  values (p_cliente, trim(p_nome), v_cpf, p_celular, 'admissao', p_inicio) returning id into v_trab;
  insert into historico_funcao (cliente_id, trabalhador_id, funcao_id, unidade_id, inicio) values (p_cliente, v_trab, p_funcao, p_unidade, p_inicio);
  insert into pedidos (cliente_id, tipo, trabalhador_id, etapa, dados, criado_por)
  values (p_cliente, 'admissao', v_trab, 'precadastro', jsonb_build_object('inicio', p_inicio), auth.uid()) returning id into v_ped;
  perform interno.log(v_ped, 'RH pediu a admissão e o link do pré-cadastro foi gerado');

  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into tokens_acesso (cliente_id, trabalhador_id, token_hash, expira_em) values (p_cliente, v_trab, interno.hash(v_token), now() + interval '30 days');
  perform interno.audit('admitir', 'trabalhadores', v_trab);
  return jsonb_build_object('pedido_id', v_ped, 'trabalhador_id', v_trab, 'token', v_token);
end $$;

-- novo link para quem perdeu o anterior
create or replace function rh_novo_link(p_trabalhador uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_cli uuid; v_token text;
begin
  select cliente_id into v_cli from trabalhadores where id = p_trabalhador;
  if v_cli is null or not eh_rh_cliente(v_cli) then raise exception 'Sem permissão'; end if;
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into tokens_acesso (cliente_id, trabalhador_id, token_hash, expira_em) values (v_cli, p_trabalhador, interno.hash(v_token), now() + interval '30 days');
  perform interno.audit('novo_link', 'trabalhadores', p_trabalhador);
  return v_token;
end $$;

create or replace function rh_confirmar_exame(p_os uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_cli uuid;
begin
  select cliente_id into v_cli from ordens_servico where id = p_os;
  if v_cli is null or not eh_rh_cliente(v_cli) then raise exception 'Sem permissão'; end if;
  update ordens_servico set confirmado_rh = true where id = p_os;
end $$;

-- ---------------------------------------------------------------------
-- 2. Funcionário (link sem senha)
-- ---------------------------------------------------------------------
create or replace function funcionario_resumo(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_trab uuid; r jsonb;
begin
  v_trab := interno.trabalhador_do_token(p_token);
  select jsonb_build_object(
    'nome', t.nome, 'cpf_final', right(t.cpf, 2), 'status', t.status, 'epi_assinado', t.epi_assinado,
    'empresa', o.nome, 'funcao', f.nome, 'epis', (select coalesce(jsonb_agg(epi order by epi), '[]') from funcao_epis where funcao_id = f.id),
    'pedido', (select jsonb_build_object('tipo', p.tipo, 'etapa', p.etapa) from pedidos p where p.trabalhador_id = t.id and p.etapa <> 'concluido' order by p.criado_em desc limit 1),
    'exame', (select jsonb_build_object('tipo', os.aso_tipo, 'data', os.agenda_data, 'hora', to_char(os.agenda_hora, 'HH24:MI'), 'local', fo.nome,
                'jejum', exists (select 1 from os_exames x where x.os_id = os.id and x.exame in ('Hemograma', 'Glicemia')))
              from ordens_servico os join organizacoes fo on fo.id = os.fornecedor_id
              where os.trabalhador_id = t.id and os.tipo = 'aso' and os.status in ('agendada', 'devolvida') and os.agenda_data is not null
              order by os.agenda_data limit 1),
    'asos', (select coalesce(jsonb_agg(jsonb_build_object('tipo', a.tipo, 'data', a.data_exame) order by a.data_exame desc), '[]')
             from asos a where a.trabalhador_id = t.id and a.conferido and a.conclusao = 'apto'))
  into r
  from trabalhadores t join organizacoes o on o.id = t.cliente_id
  left join historico_funcao h on h.trabalhador_id = t.id and h.fim is null
  left join funcoes f on f.id = h.funcao_id
  where t.id = v_trab;
  return r;
end $$;

create or replace function funcionario_precadastro(p_token text, p_nome text, p_nascimento date, p_cep text, p_endereco text, p_funcao_ok boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_trab uuid; p pedidos; v_nome text;
begin
  v_trab := interno.trabalhador_do_token(p_token);
  select * into p from pedidos where trabalhador_id = v_trab and etapa = 'precadastro' order by criado_em desc limit 1;
  if not found then raise exception 'Seu pré-cadastro já foi enviado'; end if;
  if p_nascimento is null or p_nascimento > current_date - interval '14 years' then raise exception 'Confira a data de nascimento'; end if;
  update trabalhadores set nome = coalesce(nullif(trim(p_nome), ''), nome), nascimento = p_nascimento,
    cep = interno.so_digitos(p_cep), endereco = p_endereco where id = v_trab returning nome into v_nome;
  update pedidos set etapa = 'validacao', dados = dados || jsonb_build_object('funcao_confirmada', p_funcao_ok) where id = p.id;
  perform interno.log(p.id, case when p_funcao_ok then 'Funcionário preencheu o pré-cadastro'
                                 else 'Pré-cadastro preenchido; funcionário pediu revisão da função' end);
  perform interno.tarefa(p.cliente_id, 'atribuir', 'Admissão pronta para agendar · ' || (select nome from organizacoes where id = p.cliente_id),
    v_nome || ' · pré-cadastro completo' || case when p_funcao_ok then '' else ' · revisar a função com o RH' end, 'gerar_os', p.id);
end $$;

create or replace function funcionario_assinar_epi(p_token text) returns void
language plpgsql security definer set search_path = public as $$
declare v_trab uuid;
begin
  v_trab := interno.trabalhador_do_token(p_token);
  update trabalhadores set epi_assinado = true where id = v_trab;
  insert into audit_log (acao, tabela, registro_id, detalhe) values ('assinar_epi', 'trabalhadores', v_trab, jsonb_build_object('via', 'link'));
end $$;

-- ---------------------------------------------------------------------
-- 3. ISG valida e gera a OS
-- ---------------------------------------------------------------------
create or replace function isg_gerar_os(p_pedido uuid, p_fornecedor uuid, p_prazo date) returns uuid
language plpgsql security definer set search_path = public as $$
declare p pedidos; v_os uuid; v_funcao uuid; v_num bigint;
begin
  if not eh_isg() then raise exception 'Só a ISG gera ordens de serviço'; end if;
  select * into p from pedidos where id = p_pedido for update;
  if p.etapa <> 'validacao' then raise exception 'Este pedido não está aguardando validação'; end if;
  if not exists (select 1 from atribuicoes where fornecedor_id = p_fornecedor and cliente_id = p.cliente_id and ativo) then
    raise exception 'Este fornecedor não atende o cliente'; end if;
  select funcao_id into v_funcao from historico_funcao where trabalhador_id = p.trabalhador_id and fim is null;
  insert into ordens_servico (cliente_id, fornecedor_id, tipo, aso_tipo, trabalhador_id, pedido_id, prazo)
  values (p.cliente_id, p_fornecedor, 'aso',
          case p.tipo when 'admissao' then 'Admissional' when 'mudanca' then 'Mudança de risco' when 'desligamento' then 'Demissional'
                      when 'retorno' then 'Retorno ao trabalho' else 'Periódico' end,
          p.trabalhador_id, p.id, p_prazo)
  returning id, numero into v_os, v_num;
  insert into os_exames (os_id, cliente_id, exame) select v_os, p.cliente_id, exame from funcao_exames where funcao_id = v_funcao;
  update pedidos set etapa = 'agendamento' where id = p.id;
  perform interno.log(p.id, 'ISG validou o pedido e enviou a OS ' || v_num || ' à clínica');
  perform interno.fechar_tarefas(p.id, 'gerar_os');
  perform interno.audit('gerar_os', 'ordens_servico', v_os);
  return v_os;
end $$;

-- ---------------------------------------------------------------------
-- 4. Fornecedor agenda
-- ---------------------------------------------------------------------
create or replace function fornecedor_agendar(p_os uuid, p_profissional uuid, p_data date, p_hora time) returns void
language plpgsql security definer set search_path = public as $$
declare o ordens_servico;
begin
  select * into o from ordens_servico where id = p_os for update;
  if not found or not (eh_isg() or eh_gestor_fornecedor(o.fornecedor_id)) then raise exception 'Sem permissão para agendar esta OS'; end if;
  if o.status not in ('nova', 'agendada') then raise exception 'Esta OS não pode mais ser agendada'; end if;
  if not exists (select 1 from vinculos where usuario_id = p_profissional and organizacao_id = o.fornecedor_id and ativo
                 and papel = case when o.tipo = 'aso' then 'medico'::papel else 'tecnico'::papel end) then
    raise exception 'Profissional não pertence a este fornecedor ou não faz este tipo de serviço'; end if;
  if p_data < current_date then raise exception 'A data não pode estar no passado'; end if;
  update ordens_servico set profissional_id = p_profissional, agenda_data = p_data, agenda_hora = p_hora, status = 'agendada' where id = p_os;
  if o.pedido_id is not null then
    update pedidos set etapa = 'agendado' where id = o.pedido_id;
    perform interno.log(o.pedido_id, 'Clínica agendou o exame para ' || to_char(p_data, 'DD/MM') || ' às ' || to_char(p_hora, 'HH24:MI'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. Médico registra o resultado do ASO
-- ---------------------------------------------------------------------
create or replace function pode_registrar_aso(p_os uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from ordens_servico o where o.id = p_os and o.tipo = 'aso' and o.status in ('agendada', 'devolvida')
                 and (o.profissional_id = auth.uid() or eh_gestor_fornecedor(o.fornecedor_id)));
$$;

create or replace function medico_registrar_aso(p_os uuid, p_data date, p_medico text, p_crm text, p_conclusao aso_conclusao, p_obs text, p_arquivo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare o ordens_servico; v_aso uuid; v_nome text;
begin
  if not pode_registrar_aso(p_os) then raise exception 'Sem permissão para registrar este ASO'; end if;
  select * into o from ordens_servico where id = p_os for update;
  if p_data > current_date then raise exception 'A data do exame não pode ser futura'; end if;
  if coalesce(trim(p_crm), '') = '' or coalesce(trim(p_medico), '') = '' then raise exception 'Informe médico e CRM'; end if;
  insert into asos (cliente_id, os_id, trabalhador_id, tipo, data_exame, medico_nome, crm, conclusao, arquivo_path, criado_por)
  values (o.cliente_id, o.id, o.trabalhador_id, o.aso_tipo, p_data, trim(p_medico), trim(p_crm), p_conclusao, p_arquivo, auth.uid())
  on conflict (os_id) do update set data_exame = excluded.data_exame, medico_nome = excluded.medico_nome, crm = excluded.crm,
    conclusao = excluded.conclusao, arquivo_path = coalesce(excluded.arquivo_path, asos.arquivo_path), conferido = false, criado_por = excluded.criado_por
  returning id into v_aso;
  delete from aso_observacao_restrita where aso_id = v_aso;
  if coalesce(trim(p_obs), '') <> '' then
    insert into aso_observacao_restrita (aso_id, cliente_id, texto, criado_por) values (v_aso, o.cliente_id, trim(p_obs), auth.uid());
  end if;
  update ordens_servico set status = 'entregue', motivo_devolucao = null where id = o.id;
  select nome into v_nome from trabalhadores where id = o.trabalhador_id;
  if o.pedido_id is not null then
    update pedidos set etapa = 'resultado' where id = o.pedido_id;
    perform interno.log(o.pedido_id, 'Clínica enviou o resultado do ASO');
  end if;
  perform interno.tarefa(o.cliente_id, 'conferir', 'ASO recebido · ' || v_nome,
    (select nome from organizacoes where id = o.cliente_id) || ' · ' || lower(o.aso_tipo), 'conferir_aso', o.id);
  perform interno.audit('registrar_aso', 'asos', v_aso);
  return v_aso;
end $$;

-- ---------------------------------------------------------------------
-- 6. ISG confere: devolve, ou confirma e gera os eventos do eSocial
-- ---------------------------------------------------------------------
create or replace function isg_devolver_os(p_os uuid, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare o ordens_servico;
begin
  if not eh_isg() then raise exception 'Só a ISG devolve'; end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escreva o motivo da devolução'; end if;
  select * into o from ordens_servico where id = p_os for update;
  if o.status <> 'entregue' then raise exception 'Só é possível devolver o que foi entregue'; end if;
  update ordens_servico set status = 'devolvida', motivo_devolucao = trim(p_motivo) where id = p_os;
  perform interno.fechar_tarefas(p_os, 'conferir_aso');
  if o.pedido_id is not null then
    update pedidos set etapa = 'agendado' where id = o.pedido_id;
    perform interno.log(o.pedido_id, 'ISG devolveu o ASO à clínica para correção');
  end if;
end $$;

create or replace function isg_confirmar_aso(p_os uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare o ordens_servico; a asos; p pedidos; t trabalhadores; f funcoes; h historico_funcao; c organizacoes; v_n int := 0;
begin
  if not eh_isg() then raise exception 'Só a ISG confere ASOs'; end if;
  select * into o from ordens_servico where id = p_os for update;
  if o.status <> 'entregue' then raise exception 'Este ASO não está aguardando conferência'; end if;
  select * into a from asos where os_id = p_os;
  select * into t from trabalhadores where id = o.trabalhador_id;
  select * into c from organizacoes where id = o.cliente_id;
  select * into h from historico_funcao where trabalhador_id = t.id and fim is null;
  select * into f from funcoes where id = h.funcao_id;
  if o.pedido_id is not null then select * into p from pedidos where id = o.pedido_id; end if;

  update asos set conferido = true where id = a.id;
  update ordens_servico set status = 'conferida' where id = o.id;
  perform interno.fechar_tarefas(o.id, 'conferir_aso');

  if a.conclusao = 'inapto' then
    if p.id is not null then
      update pedidos set etapa = 'inapto' where id = p.id;
      perform interno.log(p.id, 'ASO inapto: a ISG vai falar com o cliente');
    end if;
    perform interno.tarefa(o.cliente_id, 'urgente', 'Funcionário inapto · ' || c.nome, t.nome || ' · falar com o cliente sobre os próximos passos', 'contato_inapto', o.id);
    return 0;
  end if;

  insert into eventos_esocial (cliente_id, tipo, trabalhador_id, pedido_id, aso_id, status, descricao, payload, conferido_por, conferido_em)
  values (o.cliente_id, 'S-2220', t.id, p.id, a.id, 'conferido', 'ASO ' || lower(a.tipo) || ' · apto',
    jsonb_build_object('ideEmpregador', jsonb_build_object('tpInsc', 1, 'nrInsc', left(interno.so_digitos(c.cnpj), 8)),
      'ideVinculo', jsonb_build_object('cpfTrab', t.cpf),
      'exMedOcup', jsonb_build_object(
        'tpExameOcup', case a.tipo when 'Admissional' then 0 when 'Periódico' then 1 when 'Retorno ao trabalho' then 2 when 'Mudança de risco' then 3 when 'Demissional' then 9 else 4 end,
        'aso', jsonb_build_object('dtAso', a.data_exame, 'resAso', 1,
          'exame', (select coalesce(jsonb_agg(jsonb_build_object('dtExm', a.data_exame, 'procRealizado', exame)), '[]') from os_exames where os_id = o.id),
          'medico', jsonb_build_object('nmMed', a.medico_nome, 'nrCRM', interno.so_digitos(a.crm), 'ufCRM', coalesce(substring(a.crm from 'CRM-([A-Z]{2})'), 'RJ'))))),
    auth.uid(), now());
  v_n := 1;

  if p.tipo in ('admissao', 'mudanca') then
    insert into eventos_esocial (cliente_id, tipo, trabalhador_id, pedido_id, status, descricao, payload, conferido_por, conferido_em)
    values (o.cliente_id, 'S-2240', t.id, p.id, 'conferido', 'Condições ambientais · ' || f.nome,
      jsonb_build_object('ideEmpregador', jsonb_build_object('tpInsc', 1, 'nrInsc', left(interno.so_digitos(c.cnpj), 8)),
        'ideVinculo', jsonb_build_object('cpfTrab', t.cpf),
        'infoExpRisco', jsonb_build_object('dtIniCondicao', h.inicio,
          'infoAmb', jsonb_build_array(jsonb_build_object('localAmb', 1, 'dscSetor', f.setor, 'tpInsc', 1, 'nrInsc', interno.so_digitos(c.cnpj))),
          'infoAtiv', jsonb_build_object('dscAtivDes', f.nome),
          'agNoc', jsonb_build_array(jsonb_build_object('codAgNoc', f.codigo_s2240)))),
      auth.uid(), now());
    v_n := 2;
  end if;

  if p.id is not null then
    update pedidos set etapa = 'transmissao' where id = p.id;
    perform interno.log(p.id, 'ISG conferiu o ASO e preparou os eventos do eSocial');
  end if;
  perform interno.tarefa(o.cliente_id, 'conferir', 'Transmitir eventos · ' || t.nome, c.nome || ' · ' || v_n || ' evento(s) conferido(s)', 'transmitir', coalesce(p.id, o.id));
  perform interno.audit('confirmar_aso', 'asos', a.id);
  return v_n;
end $$;

-- ---------------------------------------------------------------------
-- 7. Resultado da transmissão (chamado pelo servidor após o provedor)
-- ---------------------------------------------------------------------
create or replace function isg_registrar_transmissao(p_evento uuid, p_aceito boolean, p_recibo text, p_erro text) returns text
language plpgsql security definer set search_path = public as $$
declare ev eventos_esocial; p pedidos;
begin
  if not eh_isg() then raise exception 'Só a ISG transmite'; end if;
  select * into ev from eventos_esocial where id = p_evento for update;
  if ev.status <> 'conferido' then raise exception 'Só eventos conferidos podem ser transmitidos'; end if;
  update eventos_esocial set status = case when p_aceito then 'aceito'::evento_status else 'rejeitado'::evento_status end,
    recibo = p_recibo, erro = p_erro, transmitido_em = now() where id = ev.id;
  perform interno.audit(case when p_aceito then 'evento_aceito' else 'evento_rejeitado' end, 'eventos_esocial', ev.id, jsonb_build_object('recibo', p_recibo, 'erro', p_erro));

  if not p_aceito then
    perform interno.tarefa(ev.cliente_id, 'urgente', 'Evento rejeitado pelo eSocial · ' || (select nome from organizacoes where id = ev.cliente_id),
      ev.tipo || ': ' || coalesce(p_erro, 'sem detalhe'), 'transmitir', coalesce(ev.pedido_id, ev.id));
    return 'rejeitado';
  end if;
  if ev.pedido_id is null then return 'aceito'; end if;
  if exists (select 1 from eventos_esocial where pedido_id = ev.pedido_id and status <> 'aceito') then return 'aceito'; end if;

  select * into p from pedidos where id = ev.pedido_id for update;
  if p.tipo = 'admissao' then update trabalhadores set status = 'ativo' where id = p.trabalhador_id; end if;
  if p.tipo = 'retorno' then update trabalhadores set status = 'ativo' where id = p.trabalhador_id; end if;
  if p.tipo = 'desligamento' then update trabalhadores set status = 'desligado' where id = p.trabalhador_id; end if;
  update pedidos set etapa = 'concluido' where id = p.id;
  perform interno.log(p.id, case when p.tipo = 'acidente' then 'CAT aceita pelo eSocial' else 'Eventos aceitos pelo eSocial' end);
  perform interno.fechar_tarefas(p.id, 'transmitir');
  return 'concluido';
end $$;

create or replace function isg_reabrir_evento(p_evento uuid, p_payload jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_isg() then raise exception 'Só a ISG corrige eventos'; end if;
  update eventos_esocial set status = 'conferido', erro = null, payload = coalesce(p_payload, payload), conferido_por = auth.uid(), conferido_em = now()
  where id = p_evento and status = 'rejeitado';
  if not found then raise exception 'Só eventos rejeitados podem ser corrigidos'; end if;
end $$;

create or replace function isg_fechar_tarefa(p_tarefa uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_isg() then raise exception 'Sem permissão'; end if;
  update tarefas set feito = true, feito_em = now() where id = p_tarefa;
end $$;

-- ---------------------------------------------------------------------
-- Execução: só usuários logados; o funcionário (anônimo) só pelo link
-- ---------------------------------------------------------------------
do $$
declare fn text;
begin
  foreach fn in array array[
    'copiar_funcao_modelo(uuid,text)', 'rh_admitir(uuid,text,text,text,uuid,uuid,date)', 'rh_novo_link(uuid)', 'rh_confirmar_exame(uuid)',
    'isg_gerar_os(uuid,uuid,date)', 'fornecedor_agendar(uuid,uuid,date,time)', 'pode_registrar_aso(uuid)',
    'medico_registrar_aso(uuid,date,text,text,aso_conclusao,text,text)', 'isg_devolver_os(uuid,text)', 'isg_confirmar_aso(uuid)',
    'isg_registrar_transmissao(uuid,boolean,text,text)', 'isg_reabrir_evento(uuid,jsonb)', 'isg_fechar_tarefa(uuid)']
  loop
    execute format('revoke all on function %s from public', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
  foreach fn in array array['funcionario_resumo(text)', 'funcionario_precadastro(text,text,date,text,text,boolean)', 'funcionario_assinar_epi(text)']
  loop
    execute format('revoke all on function %s from public', fn);
    execute format('grant execute on function %s to anon, authenticated', fn);
  end loop;
end $$;

-- bucket privado dos ASOs (arquivos enviados pelo servidor)
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('asos', 'asos', false) on conflict (id) do nothing;
  end if;
end $$;
