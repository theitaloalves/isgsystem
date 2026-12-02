import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cnpj, dinheiro, hoje } from '@/lib/formato';
import { SituacaoFatura } from '@/components/SituacaoFatura';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoDinheiro } from '@/components/Campos';
import { BotaoImprimir } from '@/components/BotaoImprimir';
import { itemFatura, statusFatura } from '../../operacao-acoes';

export const metadata = { title: 'Fatura' };

export default async function Fatura({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir('isg_admin', 'isg_financeiro', 'cliente_dono', 'cliente_financeiro');
  const isg = s.ativo.papel.startsWith('isg_');
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: f } = await supabase.from('faturas')
    .select('id, numero, competencia, vencimento, valor_total, status, paga_em, cliente:organizacoes!faturas_cliente_id_fkey(nome, cnpj), contrato:contratos(numero), fatura_itens(id, descricao, categoria, quantidade, valor_unit, total)')
    .eq('id', id).maybeSingle();
  if (!f) notFound();
  const c = f.cliente as unknown as { nome: string; cnpj: string | null };
  const itens = (f.fatura_itens as { id: string; descricao: string; categoria: string; quantidade: number; valor_unit: number; total: number }[])
    .sort((a, b) => (a.categoria === 'mensalidade' ? -1 : b.categoria === 'mensalidade' ? 1 : a.descricao.localeCompare(b.descricao)));
  const comp = new Date(f.competencia + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="wrap fatura">
      <div className="head no-print">
        <Link className="btn sm ghost" href={isg ? `/financeiro?mes=${f.competencia.slice(0, 7)}` : '/cliente/financeiro'}>← Faturas</Link>
        <BotaoImprimir />
      </div>
      <section className="card pad sec">
        <div className="row">
          <div className="brand"><img src="/logo-isg.svg" alt="ISG" width={56} height={43} /><span>Gestão de SST</span></div>
          <div style={{ textAlign: 'right' }}><p className="eb">Fatura nº {f.numero}</p><p style={{ textTransform: 'capitalize' }}><b>{comp}</b></p><SituacaoFatura status={f.status} vencimento={f.vencimento} /></div>
        </div>
        <dl className="kv">
          <dt>Cliente</dt><dd><b>{c.nome}</b>{c.cnpj ? ` · CNPJ ${cnpj(c.cnpj)}` : ''}</dd>
          <dt>Contrato</dt><dd>{(f.contrato as unknown as { numero: number } | null)?.numero ?? '—'}</dd>
          <dt>Vencimento</dt><dd><b>{br(f.vencimento)}</b>{f.paga_em ? ` · paga em ${br(f.paga_em)}` : ''}</dd>
        </dl>
        <div className="tbl-wrap"><table>
          <thead><tr><th>Descrição</th><th>Qtd.</th><th>Valor unit.</th><th style={{ textAlign: 'right' }}>Total</th></tr></thead>
          <tbody>
            {itens.map((i) => (
              <tr key={i.id}><td>{i.descricao}</td><td className="num">{Number(i.quantidade)}</td><td className="num">{dinheiro(i.valor_unit)}</td><td className="num" style={{ textAlign: 'right' }}>{dinheiro(i.total)}</td></tr>
            ))}
            <tr><td colSpan={3}><b>Total</b></td><td className="num" style={{ textAlign: 'right' }}><b>{dinheiro(f.valor_total)}</b></td></tr>
          </tbody>
        </table></div>
        <p className="small faint">Exames são executados e faturados pelas clínicas parceiras quando o contrato assim prevê; os valores aqui seguem a tabela vigente da ISG.</p>
      </section>

      {isg && f.status === 'aberta' && (
        <div className="grid g2 no-print" style={{ alignItems: 'start' }}>
          <AcaoForm action={itemFatura} className="card pad sec">
            <h2>Incluir item avulso</h2>
            <input type="hidden" name="fatura" value={f.id} />
            <label className="field"><span>Descrição</span><input name="descricao" required placeholder="Visita técnica extra" list="itens-avulsos" />
              <datalist id="itens-avulsos">{['Visita técnica extra', 'Treinamento', 'Laudo avulso', 'Exame complementar', 'Taxa de deslocamento'].map((x) => <option key={x} value={x} />)}</datalist></label>
            <div className="form">
              <label className="field"><span>Valor unitário</span><CampoDinheiro name="valor" required /></label>
              <label className="field"><span>Quantidade</span><input name="quantidade" type="number" min={1} step="1" defaultValue={1} /></label>
            </div>
            <Enviar className="btn">Incluir</Enviar>
          </AcaoForm>
          <div className="card pad sec">
            <h2>Pagamento</h2>
            <AcaoForm action={statusFatura} className="sec">
              <input type="hidden" name="fatura" value={f.id} /><input type="hidden" name="status" value="paga" />
              <label className="field"><span>Data do pagamento</span><input type="date" name="data" defaultValue={hoje()} max={hoje()} /></label>
              <Enviar>Marcar como paga</Enviar>
            </AcaoForm>
            <AcaoForm action={statusFatura} inline>
              <input type="hidden" name="fatura" value={f.id} /><input type="hidden" name="status" value="cancelada" />
              <Enviar className="btn sm danger">Cancelar fatura</Enviar>
            </AcaoForm>
          </div>
        </div>
      )}
      {isg && f.status === 'paga' && (
        <AcaoForm action={statusFatura} inline>
          <input type="hidden" name="fatura" value={f.id} /><input type="hidden" name="status" value="aberta" />
          <Enviar className="btn sm no-print">Desfazer pagamento</Enviar>
        </AcaoForm>
      )}
    </div>
  );
}
