import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro } from '@/lib/formato';
import { Cabecalho } from '@/components/ui';
import { SituacaoFatura } from '@/components/SituacaoFatura';

export const metadata = { title: 'Faturas' };

export default async function FinanceiroCliente() {
  const s = await exigir('cliente_financeiro', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { data: faturas } = await supabase.from('faturas').select('id, numero, competencia, vencimento, valor_total, status, paga_em')
    .eq('cliente_id', s.ativo.organizacao_id).neq('status', 'cancelada').order('competencia', { ascending: false });
  return (
    <div className="wrap">
      <Cabecalho titulo="Faturas" sub={`${s.ativo.organizacao_nome} · uma fatura por mês com tudo o que foi feito`} />
      <section className="card"><div className="tbl-wrap"><table>
        <thead><tr><th>Mês</th><th>Nº</th><th>Vencimento</th><th>Valor</th><th>Situação</th></tr></thead>
        <tbody>
          {(faturas ?? []).map((f) => (
            <tr key={f.id}>
              <td style={{ textTransform: 'capitalize' }}><Link href={`/financeiro/${f.id}`}>{new Date(f.competencia + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</Link></td>
              <td className="mono">{f.numero}</td><td>{br(f.vencimento)}</td><td className="num">{dinheiro(f.valor_total)}</td>
              <td><SituacaoFatura status={f.status} vencimento={f.vencimento} /></td>
            </tr>
          ))}
          {!faturas?.length && <tr><td colSpan={5} className="empty">A primeira fatura aparece aqui no fim do primeiro mês de contrato.</td></tr>}
        </tbody>
      </table></div></section>
    </div>
  );
}
