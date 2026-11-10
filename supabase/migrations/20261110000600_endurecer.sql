-- Ajustes apontados pelo verificador de segurança do Supabase.
-- 1) search_path fixo nas funções internas que ainda não tinham.
alter function interno.so_digitos(text) set search_path = public;
alter function interno.hash(text) set search_path = public, extensions;
alter function interno.travar_proposta() set search_path = public;
alter function interno.mensalidade(jsonb, integer) set search_path = public;

-- 2) Visitante sem login (anon) só chama as três funções do link do funcionário.
--    As funções de permissão continuam liberadas para quem tem login, porque as regras de acesso (RLS) dependem delas.
do $$
declare fn text;
begin
  foreach fn in array array[
    'eh_isg()', 'orgs_do_usuario(papel[])', 'eh_membro_cliente(uuid)', 'eh_rh_cliente(uuid)', 'fornecedor_atende(uuid)',
    'eh_gestor_fornecedor(uuid)', 'pode_ver_cliente(uuid)', 'fornecedor_ve_trabalhador(uuid)', 'pode_ver_os(uuid)', 'orgs_parceiro()',
    'copiar_funcao_modelo(uuid,text)', 'rh_admitir(uuid,text,text,text,uuid,uuid,date)', 'rh_novo_link(uuid)', 'rh_confirmar_exame(uuid)',
    'isg_gerar_os(uuid,uuid,date)', 'fornecedor_agendar(uuid,uuid,date,time)', 'pode_registrar_aso(uuid)',
    'medico_registrar_aso(uuid,date,text,text,aso_conclusao,text,text)', 'isg_devolver_os(uuid,text)', 'isg_confirmar_aso(uuid)',
    'isg_registrar_transmissao(uuid,boolean,text,text)', 'isg_reabrir_evento(uuid,jsonb)', 'isg_fechar_tarefa(uuid)',
    'eh_comercial()', 'eh_interno()', 'comercial_novo_lead(jsonb)', 'comercial_mover(uuid,etapa_funil,jsonb)', 'comercial_proxima_acao(uuid,text,date)',
    'comercial_registrar(uuid,text,text)', 'comercial_diagnostico(uuid,jsonb)', 'proposta_criar(uuid)', 'proposta_definir(uuid,integer,uuid[],text,date)',
    'proposta_item_adicionar(uuid,uuid,numeric,numeric)', 'proposta_item_remover(uuid)', 'proposta_enviar(uuid,text,date)', 'proposta_nova_versao(uuid)',
    'proposta_decidir(uuid,boolean,text)', 'parceiro_indicar(jsonb)', 'parceiro_extrato()', 'registrar_acesso(text,uuid,jsonb)']
  loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from public, anon', fn);
    else
      execute format('revoke all on function %s from public', fn);
    end if;
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
