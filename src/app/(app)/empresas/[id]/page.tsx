import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigir, INTERNO, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, brCurta, cnpj, dinheiro, hoje, hora } from '@/lib/formato';
import { corEmpresa, resumoEmpresas } from '@/lib/empresas';
import { Pendencias } from '@/components/empresa/Pendencias';
import { FuncionariosEmpresa } from '@/components/empresa/Funcionarios';
import { DocumentosEmpresa } from '@/components/empresa/Documentos';
import { SituacaoFatura } from '@/components/SituacaoFatura';
import { Icone } from '@/components/Icone';

export const metadata = { title: 'Empresa' };

type Aba = 'resumo' | 'funcionarios' | 'exames' | 'documentos' | 'contrato' | 'financeiro';

export default async function Empresa({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string; v?: string; q?: string }> }) {
  const s = await exigir(...INTERNO);
  const opera = OPERACAO.includes(s.ativo.papel);
  const verFin = s.ativo.papel === 'isg_admin' || s.ativo.papel === 'isg_financeiro';
  const { id } = await params;
  const { aba: abaQ, v, q } = await searchParams;
  const supabase = await supabaseServidor();
  const { data: org } = await supabase.from('organizacoes').select('id, nome, nome_fantasia, cnpj, municipio, uf, segmento, grau_risco').eq('id', id).eq('tipo', 'cliente').maybeSingle();
  if (!org) notFound();
  const [r] = await resumoEmpresas(id, verFin);
  const nome = org.nome_fantasia || org.nome;
  const abas: [Aba, string, number?][] = [
    ['resumo', 'Resumo'], ['funcionarios', 'Funcionários', r.vidas], ['exames', 'Exames', r.osAbertas + r.periodicoVencido + r.periodicoVencendo],
    ['documentos', 'Documentos', r.docsVencidos + r.docsVencendo], ['contrato', 'Contrato e cadastro'], ...(verFin ? [['financeiro', 'Financeiro', r.faturasVencidas] as [Aba, string, number]] : [])
  ];
  const aba: Aba = (abas.find(([k]) => k === abaQ)?.[0]) ?? 'resumo';
  const base = `/empresas/${id}?aba=${aba}`;
  const d = hoje();

  // dados por aba
  const [{ data: oss }, { data: hist }, { data: contrato }, { data: faturas }, { data: unidades }, { data: concluidas }] = await Promise.all([
    aba === 'resumo' || aba === 'exames'
      ? supabase.from('ordens_servico').select('id, numero, tipo, aso_tipo, titulo, prazo, status, agenda_data, agenda_hora, fornecedor:organizacoes!ordens_servico_fornecedor_id_fkey(nome), trabalhador:trabalhadores(nome)')
        .eq('cliente_id', id).in('status', ['nova', 'agendada', 'devolvida', 'entregue']).order('prazo')
      : Promise.resolve({ data: [] }),
    aba === 'resumo' ? supabase.from('pedido_log').select('id, quando, texto').eq('cliente_id', id).order('quando', { ascending: false }).limit(8) : Promise.resolve({ data: [] }),
    aba === 'contrato' || aba === 'resumo' ? supabase.from('contratos').select('id, numero, inicio, vigencia_meses, mensalidade, vidas, dia_vencimento, status, assinado_em').eq('cliente_id', id).neq('status', 'encerrado').maybeSingle() : Promise.resolve({ data: null }),
    aba === 'financeiro' ? supabase.from('faturas').select('id, numero, competencia, vencimento, valor_total, status, paga_em').eq('cliente_id', id).neq('status', 'cancelada').order('competencia', { ascending: false }) : Promise.resolve({ data: [] }),
    aba === 'contrato' ? supabase.from('unidades').select('id, nome, municipio, trabalhadores').eq('cliente_id', id).eq('ativo', true).order('nome') : Promise.resolve({ data: [] }),
    aba === 'exames' ? supabase.from('ordens_servico').select('id, numero, aso_tipo, titulo, criado_em, trabalhador:trabalhadores(nome), asos(data_exame, conclusao)').eq('cliente_id', id).eq('status', 'conferida').order('criado_em', { ascending: false }).limit(100) : Promise.resolve({ data: [] })
  ]);
  type OS = { id: string; numero: number; tipo: string; aso_tipo: string | null; titulo: string | null; prazo: string; status: string; agenda_data: string | null; agenda_hora: string | null; fornecedor: { nome: string } | null; trabalhador: { nome: string } | null };
  const listaOS = (oss ?? []) as unknown as OS[];

  const tabelaOS = (
    <section className="card">
      <div className="card-h"><div><h2>Exames em andamento</h2><p>Ordens de serviço com a clínica ou esperando conferência</p></div></div>
      <div className="fila">
        {listaOS.map((o) => {
          const atraso = o.prazo < d && o.status !== 'entregue';
          const cor = o.status === 'entregue' ? 't-orange' : atraso || o.status === 'devolvida' ? 't-red' : o.status === 'agendada' ? 't-green' : 't-blue';
          return (
            <div key={o.id} className={`item ${cor}`}>
              <span className="ico"><Icone nome={o.status === 'entregue' ? 'check' : 'truck'} /></span>
              <div className="txt"><p className="t"><Link href={`/isg/os/${o.id}`}>OS {o.numero}</Link> · {o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase() ?? ''}`}{o.trabalhador ? ` · ${o.trabalhador.nome}` : ''}</p>
                <p className="d">{o.fornecedor?.nome} · prazo {br(o.prazo)}{o.status === 'agendada' && o.agenda_data ? ` · agendado ${brCurta(o.agenda_data)}${o.agenda_hora ? ` ${hora(o.agenda_hora)}` : ''}` : ''}</p></div>
              <div className="acts">
                <span className="tag-t">{o.status === 'entregue' ? 'Conferir ASO' : atraso ? 'Atrasada' : o.status === 'agendada' ? 'Agendada' : o.status === 'devolvida' ? 'Devolvida' : 'Sem data'}</span>
                {opera && (o.status === 'entregue'
                  ? <Link className="btn pri" href={`/isg/os/${o.id}/conferir`}>Conferir</Link>
                  : <Link className="btn soft" href={`/isg/os/${o.id}/registrar`}>Registrar pela clínica</Link>)}
              </div>
            </div>
          );
        })}
        {!listaOS.length && <div className="empty">Nenhum exame em andamento.</div>}
      </div>
    </section>
  );

  return (
    <div className="wrap">
      <div className="head">
        <div>
          <Link className="btn sm ghost" href="/empresas">← Empresas</Link>
          <p className="eb" style={{ marginTop: 10 }}>Empresa cliente</p>
          <h1>{nome}</h1>
          <p>{[org.cnpj && cnpj(org.cnpj), [org.municipio, org.uf].filter(Boolean).join('/'), org.segmento, org.grau_risco && `grau de risco ${org.grau_risco}`].filter(Boolean).join(' · ')}</p>
        </div>
        {opera && (
          <div className="acoes-rapidas">
            <Link className="btn pri" href={`/isg/admitir?cliente=${id}`}>Lançar admissão</Link>
            <Link className="btn" href={`/empresas/${id}?aba=funcionarios&v=vencendo`}>Pedir periódicos</Link>
            <Link className="btn" href={`/empresas/${id}?aba=documentos`}>Registrar documento</Link>
          </div>
        )}
      </div>

      <nav className="abas" aria-label="Seções da empresa">
        {abas.map(([k, rot, n]) => (
          <Link key={k} href={`/empresas/${id}?aba=${k}`} className={aba === k ? 'on' : ''} aria-current={aba === k ? 'page' : undefined}>
            {rot}{n ? <span className={`ct ${k !== 'funcionarios' ? 'crit' : ''}`}>{n}</span> : null}
          </Link>
        ))}
      </nav>

      {aba === 'resumo' && (
        <>
          <div className="kpis">
            <Link className={`kpi ${r.vidas ? 't-purple' : 'zero'}`} href={`/empresas/${id}?aba=funcionarios`}><span className="l">Vidas</span><span className="k"><Icone nome="users" pequeno /></span><span className="v">{r.vidas}</span><span className="s">{r.admissao ? `+ ${r.admissao} em admissão` : 'Funcionários ativos'}</span></Link>
            <Link className={`kpi ${r.vidas && r.asoEmDia === r.vidas ? 't-green' : 't-amber'}`} href={`/empresas/${id}?aba=funcionarios&v=vencendo`}><span className="l">ASO em dia</span><span className="k"><Icone nome="check" pequeno /></span><span className="v">{r.asoEmDia}/{r.vidas}</span><span className="s">{r.periodicoVencido ? `${r.periodicoVencido} vencido(s)` : `${r.periodicoVencendo} vencendo em 30 dias`}</span></Link>
            <Link className={`kpi ${r.osAtrasadas ? 't-red' : r.osAbertas ? 't-blue' : 'zero'}`} href={`/empresas/${id}?aba=exames`}><span className="l">Exames em andamento</span><span className="k"><Icone nome="truck" pequeno /></span><span className="v">{r.osAbertas}</span><span className="s">{r.osAtrasadas ? `${r.osAtrasadas} atrasada(s)` : 'Nenhum atrasado'}</span></Link>
            <Link className={`kpi ${r.docsVencidos ? 't-red' : r.faltaPGR || r.faltaPCMSO || r.docsVencendo ? 't-amber' : 't-green'}`} href={`/empresas/${id}?aba=documentos`}><span className="l">PGR e PCMSO</span><span className="k"><Icone nome="folder" pequeno /></span>
              <span className="v" style={{ fontSize: 18, lineHeight: 1.7 }}>{r.faltaPGR || r.faltaPCMSO ? `Falta ${[r.faltaPGR && 'PGR', r.faltaPCMSO && 'PCMSO'].filter(Boolean).join(' e ')}` : 'Em dia'}</span><span className="s">{r.docsVencendo ? `${r.docsVencendo} vencendo em 60 dias` : 'Nada vencendo'}</span></Link>
          </div>
          <section className={`card pad sec ${corEmpresa(r)}`} style={{ borderLeft: '4px solid var(--t)' }}>
            <h2>O que precisa de atenção</h2>
            <Pendencias r={r} />
            {contrato?.status === 'implantacao' && <p className="small">A implantação ainda não foi concluída. <Link href={`/implantacao/${contrato.id}`}>Continuar implantação</Link></p>}
          </section>
          <div className="painel">
            <div className="c8">{tabelaOS}</div>
            <section className="card c4">
              <div className="card-h"><div><h2>Últimos acontecimentos</h2><p>Admissões, exames e eSocial</p></div></div>
              <ul className="hist">
                {((hist ?? []) as { id: number; quando: string; texto: string }[]).map((h) => <li key={h.id}><time>{br(h.quando)}</time><span>{h.texto}</span></li>)}
                {!hist?.length && <li className="faint">Nada registrado ainda.</li>}
              </ul>
            </section>
          </div>
        </>
      )}

      {aba === 'funcionarios' && <FuncionariosEmpresa cliente={id} v={v} q={q} base={base} acoes={opera} />}

      {aba === 'exames' && (
        <>
          {tabelaOS}
          <details className="card">
            <summary className="card-h" style={{ cursor: 'pointer' }}><div><h2>Exames concluídos</h2><p>{(concluidas ?? []).length} ordem(ns) de serviço conferida(s). Clique para ver.</p></div></summary>
            <div className="tbl-wrap"><table>
              <thead><tr><th>OS</th><th>Funcionário</th><th>Exame</th><th>Data</th><th>Resultado</th></tr></thead>
              <tbody>{((concluidas ?? []) as unknown as { id: string; numero: number; aso_tipo: string | null; titulo: string | null; trabalhador: { nome: string } | null; asos: { data_exame: string; conclusao: string }[] | { data_exame: string; conclusao: string } | null }[]).map((c) => {
                const a = Array.isArray(c.asos) ? c.asos[0] : c.asos;
                return (
                  <tr key={c.id}><td className="mono"><Link href={`/isg/os/${c.id}`}>{c.numero}</Link></td><td>{c.trabalhador?.nome ?? '—'}</td><td className="small">{c.titulo ?? `ASO ${c.aso_tipo?.toLowerCase() ?? ''}`}</td>
                    <td className="small">{br(a?.data_exame)}</td><td>{a ? (a.conclusao === 'apto' ? <span className="tag-t t-green">Apto</span> : <span className="tag-t t-red">Inapto</span>) : '—'}</td></tr>
                );
              })}</tbody>
            </table></div>
          </details>
          <h2>Periódicos</h2>
          <FuncionariosEmpresa cliente={id} v={v === 'sem_aso' ? 'sem_aso' : 'vencendo'} q={q} base={base} acoes={opera} soPeriodicos />
        </>
      )}

      {aba === 'documentos' && <DocumentosEmpresa cliente={id} nome={nome} editar={opera} />}

      {aba === 'contrato' && (
        <div className="painel">
          <section className="card c6 pad sec">
            <h2>Contrato</h2>
            {contrato ? (
              <>
                <dl className="kv">
                  <dt>Número</dt><dd>{contrato.numero}</dd>
                  <dt>Situação</dt><dd>{contrato.status === 'ativo' ? <span className="tag-t t-green">Ativo</span> : <span className="tag-t t-amber">Em implantação</span>}</dd>
                  <dt>Início</dt><dd>{br(contrato.inicio)} · {contrato.vigencia_meses} meses</dd>
                  {verFin && <><dt>Mensalidade</dt><dd>{dinheiro(contrato.mensalidade)} · vence dia {contrato.dia_vencimento}</dd></>}
                  <dt>Assinado</dt><dd>{contrato.assinado_em ? br(contrato.assinado_em) : <span className="c-warn">Ainda não registrado</span>}</dd>
                </dl>
                <Link className="btn" href={`/implantacao/${contrato.id}`}>{contrato.status === 'implantacao' ? 'Continuar implantação' : 'Ver implantação'}</Link>
              </>
            ) : <p className="small muted">Sem contrato vigente. O contrato nasce de uma proposta aceita em <Link href="/implantacao">Contratos e implantação</Link>.</p>}
          </section>
          <section className="card c6 pad sec">
            <h2>Cadastro</h2>
            <p className="small muted">Razão social, CNPJ, grau de risco, unidades e contatos.</p>
            <ul className="hist">{((unidades ?? []) as { id: string; nome: string; municipio: string | null; trabalhadores: number | null }[]).map((u) => <li key={u.id}><span style={{ flex: 1 }}>{u.nome}</span><span className="faint">{u.municipio}</span></li>)}</ul>
            <Link className="btn" href={`/cadastro/empresas/${id}`}>Abrir cadastro completo</Link>
          </section>
        </div>
      )}

      {aba === 'financeiro' && verFin && (
        <section className="card"><div className="tbl-wrap"><table>
          <thead><tr><th>Mês</th><th>Nº</th><th>Vencimento</th><th>Valor</th><th>Situação</th></tr></thead>
          <tbody>
            {((faturas ?? []) as { id: string; numero: number; competencia: string; vencimento: string; valor_total: number; status: string }[]).map((f) => (
              <tr key={f.id}>
                <td style={{ textTransform: 'capitalize' }}><Link href={`/financeiro/${f.id}`}>{new Date(`${f.competencia}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</Link></td>
                <td className="mono">{f.numero}</td><td>{br(f.vencimento)}</td><td className="num">{dinheiro(f.valor_total)}</td>
                <td><SituacaoFatura status={f.status} vencimento={f.vencimento} /></td>
              </tr>
            ))}
            {!faturas?.length && <tr><td colSpan={5} className="empty">Nenhuma fatura ainda. Elas são geradas em Financeiro → Faturas.</td></tr>}
          </tbody>
        </table></div></section>
      )}
    </div>
  );
}
