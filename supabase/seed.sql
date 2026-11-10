-- =====================================================================
-- Catálogo da ISG e dados de exemplo (fictícios)
-- Usuários de demonstração: npm run setup:demo (cria logins e vínculos)
-- =====================================================================

insert into treinamentos (id, nome, norma, validade_meses) values
  ('epi', 'Uso e guarda de EPI', 'NR-6', 24),
  ('incendio', 'Prevenção e combate a incêndio', 'NR-23', 12),
  ('cozinha', 'Segurança na cozinha: cortes e queimaduras', 'NR-1', 24),
  ('quimicos', 'Manuseio seguro de produtos de limpeza', 'NR-1', 24),
  ('nr35', 'Trabalho em altura (8h)', 'NR-35', 24),
  ('direcao', 'Direção defensiva para motociclistas', 'Interna', 24)
on conflict (id) do nothing;

insert into funcoes_modelo (id, nome, setor, periodicidade_meses, codigo_s2240) values
  ('atendente', 'Atendente', 'Salão', 24, '09.01.001'),
  ('caixa', 'Caixa', 'Salão', 24, '09.01.001'),
  ('aux_cozinha', 'Auxiliar de cozinha', 'Cozinha', 12, '09.01.001'),
  ('cozinheiro', 'Cozinheiro', 'Cozinha', 12, '09.01.001'),
  ('aux_limpeza', 'Auxiliar de limpeza', 'Limpeza', 12, '09.01.001'),
  ('entregador', 'Entregador', 'Externo', 12, '09.01.001'),
  ('aux_manut', 'Auxiliar de manutenção', 'Manutenção', 12, '02.01.001'),
  ('gerente', 'Gerente', 'Administração', 24, '09.01.001')
on conflict (id) do nothing;

insert into modelo_riscos (funcao_modelo_id, tipo, descricao) values
  ('atendente', 'Ergonômico', 'Postura em pé prolongada'), ('atendente', 'Psicossocial', 'Atendimento ao público'),
  ('caixa', 'Ergonômico', 'Movimentos repetitivos'), ('caixa', 'Psicossocial', 'Manuseio de valores e público'),
  ('aux_cozinha', 'Físico', 'Calor de fornos e fogões'), ('aux_cozinha', 'Acidente', 'Cortes com facas e queimaduras'), ('aux_cozinha', 'Ergonômico', 'Postura em pé prolongada'),
  ('cozinheiro', 'Físico', 'Calor de fornos e fogões'), ('cozinheiro', 'Acidente', 'Cortes com facas e queimaduras'), ('cozinheiro', 'Ergonômico', 'Postura em pé prolongada'),
  ('aux_limpeza', 'Químico', 'Produtos de limpeza (hipoclorito)'), ('aux_limpeza', 'Biológico', 'Contato com resíduos'), ('aux_limpeza', 'Ergonômico', 'Movimentação de cargas leves'),
  ('entregador', 'Acidente', 'Trânsito em motocicleta'), ('entregador', 'Físico', 'Radiação solar'),
  ('aux_manut', 'Físico', 'Ruído de ferramentas, 88 dB(A)'), ('aux_manut', 'Acidente', 'Trabalho em altura acima de 2 m'), ('aux_manut', 'Acidente', 'Choque elétrico em pequenos reparos'), ('aux_manut', 'Ergonômico', 'Posturas forçadas'),
  ('gerente', 'Psicossocial', 'Metas e jornada estendida'), ('gerente', 'Ergonômico', 'Trabalho em computador');

insert into modelo_exames (funcao_modelo_id, exame) values
  ('atendente', 'Exame clínico'), ('caixa', 'Exame clínico'), ('gerente', 'Exame clínico'), ('entregador', 'Exame clínico'),
  ('aux_cozinha', 'Exame clínico'), ('aux_cozinha', 'Hemograma'), ('aux_cozinha', 'Parasitológico de fezes'),
  ('cozinheiro', 'Exame clínico'), ('cozinheiro', 'Hemograma'), ('cozinheiro', 'Parasitológico de fezes'),
  ('aux_limpeza', 'Exame clínico'), ('aux_limpeza', 'Hemograma'),
  ('aux_manut', 'Exame clínico'), ('aux_manut', 'Audiometria'), ('aux_manut', 'Eletrocardiograma'), ('aux_manut', 'Glicemia')
on conflict do nothing;

insert into modelo_treinamentos (funcao_modelo_id, treinamento_id) values
  ('atendente', 'incendio'), ('caixa', 'incendio'), ('gerente', 'incendio'),
  ('aux_cozinha', 'incendio'), ('aux_cozinha', 'epi'), ('aux_cozinha', 'cozinha'),
  ('cozinheiro', 'incendio'), ('cozinheiro', 'epi'), ('cozinheiro', 'cozinha'),
  ('aux_limpeza', 'incendio'), ('aux_limpeza', 'epi'), ('aux_limpeza', 'quimicos'),
  ('entregador', 'epi'), ('entregador', 'direcao'),
  ('aux_manut', 'incendio'), ('aux_manut', 'epi'), ('aux_manut', 'nr35')
on conflict do nothing;

insert into modelo_epis (funcao_modelo_id, epi) values
  ('aux_cozinha', 'Luva de malha de aço'), ('aux_cozinha', 'Avental térmico'), ('aux_cozinha', 'Calçado antiderrapante'),
  ('cozinheiro', 'Luva de malha de aço'), ('cozinheiro', 'Avental térmico'), ('cozinheiro', 'Calçado antiderrapante'),
  ('aux_limpeza', 'Luva nitrílica'), ('aux_limpeza', 'Bota de PVC'), ('aux_limpeza', 'Óculos de proteção'),
  ('entregador', 'Capacete'), ('entregador', 'Jaqueta com faixa refletiva'),
  ('aux_manut', 'Protetor auricular'), ('aux_manut', 'Cinto tipo paraquedista'), ('aux_manut', 'Capacete com jugular')
on conflict do nothing;

-- organizações de exemplo
insert into organizacoes (id, tipo, nome, cnpj) values
  ('00000000-0000-4000-8000-000000000001', 'isg', 'ISG Gestão de SST', null),
  ('00000000-0000-4000-8000-000000000002', 'fornecedor', 'Clínica Parceira Centro', '98765432000110')
on conflict (id) do nothing;
insert into organizacoes (id, tipo, nome, cnpj, cnae, grau_risco) values
  ('00000000-0000-4000-8000-000000000010', 'cliente', 'Empresa Exemplo Ltda', '12345678000190', '5611-2/01 · Restaurantes', 2)
on conflict (id) do nothing;
insert into atribuicoes (fornecedor_id, cliente_id) values
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000010') on conflict do nothing;
insert into unidades (id, cliente_id, nome, endereco) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000010', 'Matriz · Botafogo', 'Rua Voluntários da Pátria, 100'),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000010', 'Filial · Tijuca', 'Rua Conde de Bonfim, 200')
on conflict (id) do nothing;

-- funções do cliente copiadas do catálogo e alguns funcionários com ASO
do $$
declare
  c uuid := '00000000-0000-4000-8000-000000000010';
  m uuid := '00000000-0000-4000-8000-000000000101';
  fil uuid := '00000000-0000-4000-8000-000000000102';
  f record; v_t uuid; v_f uuid;
begin
  if exists (select 1 from funcoes where cliente_id = c) then return; end if;
  for f in select id from funcoes_modelo loop perform interno.copiar_funcao(c, f.id); end loop;
  for f in select * from (values
      ('João Lima', '12345678901', 'cozinheiro', m, '2021-03-15'::date, current_date - 361),
      ('Carlos Reis', '23456789012', 'atendente', m, '2023-06-02'::date, current_date - 526),
      ('Mariana Lopes', '45678901234', 'caixa', m, '2022-02-10'::date, current_date - 640),
      ('Bruno Santos', '56789012345', 'entregador', m, '2024-11-25'::date, current_date - 350),
      ('Fernanda Dias', '67890123456', 'aux_limpeza', m, '2023-10-20'::date, current_date - 386),
      ('Luciana Rocha', '89012345678', 'gerente', m, '2020-01-06'::date, current_date - 462),
      ('Thiago Nunes', '90123456789', 'cozinheiro', fil, '2021-03-12'::date, current_date - 243),
      ('Patrícia Gomes', '01234567890', 'atendente', fil, '2023-12-01'::date, current_date - 344),
      ('Diego Ferreira', '11122233344', 'aux_manut', m, '2025-01-15'::date, current_date - 299),
      ('Camila Ribeiro', '22233344455', 'aux_cozinha', fil, '2024-12-04'::date, current_date - 341)
    ) as x(nome, cpf, modelo, unidade, admissao, ultimo_aso)
  loop
    select id into v_f from funcoes where cliente_id = c and modelo_id = f.modelo;
    insert into trabalhadores (cliente_id, nome, cpf, status, admissao, epi_assinado, celular)
    values (c, f.nome, f.cpf, 'ativo', f.admissao, true, '(21) 98000-0000') returning id into v_t;
    insert into historico_funcao (cliente_id, trabalhador_id, funcao_id, unidade_id, inicio) values (c, v_t, v_f, f.unidade, f.admissao);
    insert into asos (cliente_id, trabalhador_id, tipo, data_exame, medico_nome, crm, conclusao, conferido)
    values (c, v_t, 'Periódico', f.ultimo_aso, 'Dra. Helena Prado', 'CRM-RJ 520000000', 'apto', true);
  end loop;
end $$;

-- =====================================================================
-- Bloco B · catálogo, tabela de mensalidade, parceiro e leads de exemplo
-- Os valores abaixo são de exemplo: ajuste em Configurações → Catálogo
-- com a Tabela 2.0 real antes de enviar propostas.
-- =====================================================================
insert into servicos (codigo, nome, categoria, unidade_cobranca, preco, custo, executor, emissor_fiscal, prazo_dias, cobertura) values
  ('GESTAO', 'Gestão de SST · mensalidade', 'gestao', 'mês', 0, 0, 'isg', 'isg', null, 'Unidades cobertas pelo contrato'),
  ('IMPLANT', 'Diagnóstico e Implantação (isento no contrato de 12 meses)', 'implantacao', 'contrato', 0, 0, 'isg', 'isg', 30, 'Diagnóstico de SST por escrito'),
  ('ESOCIAL', 'Eventos de SST do eSocial com PPP eletrônico', 'incluido', 'mês', 0, 0, 'isg', 'isg', null, 'Eventos a partir da contratação'),
  ('VISITA_RET', 'Visita técnica de retorno (1 unidade)', 'incluido', 'visita', 0, 0, 'fornecedor', 'fornecedor', null, 'Conforme porte e grau de risco'),
  ('ASO', 'ASO com exame clínico', 'avulso', 'exame', 60, 38, 'fornecedor', 'fornecedor', 3, 'Região metropolitana do Rio'),
  ('AUDIO', 'Audiometria', 'avulso', 'exame', 45, 25, 'fornecedor', 'fornecedor', 3, null),
  ('LAB', 'Exame laboratorial', 'avulso', 'exame', 30, 15, 'fornecedor', 'fornecedor', 5, null),
  ('PGR', 'PGR · elaboração', 'avulso', 'documento', 900, 550, 'fornecedor', 'fornecedor', 30, 'Por unidade'),
  ('PCMSO', 'PCMSO · elaboração', 'avulso', 'documento', 700, 400, 'fornecedor', 'fornecedor', 20, 'Por unidade'),
  ('LTCAT', 'LTCAT', 'avulso', 'laudo', 1200, 750, 'fornecedor', 'fornecedor', 45, 'Por unidade'),
  ('TREIN_NR', 'Treinamento de NR (turma)', 'avulso', 'turma', 650, 380, 'fornecedor', 'fornecedor', 15, 'Até 20 pessoas'),
  ('VISITA_EXTRA', 'Visita técnica extra', 'avulso', 'visita', 350, 200, 'fornecedor', 'fornecedor', 7, null),
  ('UNID_EXTRA', 'Unidade adicional na gestão', 'avulso', 'unidade/mês', 120, 0, 'isg', 'isg', null, null),
  ('PPP_ANT', 'PPP anterior a 2023', 'avulso', 'documento', 150, 60, 'isg', 'isg', 10, null),
  ('DESLOC', 'Deslocamento fora da cobertura', 'adicional', 'km', 2.5, 1.8, 'fornecedor', 'fornecedor', null, null),
  ('URG', 'Atendimento de urgência', 'adicional', 'atendimento', 200, 120, 'fornecedor', 'fornecedor', 1, null)
on conflict (codigo) do nothing;

insert into tabelas_mensalidade (id, nome, vigente) values ('00000000-0000-4000-8000-000000000301', 'Tabela 2.0 (valores de exemplo)', true) on conflict do nothing;
insert into faixas_mensalidade (tabela_id, vidas_min, vidas_max, valor, valor_vida_adicional)
select '00000000-0000-4000-8000-000000000301', * from (values
  (1, 5, 230.00, 0), (6, 10, 320.00, 0), (11, 20, 450.00, 0), (21, 50, 690.00, 0), (51, 100, 1090.00, 0),
  (101, 200, 1690.00, 0), (201, 500, 2890.00, 0), (501, null, 2890.00, 4.90)) v
where not exists (select 1 from faixas_mensalidade where tabela_id = '00000000-0000-4000-8000-000000000301');

insert into organizacoes (id, tipo, nome, cnpj, municipio, uf) values
  ('00000000-0000-4000-8000-000000000030', 'indicador', 'Contábil Rio Ltda', '22333444000155', 'Rio de Janeiro', 'RJ')
on conflict (id) do nothing;

do $$
declare v_g uuid; v_org uuid; v_org2 uuid; v_c uuid;
begin
  if exists (select 1 from oportunidades) then return; end if;
  insert into grupos_economicos (nome, decisao) values ('Rede Sorriso Clínicas', 'centralizada') returning id into v_g;
  insert into organizacoes (tipo, nome, nome_fantasia, cnpj, segmento, municipio, uf, origem, status_conta, grupo_id, cnae, cnae_fonte, grau_risco, grau_fonte)
  values ('cliente', 'Sorriso Clínicas Odontológicas Ltda', 'Rede Sorriso', '33444555000166', 'Saúde · odontologia', 'Rio de Janeiro', 'RJ', 'indicação', 'negociacao', v_g,
          '8630-5/04 · Atividade odontológica', 'Informado pelo cliente', 3, 'Estimado pelo CNAE') returning id into v_org;
  insert into unidades (cliente_id, nome, endereco, municipio, uf, trabalhadores, trabalhadores_data_ref, trabalhadores_fonte) values
    (v_org, 'Unidade Barra', 'Av. das Américas, 500', 'Rio de Janeiro', 'RJ', 18, current_date - 5, 'Informado pelo decisor'),
    (v_org, 'Unidade Méier', 'Rua Dias da Cruz, 300', 'Rio de Janeiro', 'RJ', 12, current_date - 5, 'Informado pelo decisor');
  insert into contatos (nome, cargo, email, telefone, canal_preferido) values ('Juliana Castro', 'Sócia administradora', 'juliana@rede-sorriso.exemplo', '(21) 97000-1111', 'whatsapp') returning id into v_c;
  insert into contato_vinculos (contato_id, organizacao_id, papel) values (v_c, v_org, 'decisor'), (v_c, v_org, 'signatario');
  insert into oportunidades (organizacao_id, titulo, etapa, origem, canal, contato_id, necessidade, faixa_trabalhadores, vidas_estimadas, proxima_acao, proxima_data)
  values (v_org, 'Gestão de SST · Rede Sorriso (2 unidades)', 'diagnostico', 'indicação', 'whatsapp', v_c, 'Trocar de fornecedor: atrasos nos ASOs e no eSocial', '21 a 50', 30,
          'Montar proposta para as duas unidades', current_date + 2);
  insert into atividades_comerciais (oportunidade_id, organizacao_id, tipo, texto)
  select id, v_org, 'sistema', 'Lead registrado · origem: indicação' from oportunidades where organizacao_id = v_org;

  insert into organizacoes (tipo, nome, cnpj, municipio, uf, origem, status_conta) values ('cliente', 'Academia Movimento', null, 'Niterói', 'RJ', 'site', 'lead') returning id into v_org2;
  insert into contatos (nome, cargo, telefone) values ('Felipe Andrade', 'Gerente', '(21) 96000-2222') returning id into v_c;
  insert into contato_vinculos (contato_id, organizacao_id, papel) values (v_c, v_org2, 'decisor');
  insert into oportunidades (organizacao_id, titulo, etapa, origem, canal, contato_id, faixa_trabalhadores, proxima_acao, proxima_data)
  values (v_org2, 'Gestão de SST · Academia Movimento', 'novo_lead', 'site', 'formulário', v_c, '6 a 10', 'Ligar para qualificar', current_date - 1);
end $$;
