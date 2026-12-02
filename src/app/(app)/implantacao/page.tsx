import Link from 'next/link';
import { exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro } from '@/lib/formato';
import { Pill } from '@/components/ui';

export const metadata = { title: 'Contratos e implantação' };

export default async function Implantacoes() {
  await exigir(...INTERNO);
  const supabase = await supabaseServidor();
  const [{ data: contratos }, { data: aceitas }] = await Promise.all([
    supabase.from('contratos').select('id, numero, inicio, mensalidade, vidas, dia_vencimento, status, cliente:organizacoes!contratos_cliente_id_fkey(id, nome, nome_fantasia)').order('criado_em', { ascending: false }),
    supabase.from('propostas').select('id, versao, mensalidade, vidas, decidida_em, oportunidade:oportunidades(organizacao_id, organizacao:organizacoes!oportunidades_organizacao_id_fkey(nome, nome_fantasia))').eq('status', 'aceita')
  ]);
  const comContrato = new Set((contratos ?? []).filter((c) => c.status !== 'encerrado').map((c) => (c.cliente as unknown as { id: string }).id));
  const pendentes = (aceitas ?? []).filter((p) => !comContrato.has((p.oportunidade as unknown as { organizacao_id: string }).organizacao_id));
  const nome = (o: { nome: string; nome_fantasia: string | null } | null) => o?.nome_fantasia || o?.nome || '';

  return (
    <div className="wrap">
      <div className="head"><div><p className="eb">Clientes</p><h1>Contratos e implantação</h1>
        <p>Proposta aceita vira contrato. A implantação deixa o cliente pronto para operar: unidades, funções, funcionários e clínica.</p></div></div>

      {!!pendentes.length && (
        <section className="card">
          <div className="card-h"><div><h2>Propostas aceitas sem contrato</h2><p>Comece por aqui.</p></div></div>
          <div className="fila">
            {pendentes.map((p) => {
              const op = p.oportunidade as unknown as { organizacao: { nome: string; nome_fantasia: string | null } };
              return (
                <div className="item" key={p.id}>
                  <div className="txt"><p className="t">{nome(op.organizacao)}</p><p className="d">Proposta v{p.versao} aceita em {br(p.decidida_em)} · {dinheiro(p.mensalidade)}/mês · {p.vidas} vidas</p></div>
                  <div className="acts"><Link className="btn pri" href={`/implantacao/novo?proposta=${p.id}`}>Criar contrato</Link></div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="card">
        <div className="tbl-wrap"><table>
          <thead><tr><th>Cliente</th><th>Contrato</th><th>Início</th><th>Mensalidade</th><th>Vencimento</th><th>Situação</th></tr></thead>
          <tbody>
            {(contratos ?? []).map((c) => (
              <tr key={c.id}>
                <td><Link href={`/implantacao/${c.id}`}><b>{nome(c.cliente as unknown as { nome: string; nome_fantasia: string | null })}</b></Link></td>
                <td className="mono">{c.numero}</td><td>{br(c.inicio)}</td><td className="num">{dinheiro(c.mensalidade)}</td><td>Dia {c.dia_vencimento}</td>
                <td>{c.status === 'implantacao' ? <Pill tom="warn">Em implantação</Pill> : c.status === 'ativo' ? <Pill tom="ok">Ativo</Pill> : <Pill tom="muted">Encerrado</Pill>}</td>
              </tr>
            ))}
            {!contratos?.length && <tr><td colSpan={6} className="empty">Nenhum contrato ainda. Quando uma proposta for aceita, ela aparece acima.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </div>
  );
}
