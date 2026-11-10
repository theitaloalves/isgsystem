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
