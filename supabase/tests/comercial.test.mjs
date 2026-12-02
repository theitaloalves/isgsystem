// Testa o bloco B (cadastro, funil, propostas e parceiros) num Postgres local (PGlite).
// Uso: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import { fileURLToPath } from 'url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const db = new PGlite();
let falhas = 0;
const ok = (c, m) => { if (!c) falhas++; console.log((c ? '✓ ' : '✗ FALHOU: ') + m); };
await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users (id uuid primary key, email text, last_sign_in_at timestamptz); create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
for (const f of fs.readdirSync(dir + 'migrations').sort()) await db.exec(fs.readFileSync(dir + 'migrations/' + f, 'utf8'));
await db.exec(fs.readFileSync(dir + 'seed.sql', 'utf8'));
await db.exec(`grant usage on schema public to anon, authenticated; grant select, insert, update, delete on all tables in schema public to authenticated;`);

const ISG = '00000000-0000-4000-8000-000000000001', C1 = '00000000-0000-4000-8000-000000000010', PARC = '00000000-0000-4000-8000-000000000030';
const U = { adm: 'b0000000-0000-4000-8000-000000000001', com: 'b0000000-0000-4000-8000-000000000002', ope: 'b0000000-0000-4000-8000-000000000003',
  parc: 'b0000000-0000-4000-8000-000000000004', parc2: 'b0000000-0000-4000-8000-000000000005', rh: 'b0000000-0000-4000-8000-000000000006' };
await db.exec(`
insert into organizacoes (id, tipo, nome) values ('00000000-0000-4000-8000-000000000031', 'indicador', 'RH Soluções');
insert into auth.users values ${Object.entries(U).map(([k, v]) => `('${v}','${k}@x')`).join(',')};
insert into vinculos (usuario_id, organizacao_id, papel) values
 ('${U.adm}','${ISG}','isg_admin'),('${U.com}','${ISG}','isg_comercial'),('${U.ope}','${ISG}','isg_operacao'),
 ('${U.parc}','${PARC}','parceiro_comercial'),('${U.parc2}','00000000-0000-4000-8000-000000000031','parceiro_comercial'),('${U.rh}','${C1}','cliente_rh');`);
async function as(user, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user}', false); set role authenticated;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); }
}
async function erro(p, m) { try { await p; ok(false, m); } catch (e) { ok(true, `${m} → ${e.message}`); } }
const one = (r) => r[0];

// visibilidade
ok((await as(U.rh, `select * from oportunidades`)).length === 0, 'RH do cliente não vê o funil');
ok((await as(U.rh, `select * from contatos`)).length === 0, 'RH do cliente não vê contatos comerciais');
ok((await as(U.ope, `select * from oportunidades`)).length === 2, 'Operação lê o funil');
await erro(as(U.ope, `select comercial_novo_lead('{"empresa":"X"}')`), 'Operação não registra leads');
ok((await as(U.parc, `select * from oportunidades`)).length === 0 && (await as(U.parc, `select * from propostas`)).length === 0, 'Parceiro não vê funil nem propostas');

// novo lead e regras de etapa
const op = one(await as(U.com, `select comercial_novo_lead($1) id`, [JSON.stringify({ empresa: 'Clínica Bem Estar', cnpj: '44.555.666/0001-77', municipio: 'Rio de Janeiro', uf: 'rj', origem: 'site', canal: 'whatsapp' })])).id;
ok(!!op, 'Comercial registra lead sem contato');
await erro(as(U.com, `select comercial_mover($1,'qualificado','{}')`, [op]), 'Qualificar sem necessidade é barrado');
await erro(as(U.com, `select comercial_mover($1,'qualificado',$2)`, [op, '{"necessidade":"Gestão completa","faixa_trabalhadores":"21 a 50"}']), 'Qualificar sem decisor é barrado');
const org = one(await as(U.com, `select organizacao_id from oportunidades where id=$1`, [op])).organizacao_id;
const ct = one(await as(U.com, `insert into contatos (nome, cargo) values ('Marta Lins','Diretora') returning id`)).id;
await as(U.com, `insert into contato_vinculos (contato_id, organizacao_id, papel) values ($1,$2,'decisor')`, [ct, org]);
await as(U.com, `select comercial_mover($1,'qualificado',$2)`, [op, '{"necessidade":"Gestão completa","faixa_trabalhadores":"21 a 50"}']);
ok(one(await as(U.com, `select etapa from oportunidades where id=$1`, [op])).etapa === 'qualificado', 'Com decisor, a oportunidade é qualificada');
await erro(as(U.com, `select comercial_mover($1,'diagnostico','{}')`, [op]), 'Diagnóstico sem roteiro é barrado');
await as(U.com, `select comercial_diagnostico($1,$2)`, [op, '{"unidades":"2","trabalhadores":"30","dor":"prazo"}']);
await as(U.com, `select comercial_mover($1,'diagnostico','{}')`, [op]);
await erro(as(U.com, `select comercial_proxima_acao($1,'',current_date)`, [op]), 'Próxima ação vazia é barrada');

// proposta: faixa, snapshot, trava e versões
await as(U.com, `insert into unidades (cliente_id, nome, trabalhadores) values ($1,'Matriz',18),($1,'Filial',12)`, [org]);
const p1 = one(await as(U.com, `select proposta_criar($1) id`, [op])).id;
let pr = one(await as(U.com, `select versao, vidas, mensalidade, array_length(unidades_cobertas,1) n from propostas where id=$1`, [p1]));
ok(pr.versao === 1 && pr.vidas === 30 && Number(pr.mensalidade) === 690 && pr.n === 2, `v1 com 30 vidas das 2 unidades → mensalidade ${pr.mensalidade}`);
const aso = one(await as(U.com, `select id from servicos where codigo='ASO'`)).id;
await as(U.com, `select proposta_item_adicionar($1,$2,30)`, [p1, aso]);
ok(Number(one(await as(U.com, `select valor_avulso from propostas where id=$1`, [p1])).valor_avulso) === 1800, 'Avulso: 30 ASOs somam R$ 1.800');
await as(U.adm, `update faixas_mensalidade set valor = 750 where vidas_min = 21`);
await as(U.com, `select proposta_definir($1,30,null,'Premissa',current_date+10)`, [p1]);
ok(Number(one(await as(U.com, `select mensalidade from propostas where id=$1`, [p1])).mensalidade) === 690, 'Proposta mantém a tabela da data em que foi criada');
await as(U.com, `update faixas_mensalidade set valor = 1`);
ok(Number(one(await as(U.adm, `select valor from faixas_mensalidade where vidas_min = 21`)).valor) === 750, 'Comercial não altera a tabela de preços (o banco ignora a tentativa)');
const v600 = (await db.query(`select interno.mensalidade(tabela_snapshot, 600) m from propostas where id=$1`, [p1])).rows[0].m;
ok(Number(v600) === 2890 + 99 * 4.9, `Acima de 500 vidas: base + vida adicional → ${v600}`);
await erro(as(U.com, `select proposta_enviar($1,'',current_date+10)`, [p1]), 'Enviar sem destinatário é barrado');
await as(U.com, `select proposta_enviar($1,'marta@bemestar.exemplo',current_date+10)`, [p1]);
ok(one(await as(U.com, `select etapa from oportunidades where id=$1`, [op])).etapa === 'proposta_enviada', 'Enviar a proposta move o funil');
await erro(db.query(`update propostas set mensalidade = 1 where id=$1`, [p1]), 'Proposta enviada não muda nem com acesso total ao banco');
await erro(as(U.com, `select proposta_item_adicionar($1,$2,1)`, [p1, aso]), 'Proposta enviada não aceita item novo');
const p2 = one(await as(U.com, `select proposta_nova_versao($1) id`, [p1])).id;
pr = one(await as(U.com, `select versao, mensalidade from propostas where id=$1`, [p2]));
ok(pr.versao === 2 && Number(pr.mensalidade) === 750, `v2 usa a tabela atual → ${pr.mensalidade}`);
await as(U.com, `select proposta_enviar($1,'marta@bemestar.exemplo',current_date+10)`, [p2]);
ok(one(await as(U.com, `select status from propostas where id=$1`, [p1])).status === 'substituida', 'Enviar a v2 substitui a v1');
await erro(as(U.com, `select comercial_mover($1,'ganho','{}')`, [op]), 'Ganho sem proposta aceita é barrado');
await as(U.com, `select proposta_decidir($1,true,null)`, [p2]);
const fim = one(await as(U.adm, `select o.etapa, g.status_conta from oportunidades o join organizacoes g on g.id=o.organizacao_id where o.id=$1`, [op]));
ok(fim.etapa === 'ganho' && fim.status_conta === 'cliente', 'Aceite: negócio ganho e empresa vira cliente');
ok((await as(U.adm, `select * from tarefas where acao='implantar' and ref_id=$1`, [p2])).length === 1, 'Aceite cria a tarefa de contrato e implantação');

// perda e adiamento
const op2 = one(await as(U.com, `select id from oportunidades where titulo like '%Academia%'`)).id;
await erro(as(U.com, `select comercial_mover($1,'perdido','{}')`, [op2]), 'Perda sem motivo é barrada');
await as(U.com, `select comercial_mover($1,'perdido','{"motivo_perda":"preco","motivo_detalhe":"Achou caro para 8 vidas"}')`, [op2]);
ok(one(await as(U.com, `select motivo_perda from oportunidades where id=$1`, [op2])).motivo_perda === 'preco', 'Perda registra o motivo estruturado');

// parceiros
const ind = one(await as(U.parc, `select parceiro_indicar($1) id`, [JSON.stringify({ empresa: 'Padaria Doce Lar', cnpj: '55.666.777/0001-88', contato_nome: 'Seu Antônio', cidade: 'Rio de Janeiro' })])).id;
ok(!!ind, 'Parceiro registra indicação');
await erro(as(U.parc2, `select parceiro_indicar($1)`, [JSON.stringify({ empresa: 'Padaria Doce Lar', cnpj: '55666777000188' })]), 'Segunda indicação do mesmo CNPJ é recusada (quem registrou primeiro leva)');
await erro(as(U.parc2, `select parceiro_indicar($1)`, [JSON.stringify({ empresa: 'Bem Estar', cnpj: '44555666000177' })]), 'Indicar quem já é cliente é recusado');
ok((await as(U.parc2, `select * from indicacoes`)).length === 0, 'Parceiro não vê indicações dos outros');
ok((await as(U.adm, `select * from tarefas where acao='lead'`)).length === 1, 'Indicação vira lead e tarefa para a ISG');
// converte a indicação e confere o extrato
const opi = one(await as(U.com, `select oportunidade_id from indicacoes where id=$1`, [ind])).oportunidade_id;
const orgi = one(await as(U.com, `select organizacao_id from oportunidades where id=$1`, [opi])).organizacao_id;
await as(U.com, `insert into unidades (cliente_id, nome, trabalhadores) values ($1,'Loja',8)`, [orgi]);
const pi = one(await as(U.com, `select proposta_criar($1) id`, [opi])).id;
await as(U.com, `select proposta_enviar($1,'antonio@exemplo',current_date+5)`, [pi]);
await as(U.com, `select proposta_decidir($1,true,null)`, [pi]);
const ext = one(await as(U.parc, `select * from parceiro_extrato()`));
ok(ext.situacao === 'convertida' && Number(ext.comissao_mensal) === 16, `Extrato: indicação convertida, comissão de 5% sobre a mensalidade de gestão → R$ ${ext.comissao_mensal}`);
ok((await as(U.parc2, `select * from parceiro_extrato()`)).length === 0, 'Extrato de outro parceiro vem vazio');

// Contrato e implantação do cliente indicado
const F = '00000000-0000-4000-8000-000000000002';
await erro(as(U.rh, `select isg_criar_contrato($1,date_trunc('month',current_date)::date,10::smallint,12::smallint)`, [pi]), 'RH não cria contrato');
const ctr = one(await as(U.adm, `select isg_criar_contrato($1,date_trunc('month',current_date)::date,10::smallint,12::smallint) id`, [pi])).id;
ok((await as(U.adm, `select * from tarefas where acao='implantar' and ref_id=$1 and not feito`, [pi])).length === 0, 'Contrato fecha a tarefa da proposta aceita');
ok((await as(U.adm, `select * from tarefas where acao='implantacao' and ref_id=$1 and not feito`, [ctr])).length === 1, 'Implantação entra na fila');
await erro(as(U.adm, `select isg_criar_contrato($1,current_date,10::smallint,12::smallint)`, [pi]), 'Não cria dois contratos vigentes');
await erro(as(U.adm, `select isg_concluir_implantacao($1)`, [ctr]), 'Implantação não conclui sem função e clínica');
await as(U.adm, `select copiar_funcao_modelo($1,'atendente')`, [orgi]);
await as(U.adm, `insert into atribuicoes (fornecedor_id, cliente_id) values ($1,$2)`, [F, orgi]);
const linhasImp = [
  { nome: 'Ana Lima', cpf: '529.982.247-25', funcao: 'atendente', ultimo_aso: new Date(Date.now() - 710 * 864e5).toISOString().slice(0, 10) },
  { nome: 'Bia Reis', cpf: '123', funcao: 'Atendente' },
  { nome: 'Caio Melo', cpf: '111.444.777-35', funcao: 'Piloto' },
  { nome: 'Davi Cruz', cpf: '935.411.347-80', funcao: 'Atendente' }];
const sim = one(await as(U.adm, `select isg_importar_trabalhadores($1,$2,true) r`, [orgi, JSON.stringify(linhasImp)])).r;
ok(sim.simulacao && sim.criados === 2 && sim.ok.length === 2 && (await as(U.adm, `select * from trabalhadores where cliente_id=$1`, [orgi])).length === 0, 'Prévia da importação mostra o resultado sem gravar nada');
const imp = one(await as(U.adm, `select isg_importar_trabalhadores($1,$2) r`, [orgi, JSON.stringify([
  { nome: 'Ana Lima', cpf: '529.982.247-25', funcao: 'atendente', ultimo_aso: new Date(Date.now() - 710 * 864e5).toISOString().slice(0, 10) },
  { nome: 'Bia Reis', cpf: '123', funcao: 'Atendente' },
  { nome: 'Caio Melo', cpf: '111.444.777-35', funcao: 'Piloto' },
  { nome: 'Davi Cruz', cpf: '935.411.347-80', funcao: 'Atendente' }])])).r;
ok(imp.criados === 2 && imp.erros.length === 2, `Importação: 2 criados, 2 recusados com motivo (${imp.erros.map(e => e.motivo).join(' / ')})`);
await erro(as(U.rh, `select isg_importar_trabalhadores($1,'[]')`, [orgi]), 'RH de outro cliente não importa');
await as(U.adm, `select isg_concluir_implantacao($1)`, [ctr]);
ok(one(await as(U.adm, `select status from contratos where id=$1`, [ctr])).status === 'ativo', 'Implantação concluída: contrato ativo');

// Vencimentos e periódico
const venc = await as(U.adm, `select nome, proximo_aso, pedido_aberto from vw_vencimentos where cliente_id=$1 order by nome`, [orgi]);
ok(venc.length === 2 && venc[0].proximo_aso && !venc[1].proximo_aso, 'Vencimentos: quem tem ASO importado tem próxima data; quem não tem aparece sem data');
const ana = one(await as(U.adm, `select id from trabalhadores where cpf='52998224725'`)).id;
const ped = one(await as(U.adm, `select isg_pedir_exame($1,'periodico') id`, [ana])).id;
ok((await as(U.adm, `select * from tarefas where ref_id=$1 and acao='gerar_os'`, [ped])).length === 1, 'Pedido de periódico vira "Gerar OS" na fila');
await erro(as(U.adm, `select isg_pedir_exame($1,'periodico')`, [ana]), 'Não duplica pedido em andamento');
await erro(as(U.rh, `select rh_pedir_desligamento($1,current_date,'x')`, [ana]), 'RH de outro cliente não pede desligamento');
const os = one(await as(U.adm, `select isg_gerar_os($1,$2,current_date+5) id`, [ped, F])).id;
ok(one(await as(U.adm, `select aso_tipo from ordens_servico where id=$1`, [os])).aso_tipo === 'Periódico', 'OS do periódico sai como ASO periódico');

// Documentos
const doc = one(await as(U.adm, `select isg_registrar_documento($1,null,'PGR','PGR 2026',current_date,current_date+365,'Eng. Paula','x/pgr.pdf',null) id`, [orgi])).id;
ok(one(await as(U.adm, `select pode_baixar_documento($1) p`, [doc])).p === 'x/pgr.pdf', 'ISG baixa o documento');
ok(one(await as(U.rh, `select pode_baixar_documento($1) p`, [doc])).p === null, 'RH de outro cliente não baixa');
await erro(as(U.rh, `select isg_registrar_documento($1,null,'PGR','x',null,null,null,null,null)`, [orgi]), 'RH não registra documento');
const doc2 = one(await as(U.adm, `select isg_registrar_documento($1,null,'PGR','PGR 2027',current_date,current_date+365,null,null,$2) id`, [orgi, doc])).id;
ok(one(await as(U.adm, `select substituido from documentos where id=$1`, [doc])).substituido === true, 'Nova versão marca a anterior como substituída');

// Financeiro
await erro(as(U.ope, `select isg_gerar_faturas(current_date)`), 'Operação não gera faturas');
const nfat = one(await as(U.adm, `select isg_gerar_faturas(current_date) n`)).n;
const fat = one(await as(U.adm, `select * from faturas where contrato_id=$1`, [ctr]));
const mens = one(await as(U.adm, `select mensalidade from contratos where id=$1`, [ctr])).mensalidade;
ok(nfat === 1 && Number(fat.valor_total) === Number(mens), `Fatura do mês gerada com a mensalidade (R$ ${fat.valor_total}), vencimento ${fat.vencimento.toISOString?.().slice(0, 10) ?? fat.vencimento}`);
ok(one(await as(U.adm, `select isg_gerar_faturas(current_date) n`)).n === 0, 'Gerar de novo não duplica');
await as(U.adm, `select isg_fatura_item($1,'Visita extra',350,1)`, [fat.id]);
ok(Number(one(await as(U.adm, `select valor_total from faturas where id=$1`, [fat.id])).valor_total) === Number(mens) + 350, 'Item avulso soma no total');
await as(U.adm, `select isg_fatura_status($1,'paga',current_date)`, [fat.id]);
const com = await as(U.adm, `select * from comissoes(current_date)`);
ok(com.length === 1 && Number(com[0].comissao) === Math.round(Number(mens) * 5) / 100, `Comissão do parceiro sobre a mensalidade paga → R$ ${com[0]?.comissao}`);
ok((await as(U.parc, `select * from comissoes(null)`)).length === 1 && (await as(U.parc2, `select * from comissoes(null)`)).length === 0, 'Cada parceiro vê só a própria comissão');
ok((await as(U.rh, `select * from faturas`)).length === 0, 'RH não vê faturas');
await erro(as(U.adm, `select isg_fatura_status($1,'cancelada',null)`, [fat.id]), 'Fatura paga não é cancelada direto');

// isolamento da operação continua valendo
ok((await as(U.rh, `select * from vw_trabalhadores where cliente_id=$1`, [C1])).length === 10, 'RH segue vendo só os próprios funcionários');
await as(U.adm, `select registrar_acesso('asos', gen_random_uuid(), '{"motivo":"teste"}')`);
ok((await as(U.adm, `select count(*)::int n from audit_log where acao='acesso'`))[0].n === 1, 'Log de acesso registra quem abriu o quê');

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes do bloco B passaram');
process.exit(falhas ? 1 : 0);
