import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, etapa, TIPO_PEDIDO } from '@/lib/formato';
import { Cabecalho, Passos, Vazio } from '@/components/ui';

export const metadata = { title: 'Acompanhamento' };

export default async function Pedidos() {
  const s = await exigir('cliente_rh', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { data } = await supabase.from('pedidos')
    .select('id, numero, tipo, etapa, criado_em, trabalhadores(nome), pedido_log(quando, texto)')
    .eq('cliente_id', s.ativo.organizacao_id).order('criado_em', { ascending: false }).limit(100);
  return (
    <div className="wrap">
      <Cabecalho titulo="Acompanhamento" sub="Enviado → ISG validou → exame → informado ao governo" />
      <div className="card rows">
        {(data ?? []).map((p) => {
          const e = etapa(p.etapa, p.tipo);
          const log = ((p.pedido_log ?? []) as { quando: string; texto: string }[]).sort((a, b) => a.quando.localeCompare(b.quando));
          return (
            <div key={p.id}>
              <div className="row"><span><b>{TIPO_PEDIDO[p.tipo]}</b> · {(p.trabalhadores as unknown as { nome: string } | null)?.nome}</span>
                <span className={`small ${p.etapa === 'concluido' ? 'c-ok' : p.etapa === 'inapto' ? 'c-bad' : 'muted'}`}>{e.texto}</span></div>
              <Passos passo={e.passo} concluido={p.etapa === 'concluido'} />
              <details style={{ marginTop: 8 }}>
                <summary className="small muted" style={{ cursor: 'pointer' }}>Histórico · pedido {p.numero}</summary>
                <ul className="timeline" style={{ marginTop: 10 }}>
                  {log.map((l, i) => <li key={i}><span className="num faint">{br(l.quando)}</span><i /><span>{l.texto}</span></li>)}
                </ul>
              </details>
            </div>
          );
        })}
        {!data?.length && <Vazio>Nenhum pedido</Vazio>}
      </div>
    </div>
  );
}
