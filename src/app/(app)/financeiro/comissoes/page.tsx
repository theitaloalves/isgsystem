import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro, hoje } from '@/lib/formato';

export const metadata = { title: 'Comissões' };

type C = { parceiro_id: string; parceiro: string; cliente: string; fatura_numero: number; competencia: string; paga_em: string; base: number; comissao: number };

export default async function Comissoes({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await exigir('isg_admin', 'isg_financeiro');
  const { mes } = await searchParams;
  const comp = /^\d{4}-\d{2}$/.test(mes ?? '') ? mes! : hoje().slice(0, 7);
  const supabase = await supabaseServidor();
  const { data } = await supabase.rpc('comissoes', { p_competencia: `${comp}-01` });
  const lista = (data ?? []) as C[];
  const porParceiro = [...new Set(lista.map((c) => c.parceiro))].map((p) => ({ p, itens: lista.filter((c) => c.parceiro === p) }));
  return (
    <div className="wrap">
      <div className="head"><div>
        <Link className="btn sm ghost" href="/financeiro">← Faturas</Link>
        <p className="eb" style={{ marginTop: 10 }}>Financeiro</p><h1>Comissões dos parceiros</h1>
        <p>5% sobre a mensalidade de gestão, só depois que o cliente indicado paga a fatura.</p></div>
        <form method="get" className="filtros"><input type="month" name="mes" defaultValue={comp} aria-label="Competência" /><button className="btn" type="submit">Ver</button></form>
      </div>
      {porParceiro.map(({ p, itens }) => (
        <section className="card" key={p}>
          <div className="card-h"><div><h2>{p}</h2><p>{itens.length} cliente(s) pago(s)</p></div><b className="num">{dinheiro(itens.reduce((a, c) => a + Number(c.comissao), 0))}</b></div>
          <div className="tbl-wrap"><table>
            <thead><tr><th>Cliente</th><th>Fatura</th><th>Paga em</th><th>Mensalidade</th><th>Comissão</th></tr></thead>
            <tbody>{itens.map((c) => (
              <tr key={c.fatura_numero}><td>{c.cliente}</td><td className="mono">{c.fatura_numero}</td><td>{br(c.paga_em)}</td><td className="num">{dinheiro(c.base)}</td><td className="num"><b>{dinheiro(c.comissao)}</b></td></tr>
            ))}</tbody>
          </table></div>
        </section>
      ))}
      {!porParceiro.length && <div className="card empty">Nenhuma comissão nesta competência.</div>}
    </div>
  );
}
