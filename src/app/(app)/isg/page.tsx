import Link from 'next/link';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, diasEntre, hoje } from '@/lib/formato';
import { Aviso, Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { fecharTarefa } from './actions';

export const metadata = { title: 'Caixa de entrada' };

const GRUPOS: [string, string, string][] = [
  ['urgente', 'Urgente', 'var(--bad)'], ['conferir', 'Conferir', 'var(--accent)'], ['atribuir', 'Atribuir', 'var(--warn)']
];
const OK: Record<string, string> = { os: 'Ordem de serviço enviada à clínica.', devolvido: 'ASO devolvido à clínica com o motivo.' };

function acao(t: { id: string; acao: string; ref_id: string }) {
  if (t.acao === 'gerar_os') return <Link className="btn" href={`/isg/pedidos/${t.ref_id}/gerar-os`}>Gerar OS</Link>;
  if (t.acao === 'conferir_aso') return <Link className="btn" href={`/isg/os/${t.ref_id}/conferir`}>Conferir</Link>;
  if (t.acao === 'transmitir') return <Link className="btn" href="/isg/esocial">Transmitir</Link>;
  if (t.acao === 'lead') return <Link className="btn" href={`/comercial/${t.ref_id}`}>Abrir lead</Link>;
  if (t.acao === 'implantar') return <Link className="btn" href={`/comercial/propostas/${t.ref_id}`}>Ver proposta</Link>;
  return (
    <AcaoForm action={fecharTarefa} inline>
      <input type="hidden" name="tarefa" value={t.id} /><Enviar className="btn">Registrar contato</Enviar>
    </AcaoForm>
  );
}

export default async function Caixa({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await exigir(...OPERACAO);
  const { ok } = await searchParams;
  const supabase = await supabaseServidor();
  const d = hoje();
  const [{ data: tarefas }, { data: atrasadas }] = await Promise.all([
    supabase.from('tarefas').select('id, grupo, titulo, detalhe, acao, ref_id, criado_em').eq('feito', false).order('criado_em'),
    supabase.from('ordens_servico').select('id, numero, aso_tipo, titulo, prazo, cliente:organizacoes!ordens_servico_cliente_id_fkey(nome), fornecedor:organizacoes!ordens_servico_fornecedor_id_fkey(nome)')
      .in('status', ['nova', 'agendada', 'devolvida']).lt('prazo', d)
  ]);
  const total = (tarefas?.length ?? 0) + (atrasadas?.length ?? 0);
  return (
    <div className="wrap">
      <Cabecalho titulo="Caixa de entrada" sub={total ? `${total} ${total > 1 ? 'itens precisam' : 'item precisa'} de decisão` : 'Nada pendente'} />
      {ok && OK[ok] && <Aviso tom="ok">{OK[ok]}</Aviso>}
      {total === 0 && <div className="card empty">Caixa vazia. A operação está em dia.</div>}
      {GRUPOS.map(([g, rotulo, cor]) => {
        const lista = (tarefas ?? []).filter((t) => t.grupo === g);
        if (!lista.length) return null;
        return (
          <section className="sec" key={g}>
            <p className="group-h"><span className="dot" style={{ background: cor }} />{rotulo} <span className="faint">{lista.length}</span></p>
            <div className={`card rows ${g === 'urgente' ? 'urg' : ''}`}>
              {lista.map((t) => (
                <div className="row" key={t.id}>
                  <div className="grow"><p className="t">{t.titulo}</p><p className="d">{t.detalhe}</p></div>
                  {acao(t)}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {!!atrasadas?.length && (
        <section className="sec">
          <p className="group-h"><span className="dot" style={{ background: 'var(--fg-3)' }} />Aguardando terceiros <span className="faint">{atrasadas.length}</span></p>
          <div className="card rows">
            {atrasadas.map((o) => (
              <div className="row" key={o.id}>
                <div className="grow">
                  <p className="t">OS {o.numero} · {o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase()}`} · {(o.cliente as unknown as { nome: string })?.nome}</p>
                  <p className="d c-warn">Prazo era {br(o.prazo)} · {diasEntre(o.prazo, d)} dia(s) de atraso · {(o.fornecedor as unknown as { nome: string })?.nome}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
