import { notFound } from 'next/navigation';
import { exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cnpj, dinheiro } from '@/lib/formato';
import { CATEGORIA } from '@/lib/comercial';
import { Imprimir } from './Imprimir';

export const metadata = { title: 'Proposta comercial' };

/** Versão para o cliente: sem custo nem margem. */
export default async function PropostaCliente({ params }: { params: Promise<{ id: string }> }) {
  await exigir(...INTERNO);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: p } = await supabase.from('propostas').select('*, oportunidade:oportunidades(organizacao_id, empresa:organizacoes!oportunidades_organizacao_id_fkey(nome, cnpj))').eq('id', id).maybeSingle();
  if (!p) notFound();
  const op = p.oportunidade as { organizacao_id: string; empresa: { nome: string; cnpj: string | null } };
  const [{ data: itens }, { data: unis }] = await Promise.all([
    supabase.from('proposta_itens').select('descricao, categoria, recorrente, quantidade, preco_unit, emissor_fiscal').eq('proposta_id', id).order('ordem'),
    supabase.from('unidades').select('id, nome, endereco').in('id', p.unidades_cobertas?.length ? p.unidades_cobertas : ['00000000-0000-0000-0000-000000000000'])
  ]);
  const incluidos = (itens ?? []).filter((i) => ['incluido', 'implantacao'].includes(i.categoria));
  const avulsos = (itens ?? []).filter((i) => ['avulso', 'adicional'].includes(i.categoria));
  const quem = (q: string) => (q === 'isg' ? 'ISG Gestão de SST' : 'Clínica parceira');

  return (
    <main style={{ maxWidth: 820, margin: '0 auto', paddingBlock: 32, paddingLeft: 'max(20px, env(safe-area-inset-left, 0px))', paddingRight: 'max(20px, env(safe-area-inset-right, 0px))', display: 'flex', flexDirection: 'column', gap: 22 }}>
      <style>{'@media print{.nao-imprimir{display:none!important}body{background:#fff}}'}</style>
      <div className="row">
        <div className="brand" style={{ marginRight: 0 }}><div className="mark" aria-hidden="true">ISG</div><div><b>ISG</b> <span>Gestão de SST</span></div></div>
        <Imprimir />
      </div>
      <div>
        <p className="eyebrow">Proposta comercial · versão {p.versao}</p>
        <h1 style={{ fontSize: 26 }}>Gestão de saúde e segurança do trabalho</h1>
        <p className="muted">{op.empresa.nome}{op.empresa.cnpj ? ` · CNPJ ${cnpj(op.empresa.cnpj)}` : ''} · válida até {br(p.validade)}</p>
      </div>
      <div className="card pad sec">
        <p className="eyebrow">Mensalidade de gestão</p>
        <p style={{ fontSize: 32, fontWeight: 600 }} className="num">{dinheiro(p.mensalidade)}<span className="muted" style={{ fontSize: 15, fontWeight: 400 }}> por mês</span></p>
        <p className="small muted">Para {p.vidas} vidas{unis?.length ? ` em ${unis.length} unidade(s)` : ''}. Contrato de 12 meses com renovação automática e reajuste anual pelo IPCA. Diagnóstico e Implantação sem custo.</p>
      </div>
      {!!unis?.length && <section className="sec"><h2>Unidades cobertas</h2><ul style={{ margin: 0, paddingLeft: 18 }}>{unis.map((u) => <li key={u.id}>{u.nome}{u.endereco ? ` · ${u.endereco}` : ''}</li>)}</ul></section>}
      <section className="sec"><h2>Incluído na mensalidade</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>Gestão de prazos e documentos de SST, com acompanhamento pelo portal</li>
          {incluidos.map((i, k) => <li key={k}>{i.descricao}</li>)}
        </ul>
      </section>
      {!!avulsos.length && (
        <section className="sec"><h2>Serviços avulsos previstos</h2>
          <div className="card tbl-wrap"><table>
            <thead><tr><th>Serviço</th><th>Qtd.</th><th>Valor unitário</th><th>Total</th><th>Faturado por</th></tr></thead>
            <tbody>{avulsos.map((i, k) => <tr key={k}><td>{i.descricao}<br /><span className="small faint">{CATEGORIA[i.categoria]}</span></td><td className="num">{Number(i.quantidade)}</td><td className="num">{dinheiro(i.preco_unit)}</td><td className="num">{dinheiro(Number(i.quantidade) * Number(i.preco_unit))}</td><td className="small">{quem(i.emissor_fiscal)}</td></tr>)}</tbody>
          </table></div>
          <p className="small muted">Total previsto em avulsos: {dinheiro(p.valor_avulso)}. Você recebe uma fatura única por mês; cada empresa emite a nota da sua parte.</p>
        </section>
      )}
      <section className="sec"><h2>Condições</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
          {p.premissas && <li>{p.premissas}</li>}
          <li>{p.regra_reenquadramento}</li>
          <li>Vencimento mensal no dia escolhido (1, 5, 10, 15, 20 ou 25). Plano anual à vista com 15% de desconto, sem reembolso.</li>
          <li>Visitas extras, outras unidades, exames e laudos não listados são cobrados à parte conforme a tabela vigente.</li>
        </ul>
      </section>
    </main>
  );
}
