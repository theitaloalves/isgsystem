import Link from 'next/link';
import type { ReactNode } from 'react';
import { exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro, hoje, somarDias } from '@/lib/formato';
import { ETAPAS_FUNIL } from '@/lib/comercial';
import { Icone } from '@/components/Icone';

export const metadata = { title: 'Visão geral' };

const mesISO = (d: string, delta = 0) => { const x = new Date(`${d.slice(0, 7)}-01T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + delta); return x.toISOString().slice(0, 10); };
const nomeMes = (iso: string, longo = false) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { month: longo ? 'long' : 'short', timeZone: 'UTC' }).replace('.', '');
const soma = (xs: { valor_total?: number | string | null; mensalidade?: number | string | null }[], k: 'valor_total' | 'mensalidade') => xs.reduce((a, x) => a + Number(x[k] ?? 0), 0);

function Linha({ href, cor, rotulo, sub, n }: { href?: string; cor?: string; rotulo: ReactNode; sub?: ReactNode; n: ReactNode }) {
  const corpo = (<><span className="dot" /><span className="r"><span>{rotulo}</span>{sub && <><br /><span className="small faint">{sub}</span></>}</span><b className="n">{n}</b></>);
  return href ? <Link className={`linha-res ${cor ?? ''}`} href={href}>{corpo}</Link> : <div className={`linha-res ${cor ?? ''}`}>{corpo}</div>;
}

export default async function VisaoGeral() {
  const s = await exigir(...INTERNO);
  const papel = s.ativo.papel;
  const verFin = papel === 'isg_admin' || papel === 'isg_financeiro';
  const verOp = papel === 'isg_admin' || papel === 'isg_operacao';
  const verCom = papel === 'isg_admin' || papel === 'isg_comercial';
  const d = hoje(); const mes = mesISO(d); const inicio6 = mesISO(d, -5); const em30 = somarDias(d, 30);
  const supabase = await supabaseServidor();
  const vazio = Promise.resolve({ data: [] as never[], count: 0 });

  const [contratos, trabs, faturas, abertas, tarefas, oss, conferidos, venc, docs, esocial, ops, comissoes] = await Promise.all([
    supabase.from('contratos').select('id, cliente_id, status, mensalidade, cliente:organizacoes!contratos_cliente_id_fkey(nome, nome_fantasia)').neq('status', 'encerrado'),
    supabase.from('trabalhadores').select('cliente_id, status').in('status', ['ativo', 'admissao', 'afastado']),
    verFin ? supabase.from('faturas').select('competencia, valor_total, status').gte('competencia', inicio6).neq('status', 'cancelada') : vazio,
    verFin ? supabase.from('faturas').select('valor_total, vencimento').eq('status', 'aberta') : vazio,
    verOp ? supabase.from('tarefas').select('grupo').eq('feito', false) : vazio,
    verOp ? supabase.from('ordens_servico').select('prazo, status').in('status', ['nova', 'agendada', 'devolvida']) : vazio,
    verOp ? supabase.from('asos').select('id', { count: 'exact', head: true }).eq('conferido', true).gte('data_exame', mes).neq('crm', '—') : vazio,
    verOp ? supabase.from('vw_vencimentos').select('cliente_id, proximo_aso, pedido_aberto').lte('proximo_aso', em30) : vazio,
    verOp ? supabase.from('documentos').select('validade').eq('substituido', false).lte('validade', somarDias(d, 60)) : vazio,
    verOp ? supabase.from('eventos_esocial').select('status').in('status', ['conferido', 'rejeitado']) : vazio,
    verCom ? supabase.from('oportunidades').select('etapa, criado_em, movimentada_em') : vazio,
    verFin ? supabase.rpc('comissoes', { p_competencia: mes }) : vazio
  ]);

  const ctr = (contratos.data ?? []) as unknown as { id: string; cliente_id: string; status: string; mensalidade: number; cliente: { nome: string; nome_fantasia: string | null } }[];
  const ativos = ctr.filter((c) => c.status === 'ativo'); const implantando = ctr.filter((c) => c.status === 'implantacao');
  const mrr = soma(ctr, 'mensalidade');
  const vidas = (trabs.data ?? []).filter((t) => t.status === 'ativo').length;
  const vidasPor = new Map<string, number>(); (trabs.data ?? []).forEach((t) => t.status === 'ativo' && vidasPor.set(t.cliente_id, (vidasPor.get(t.cliente_id) ?? 0) + 1));
  const vencPor = new Map<string, number>(); ((venc.data ?? []) as { cliente_id: string }[]).forEach((v) => vencPor.set(v.cliente_id, (vencPor.get(v.cliente_id) ?? 0) + 1));

  const fats = (faturas.data ?? []) as { competencia: string; valor_total: number; status: string }[];
  const meses = Array.from({ length: 6 }, (_, i) => mesISO(d, i - 5));
  const porMes = meses.map((m) => { const fs = fats.filter((f) => f.competencia === m); return { m, total: soma(fs, 'valor_total'), pago: soma(fs.filter((f) => f.status === 'paga'), 'valor_total') }; });
  const maxMes = Math.max(1, ...porMes.map((x) => x.total), mrr);
  const doMes = porMes[5];
  const ab = (abertas.data ?? []) as { valor_total: number; vencimento: string }[];
  const vencidas = ab.filter((f) => f.vencimento < d);
  const totalComissao = ((comissoes.data ?? []) as { comissao: number }[]).reduce((a, c) => a + Number(c.comissao), 0);

  const tar = (tarefas.data ?? []) as { grupo: string }[];
  const n = (g: string) => tar.filter((t) => t.grupo === g).length;
  const osAb = (oss.data ?? []) as { prazo: string; status: string }[];
  const osAtras = osAb.filter((o) => o.prazo < d).length;
  const vencidosAso = ((venc.data ?? []) as { proximo_aso: string; pedido_aberto: boolean }[]);
  const docsV = (docs.data ?? []) as { validade: string }[];
  const evs = (esocial.data ?? []) as { status: string }[];

  const opsL = (ops.data ?? []) as { etapa: string; criado_em: string; movimentada_em: string }[];
  const abertasFunil = ETAPAS_FUNIL.filter((e) => !['ganho', 'perdido', 'adiado'].includes(e.id)).map((e) => ({ ...e, n: opsL.filter((o) => o.etapa === e.id).length }));
  const maxFunil = Math.max(1, ...abertasFunil.map((e) => e.n));
  const ganhosMes = opsL.filter((o) => o.etapa === 'ganho' && o.movimentada_em >= mes).length;
  const leadsMes = opsL.filter((o) => o.criado_em >= mes).length;
  const urgentes = n('urgente') + osAtras;

  const kpi = (rotulo: string, valor: ReactNode, sub: string, icone: string, cor: string, href?: string) => {
    const corpo = <><span className="l">{rotulo}</span><span className="k"><Icone nome={icone} pequeno /></span><span className="v">{valor}</span><span className="s">{sub}</span></>;
    return href ? <Link className={`kpi ${cor}`} href={href}>{corpo}</Link> : <div className={`kpi ${cor}`}>{corpo}</div>;
  };

  return (
    <div className="wrap">
      <div className="head">
        <div><p className="eb">Visão geral</p><h1>ISG Gestão de SST</h1>
          <p style={{ textTransform: 'none' }}>Resumo da empresa em {new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.</p></div>
        {verOp && <Link className="btn pri" href="/isg">Abrir a fila de ações</Link>}
      </div>

      <div className="kpis">
        {verFin ? kpi('Receita recorrente', dinheiro(mrr), 'Mensalidades dos contratos vigentes', 'wallet', 't-green', '/implantacao')
          : kpi('Contratos vigentes', ctr.length, `${implantando.length} em implantação`, 'flag', 't-green', '/implantacao')}
        {kpi('Clientes atendidos', ativos.length, implantando.length ? `+ ${implantando.length} em implantação` : 'Todos operando', 'bld', 't-blue', '/implantacao')}
        {kpi('Vidas atendidas', vidas, 'Funcionários ativos nos clientes', 'users', 't-purple', '/trabalhadores')}
        {verOp ? kpi('Urgente agora', urgentes, urgentes ? 'Itens vermelhos na fila' : 'Nada urgente', 'alert', urgentes ? 't-red' : 't-green', '/isg?g=urgente')
          : kpi('Faturas vencidas', vencidas.length, dinheiro(soma(vencidas, 'valor_total')), 'alert', vencidas.length ? 't-red' : 't-green', '/financeiro')}
      </div>

      <div className="painel">
        {verFin && (
          <section className="card c8">
            <div className="card-h"><div><h2>Financeiro</h2><p>Faturado nos últimos 6 meses · <span className="c-ok">verde = recebido</span></p></div><Link className="btn sm" href="/financeiro">Faturas</Link></div>
            <div className="barras" aria-label="Faturamento por mês">
              {porMes.map((x) => (
                <div className="b" key={x.m} title={`${nomeMes(x.m, true)}: ${dinheiro(x.total)} faturado, ${dinheiro(x.pago)} recebido`}>
                  <em>{x.total ? dinheiro(x.total).replace(',00', '') : ''}</em>
                  <span style={{ display: 'flex', gap: 3, alignItems: 'flex-end', width: '100%', justifyContent: 'center', height: '100%' }}>
                    <i style={{ height: `${(x.total / maxMes) * 100}%` }} /><i className="pago" style={{ height: `${(x.pago / maxMes) * 100}%` }} />
                  </span>
                  <small>{nomeMes(x.m)}</small>
                </div>
              ))}
            </div>
            <div className="kpis" style={{ padding: 16 }}>
              <div><span className="small muted">Faturado no mês</span><br /><b className="num">{dinheiro(doMes.total)}</b></div>
              <div><span className="small muted">Recebido no mês</span><br /><b className="num c-ok">{dinheiro(doMes.pago)}</b></div>
              <div><span className="small muted">Em aberto</span><br /><b className="num">{dinheiro(soma(ab, 'valor_total'))}</b></div>
              <div><span className="small muted">Vencido</span><br /><b className={`num ${vencidas.length ? 'c-bad' : ''}`}>{dinheiro(soma(vencidas, 'valor_total'))}</b></div>
            </div>
          </section>
        )}

        {verOp && (
          <section className={`card ${verFin ? 'c4' : 'c6'}`}>
            <div className="card-h"><div><h2>Operação</h2><p>O que está esperando a ISG</p></div></div>
            <Linha href="/isg?g=urgente" cor={urgentes ? 't-red' : 't-green'} rotulo="Urgentes e atrasados" n={urgentes} />
            <Linha href="/isg?g=conferir" cor="t-orange" rotulo="ASOs para conferir" n={n('conferir')} />
            <Linha href="/isg?g=atribuir" cor="t-amber" rotulo="Para encaminhar" sub="OS, contratos e implantações" n={n('atribuir')} />
            <Linha href="/isg?g=terceiros" cor="t-blue" rotulo="Com as clínicas" sub={osAtras ? `${osAtras} com prazo vencido` : 'Todas no prazo'} n={osAb.length} />
            <Linha href="/isg/esocial" cor={evs.some((e) => e.status === 'rejeitado') ? 't-red' : 't-purple'} rotulo="eSocial para transmitir" n={evs.length} />
            <Linha cor="t-green" rotulo="ASOs conferidos no mês" n={conferidos.count ?? 0} />
          </section>
        )}

        {verOp && (
          <section className={`card ${verFin ? 'c4' : 'c6'}`}>
            <div className="card-h"><div><h2>Prazos</h2><p>Próximos 30 a 60 dias</p></div></div>
            <Linha href="/trabalhadores?v=vencendo" cor={vencidosAso.some((v) => v.proximo_aso < d) ? 't-red' : 't-amber'} rotulo="Periódicos vencendo em 30 dias"
              sub={`${vencidosAso.filter((v) => v.proximo_aso < d).length} já vencido(s) · ${vencidosAso.filter((v) => !v.pedido_aberto).length} sem pedido`} n={vencidosAso.length} />
            <Linha href="/documentos?v=vencendo" cor={docsV.some((x) => x.validade < d) ? 't-red' : 't-amber'} rotulo="Documentos vencendo em 60 dias"
              sub={`${docsV.filter((x) => x.validade < d).length} já vencido(s)`} n={docsV.length} />
            {verFin && <Linha href="/financeiro/comissoes" cor="t-purple" rotulo="Comissões de parceiros do mês" sub="Sobre faturas pagas" n={dinheiro(totalComissao)} />}
          </section>
        )}

        {verCom && (
          <section className={`card ${verFin ? 'c4' : 'c6'}`}>
            <div className="card-h"><div><h2>Comercial</h2><p>{leadsMes} lead(s) novo(s) e {ganhosMes} ganho(s) neste mês</p></div><Link className="btn sm" href="/comercial">Funil</Link></div>
            <div className="funil">
              {abertasFunil.map((e, i) => (
                <div key={e.id} className={['t-purple', 't-blue', 't-blue', 't-amber', 't-orange'][i] ?? 't-blue'}>
                  <span className="small">{e.nome}</span><span className="trilho"><i style={{ width: `${(e.n / maxFunil) * 100}%` }} /></span><b>{e.n}</b>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card c12">
          <div className="card-h"><div><h2>Clientes</h2><p>{ctr.length} contrato(s) vigente(s) · {vidas} vida(s)</p></div><Link className="btn sm" href="/implantacao">Contratos</Link></div>
          <div className="tbl-wrap"><table>
            <thead><tr><th>Cliente</th><th>Situação</th><th>Vidas</th>{verOp && <th>Periódicos em 30 dias</th>}{verFin && <th>Mensalidade</th>}</tr></thead>
            <tbody>
              {ctr.sort((a, b) => (vidasPor.get(b.cliente_id) ?? 0) - (vidasPor.get(a.cliente_id) ?? 0)).map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/implantacao/${c.id}`}><b>{c.cliente.nome_fantasia || c.cliente.nome}</b></Link></td>
                  <td>{c.status === 'ativo' ? <span className="tag-t t-green">Ativo</span> : <span className="tag-t t-amber">Em implantação</span>}</td>
                  <td className="num">{vidasPor.get(c.cliente_id) ?? 0}</td>
                  {verOp && <td>{vencPor.get(c.cliente_id) ? <span className="tag-t t-orange">{vencPor.get(c.cliente_id)}</span> : <span className="faint">—</span>}</td>}
                  {verFin && <td className="num">{dinheiro(c.mensalidade)}</td>}
                </tr>
              ))}
              {!ctr.length && <tr><td colSpan={5} className="empty">Nenhum contrato ainda. O primeiro nasce de uma proposta aceita no funil.</td></tr>}
            </tbody>
          </table></div>
        </section>
      </div>
      <p className="small faint">Atualizado em {br(d)}. Os números seguem o acesso de quem está vendo.</p>
    </div>
  );
}
