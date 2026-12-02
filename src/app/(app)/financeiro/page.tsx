import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro, hoje } from '@/lib/formato';
import { SituacaoFatura } from '@/components/SituacaoFatura';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { gerarFaturas } from '../operacao-acoes';

export const metadata = { title: 'Faturas' };

export default async function Faturas({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await exigir('isg_admin', 'isg_financeiro');
  const { mes } = await searchParams;
  const atual = hoje().slice(0, 7);
  const comp = /^\d{4}-\d{2}$/.test(mes ?? '') ? mes! : atual;
  const supabase = await supabaseServidor();
  const [{ data: faturas }, { data: abertas }] = await Promise.all([
    supabase.from('faturas').select('id, numero, competencia, vencimento, valor_total, status, paga_em, cliente:organizacoes!faturas_cliente_id_fkey(nome, nome_fantasia)')
      .eq('competencia', `${comp}-01`).order('numero'),
    supabase.from('faturas').select('valor_total, vencimento').eq('status', 'aberta')
  ]);
  const lista = (faturas ?? []).filter((f) => f.status !== 'cancelada');
  const soma = (fs: { valor_total: number | string }[]) => fs.reduce((a, f) => a + Number(f.valor_total), 0);
  const vencidas = (abertas ?? []).filter((f) => f.vencimento < hoje());
  const [a, m] = comp.split('-').map(Number);
  const nav = (delta: number) => { const d = new Date(Date.UTC(a, m - 1 + delta, 1)); return d.toISOString().slice(0, 7); };
  const rotulo = new Date(Date.UTC(a, m - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="wrap">
      <div className="head">
        <div><p className="eb">Financeiro</p><h1>Faturas</h1>
          <p>Uma fatura por cliente por mês: mensalidade de gestão + exames conferidos no mês + itens avulsos.</p></div>
        <Link className="btn" href="/financeiro/comissoes">Comissões dos parceiros</Link>
      </div>
      <div className="kpis">
        <div className="kpi"><span className="l">Faturado em {rotulo}</span><span className="v">{dinheiro(soma(lista))}</span><span className="s">{lista.length} fatura(s)</span></div>
        <div className="kpi"><span className="l">Recebido no mês</span><span className="v">{dinheiro(soma(lista.filter((f) => f.status === 'paga')))}</span><span className="s">{lista.filter((f) => f.status === 'paga').length} paga(s)</span></div>
        <div className="kpi"><span className="l">Em aberto (todos os meses)</span><span className="v">{dinheiro(soma(abertas ?? []))}</span><span className="s">{abertas?.length ?? 0} fatura(s)</span></div>
        <div className="kpi"><span className="l">Vencidas</span><span className="v" style={vencidas.length ? { color: 'var(--bad)' } : undefined}>{dinheiro(soma(vencidas))}</span><span className="s">{vencidas.length} fatura(s)</span></div>
      </div>
      <div className="filtros">
        <Link className="btn sm" href={`/financeiro?mes=${nav(-1)}`}>← Mês anterior</Link>
        <b style={{ textTransform: 'capitalize' }}>{rotulo}</b>
        <Link className="btn sm" href={`/financeiro?mes=${nav(1)}`}>Próximo mês →</Link>
        <AcaoForm action={gerarFaturas} inline>
          <input type="hidden" name="competencia" value={comp} />
          <Enviar>Gerar faturas de {rotulo}</Enviar>
        </AcaoForm>
      </div>
      <section className="card"><div className="tbl-wrap"><table>
        <thead><tr><th>Nº</th><th>Cliente</th><th>Vencimento</th><th>Valor</th><th>Situação</th></tr></thead>
        <tbody>
          {(faturas ?? []).map((f) => {
            const c = f.cliente as unknown as { nome: string; nome_fantasia: string | null };
            return (
              <tr key={f.id} className="click">
                <td className="mono"><Link href={`/financeiro/${f.id}`}>{f.numero}</Link></td>
                <td><Link href={`/financeiro/${f.id}`}><b>{c.nome_fantasia || c.nome}</b></Link></td>
                <td>{br(f.vencimento)}</td><td className="num">{dinheiro(f.valor_total)}</td>
                <td><SituacaoFatura status={f.status} vencimento={f.vencimento} />{f.paga_em && <span className="small faint"> em {br(f.paga_em)}</span>}</td>
              </tr>
            );
          })}
          {!faturas?.length && <tr><td colSpan={5} className="empty">Nenhuma fatura neste mês. Clique em &quot;Gerar faturas&quot; para criar a de cada contrato.</td></tr>}
        </tbody>
      </table></div></section>
    </div>
  );
}
