// Testa migrações, permissões (RLS) e o fluxo de admissão num Postgres local (PGlite), simulando o Supabase.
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
create schema auth;
create table auth.users (id uuid primary key, email text, last_sign_in_at timestamptz);
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
`);
for (const f of fs.readdirSync(dir + 'migrations').sort()) { await db.exec(fs.readFileSync(dir + 'migrations/' + f, 'utf8')); }
await db.exec(fs.readFileSync(dir + 'seed.sql', 'utf8'));
// grants padrão do Supabase
await db.exec(`grant usage on schema public to anon, authenticated; grant select on all tables in schema public to authenticated;`);
const C1 = '00000000-0000-4000-8000-000000000010', F = '00000000-0000-4000-8000-000000000002', ISG = '00000000-0000-4000-8000-000000000001';
const U = { isg: 'a0000000-0000-4000-8000-000000000001', gestor: 'a0000000-0000-4000-8000-000000000002', medica: 'a0000000-0000-4000-8000-000000000003', rh: 'a0000000-0000-4000-8000-000000000004', rh2: 'a0000000-0000-4000-8000-000000000005' };
await db.exec(`
insert into organizacoes (id,tipo,nome,cnpj) values ('00000000-0000-4000-8000-000000000020','cliente','Outra Empresa','11111111000111');
insert into auth.users values ${Object.entries(U).map(([k, v]) => `('${v}','${k}@x')`).join(',')};
insert into vinculos (usuario_id, organizacao_id, papel) values
 ('${U.isg}','${ISG}','isg_admin'),('${U.gestor}','${F}','fornecedor_gestor'),('${U.medica}','${F}','medico'),
 ('${U.rh}','${C1}','cliente_rh'),('${U.rh2}','00000000-0000-4000-8000-000000000020','cliente_rh');`);
async function as(user, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user || ''}', false); set role ${user ? 'authenticated' : 'anon'};`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); }
}
async function expectErr(p, m) { try { await p; ok(false, m); } catch (e) { ok(true, m + ' → ' + e.message); } }
const one = r => r[0];

// RH admite
const funcao = one(await as(U.rh, `select id from funcoes where cliente_id=$1 and modelo_id='aux_cozinha'`, [C1])).id;
const r = one(await as(U.rh, `select rh_admitir($1,'Ana Souza','321.654.987-00','(21) 98765-4321','00000000-0000-4000-8000-000000000101',$2,current_date+7) r`, [C1, funcao])).r;
ok(r.token && r.token.length === 64, 'RH admitiu e recebeu token de 64 caracteres');
await expectErr(as(U.rh2, `select rh_admitir($1,'X','11122233399',null,null,$2,current_date)`, [C1, funcao]), 'RH de outra empresa não admite');
ok((await as(U.rh2, `select * from trabalhadores where cliente_id=$1`, [C1])).length === 0, 'RH de outra empresa não vê funcionários');
ok((await as(U.rh, `select * from trabalhadores where cliente_id=$1`, [C1])).length === 11, 'RH vê os 11 funcionários da própria empresa');
ok((await as(U.medica, `select * from trabalhadores`)).length === 0, 'Médica não vê funcionários sem OS dela');
ok((await as(U.rh, `select * from eventos_esocial`)).length === 0 && (await as(U.rh, `select * from tarefas`)).length === 0, 'RH não vê eSocial nem tarefas da ISG');
ok((await as(null, `select * from trabalhadores`).catch(() => [])).length === 0, 'Anônimo não lê tabelas');
await expectErr(as(null, `select funcionario_resumo('token-falso')`), 'Link falso é recusado');
// funcionário
const res = one(await as(null, `select funcionario_resumo($1) r`, [r.token])).r;
ok(res.nome === 'Ana Souza' && res.pedido.etapa === 'precadastro' && res.cpf_final === '00', 'Funcionário vê o próprio resumo pelo link (CPF mascarado)');
await as(null, `select funcionario_precadastro($1,'Ana Souza','1996-05-12','22250-040','Rua X, 1',true)`, [r.token]);
await expectErr(as(null, `select funcionario_precadastro($1,'Ana','1996-05-12','1','x',true)`, [r.token]), 'Pré-cadastro não é enviado duas vezes');
const tarefa = one(await as(U.isg, `select * from tarefas where ref_id=$1 and not feito`, [r.pedido_id]));
ok(tarefa?.acao === 'gerar_os', 'ISG recebe a tarefa "gerar_os"');
// ISG gera OS
await expectErr(as(U.rh, `select isg_gerar_os($1,$2,current_date+5)`, [r.pedido_id, F]), 'RH não gera OS');
const os = one(await as(U.isg, `select isg_gerar_os($1,$2,current_date+5) id`, [r.pedido_id, F])).id;
const ex = await as(U.isg, `select exame from os_exames where os_id=$1 order by 1`, [os]);
ok(ex.length === 3, 'OS saiu com os 3 exames do protocolo: ' + ex.map(x => x.exame).join(', '));
ok((await as(U.medica, `select * from ordens_servico where id=$1`, [os])).length === 0, 'Médica ainda não vê a OS (não foi distribuída)');
ok((await as(U.gestor, `select * from ordens_servico where id=$1`, [os])).length === 1, 'Gestor da clínica vê a OS');
// agenda
await expectErr(as(U.medica, `select fornecedor_agendar($1,$2,current_date+1,'08:30')`, [os, U.medica]), 'Médica não agenda (só o gestor)');
await as(U.gestor, `select fornecedor_agendar($1,$2,current_date+1,'08:30')`, [os, U.medica]);
ok((await as(U.medica, `select * from trabalhadores`)).length === 1, 'Médica passa a ver só a funcionária da OS dela');
const res2 = one(await as(null, `select funcionario_resumo($1) r`, [r.token])).r;
ok(res2.exame?.hora === '08:30' && res2.exame.jejum === true, 'Funcionário vê data, hora e aviso de jejum');
// médica registra
await as(U.medica, `select medico_registrar_aso($1,current_date,'Dra. Helena Prado','CRM-RJ 520000000','apto','Pressão no limite, reavaliar no periódico','asos/x.pdf')`, [os]);
ok((await as(U.rh, `select * from aso_observacao_restrita`)).length === 0, 'RH não vê a observação do médico');
ok((await as(U.isg, `select * from aso_observacao_restrita`)).length === 1, 'ISG vê a observação do médico');
ok((await as(U.gestor, `select * from aso_observacao_restrita`)).length === 0, 'Gestor da clínica não vê a observação da médica');
// devolver e reenviar
await as(U.isg, `select isg_devolver_os($1,'CRM ilegível')`, [os]);
ok(one(await as(U.medica, `select status, motivo_devolucao from ordens_servico where id=$1`, [os])).status === 'devolvida', 'ISG devolve com motivo');
await as(U.medica, `select medico_registrar_aso($1,current_date,'Dra. Helena Prado','CRM-RJ 520000000','apto','',null)`, [os]);
// ISG confirma
const n = one(await as(U.isg, `select isg_confirmar_aso($1) n`, [os])).n;
ok(n === 2, 'ISG confirma e gera S-2220 e S-2240');
const evs = await as(U.isg, `select id, tipo, payload from eventos_esocial where pedido_id=$1 order by tipo desc`, [r.pedido_id]);
ok(evs[1].payload.exMedOcup.tpExameOcup === 0 && evs[1].payload.exMedOcup.aso.exame.length === 3, 'Payload do S-2220: admissional com 3 exames');
ok(evs[0].payload.infoExpRisco.agNoc[0].codAgNoc === '09.01.001', 'Payload do S-2240: código da Tabela 24 da função');
// transmissão
await expectErr(as(U.rh, `select isg_registrar_transmissao($1,true,'1.1.1',null)`, [evs[0].id]), 'RH não transmite');
await as(U.isg, `select isg_registrar_transmissao($1,false,null,'Erro de teste')`, [evs[0].id]);
await as(U.isg, `select isg_reabrir_evento($1,null)`, [evs[0].id]);
await as(U.isg, `select isg_registrar_transmissao($1,true,'1.1.0001',null)`, [evs[0].id]);
const fim = one(await as(U.isg, `select isg_registrar_transmissao($1,true,'1.1.0002',null) r`, [evs[1].id])).r;
ok(fim === 'concluido', 'Quando todos os eventos são aceitos, o pedido conclui');
const t = one(await as(U.rh, `select * from vw_trabalhadores where id=$1`, [r.trabalhador_id]));
ok(t.status === 'ativo' && t.ultimo_aso_tipo === 'Admissional' && t.proximo_aso, 'RH vê a funcionária ativa, com ASO e próximo exame: ' + t.proximo_aso);
const log = await as(U.rh, `select texto from pedido_log where pedido_id=$1 order by id`, [r.pedido_id]);
console.log('  histórico:', log.map(x => x.texto).join(' | '));
ok((await as(U.isg, `select * from tarefas where not feito`)).length === 0, 'Caixa da ISG fica vazia ao concluir (inclusive a tarefa do evento rejeitado)');
ok((await as(U.isg, `select count(*)::int n from audit_log`))[0].n >= 6, 'Auditoria registrou as ações');

// ISG registra em nome da clínica o que chegou por WhatsApp
const r2 = one(await as(U.rh, `select rh_admitir($1,'Bruno Lima','111.444.777-35',null,'00000000-0000-4000-8000-000000000101',$2,current_date+7) r`, [C1, funcao])).r;
await as(null, `select funcionario_precadastro($1,'Bruno Lima','1990-02-01','22250-040','Rua Y, 2',true)`, [r2.token]);
const os2 = one(await as(U.isg, `select isg_gerar_os($1,$2,current_date+5) id`, [r2.pedido_id, F])).id;
await expectErr(as(U.rh, `select isg_registrar_agendamento($1,current_date+1,'09:00','WhatsApp')`, [os2]), 'RH não registra agendamento pela clínica');
await expectErr(as(U.isg, `select isg_registrar_agendamento($1,current_date+1,'09:00','')`, [os2]), 'ISG precisa dizer como a clínica avisou');
await as(U.isg, `select isg_registrar_agendamento($1,current_date+1,'09:00','WhatsApp')`, [os2]);
const o2 = one(await as(U.isg, `select status, canal_registro, profissional_id from ordens_servico where id=$1`, [os2]));
ok(o2.status === 'agendada' && o2.canal_registro === 'WhatsApp' && o2.profissional_id === null, 'ISG agenda pela clínica sem precisar de médico cadastrado');
await expectErr(as(U.rh, `select isg_registrar_aso($1,current_date,'Dr. Paulo','CRM-RJ 1','apto','',null,'E-mail')`, [os2]), 'RH não lança ASO');
await as(U.isg, `select isg_registrar_aso($1,current_date,'Dr. Paulo Reis','CRM-RJ 5200001','apto','','asos/y.pdf','E-mail da clínica')`, [os2]);
ok(one(await as(U.isg, `select status from ordens_servico where id=$1`, [os2])).status === 'entregue', 'ASO lançado pela ISG vai para conferência');
ok(one(await as(U.isg, `select canal_registro from asos where os_id=$1`, [os2])).canal_registro === 'E-mail da clínica', 'Canal do ASO fica registrado');
ok((await as(U.isg, `select * from tarefas where ref_id=$1 and acao='conferir_aso' and not feito`, [os2])).length === 1, 'Conferência do ASO entra na fila');
const log2 = await as(U.rh, `select texto from pedido_log where pedido_id=$1 order by id`, [r2.pedido_id]);
ok(log2.some(x => x.texto.includes('WhatsApp')), 'Histórico do RH mostra que a ISG registrou pela clínica');

// Fatura cobra os exames conferidos no mês
await db.query(`insert into contratos (cliente_id, inicio, mensalidade, status) values ($1, date_trunc('month', current_date), 450, 'ativo')`, [C1]);
await as(U.isg, `select isg_gerar_faturas(current_date)`);
const itens = await as(U.isg, `select fi.* from fatura_itens fi join faturas f on f.id=fi.fatura_id where f.cliente_id=$1 order by categoria`, [C1]);
const exame = itens.find(i => i.categoria === 'exame');
ok(itens.length === 2 && exame?.os_id === os && Number(exame.total) === 120, `Fatura: mensalidade + ASO da Ana com 3 exames (R$ ${exame?.total}: ${exame?.descricao})`);

// Usuários e acessos
ok(one(await as(U.isg, `select admin_usuario_por_email('RH@x') id`)).id === U.rh, 'Gestão geral acha login pelo e-mail (sem diferenciar maiúsculas)');
await expectErr(as(U.rh, `select admin_usuario_por_email('isg@x')`), 'RH não consulta logins');
await expectErr(as(U.isg, `select admin_conceder_acesso($1,'Rita','rh2@x','medico',$2)`, [U.rh2, C1]), 'Médico não pode ser ligado a uma empresa cliente');
await as(U.isg, `select admin_conceder_acesso($1,'Rita RH','rh2@x','cliente_rh',$2)`, [U.rh2, C1]);
ok((await as(U.rh2, `select * from trabalhadores where cliente_id=$1`, [C1])).length > 0, 'Novo acesso de RH passa a ver os funcionários do cliente');
const lista = await as(U.isg, `select * from admin_lista_acessos()`);
ok(lista.some(l => l.email === 'rh2@x' && l.organizacao_id === C1), 'Lista de acessos mostra o novo vínculo');
await expectErr(as(U.rh, `select * from admin_lista_acessos()`), 'RH não vê a lista de acessos');
const vinc = lista.find(l => l.email === 'rh2@x' && l.organizacao_id === C1).vinculo;
await as(U.isg, `select admin_revogar_acesso($1)`, [vinc]);
ok((await as(U.rh2, `select * from trabalhadores where cliente_id=$1`, [C1])).length === 0, 'Acesso retirado deixa de ver os dados');
const meu = lista.find(l => l.usuario === U.isg && l.papel === 'isg_admin').vinculo;
await expectErr(as(U.isg, `select admin_revogar_acesso($1)`, [meu]), 'Ninguém tira o próprio acesso de gestão geral');

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram');
process.exit(falhas ? 1 : 0);
