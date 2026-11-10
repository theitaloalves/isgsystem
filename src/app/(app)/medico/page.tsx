import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { brCurta, diaSemana, hora } from '@/lib/formato';
import { Aviso, Cabecalho, Pill, Vazio } from '@/components/ui';

export const metadata = { title: 'Minha lista' };

export default async function Medico({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const s = await exigir('medico');
  const { ok } = await searchParams;
  const supabase = await supabaseServidor();
  const { data } = await supabase.from('ordens_servico')
    .select('id, numero, aso_tipo, status, agenda_data, agenda_hora, motivo_devolucao, trabalhador:trabalhadores(nome), cliente:organizacoes!ordens_servico_cliente_id_fkey(nome)')
    .eq('profissional_id', s.userId).eq('tipo', 'aso').in('status', ['agendada', 'devolvida', 'entregue']).order('agenda_data');
  const pend = (data ?? []).filter((o) => o.status !== 'entregue');
  const env = (data ?? []).filter((o) => o.status === 'entregue');
  const nome = (x: unknown) => (x as { nome: string } | null)?.nome ?? '';
  return (
    <div className="wrap">
      <Cabecalho titulo="Minha lista" sub="ASOs para registrar. Anamnese e exame clínico continuam no sistema da clínica." />
      {ok && <Aviso tom="ok">Resultado enviado à ISG.</Aviso>}
      <div className="card rows">
        {pend.map((o) => (
          <div className="row" key={o.id}>
            <div className="grow">
              <p className="t">{nome(o.trabalhador)} · {o.aso_tipo}</p>
              <p className="d">{nome(o.cliente)}{o.agenda_data && ` · ${diaSemana(o.agenda_data)}, ${brCurta(o.agenda_data)} às ${hora(o.agenda_hora)}`}</p>
              {o.status === 'devolvida' && <p className="d c-bad">Devolvido pela ISG: {o.motivo_devolucao}</p>}
            </div>
            {o.status === 'devolvida' && <Pill tom="bad">Corrigir</Pill>}
            <Link className="btn pri" href={`/medico/os/${o.id}`}>Registrar resultado</Link>
          </div>
        ))}
        {!pend.length && <Vazio>Nenhum ASO pendente</Vazio>}
      </div>
      {!!env.length && (
        <section className="sec"><h2>Enviados, aguardando a ISG</h2>
          <div className="card rows">{env.map((o) => <div className="row" key={o.id}><span>{nome(o.trabalhador)} · {o.aso_tipo}</span><Pill tom="acc">Com a ISG</Pill></div>)}</div>
        </section>
      )}
    </div>
  );
}
