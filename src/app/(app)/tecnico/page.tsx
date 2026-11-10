import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { brCurta, diaSemana, hora } from '@/lib/formato';
import { Aviso, Cabecalho, Vazio } from '@/components/ui';

export const metadata = { title: 'Minhas visitas' };

export default async function Tecnico() {
  const s = await exigir('tecnico');
  const supabase = await supabaseServidor();
  const { data } = await supabase.from('ordens_servico')
    .select('id, numero, titulo, agenda_data, agenda_hora, cliente:organizacoes!ordens_servico_cliente_id_fkey(nome)')
    .eq('profissional_id', s.userId).neq('tipo', 'aso').eq('status', 'agendada').order('agenda_data');
  return (
    <div className="wrap">
      <Cabecalho titulo="Minhas visitas" sub="Visitas e documentos atribuídos a você" />
      <Aviso>O registro de visita com checklist e a entrega de laudos chegam na próxima etapa.</Aviso>
      <div className="card rows">
        {(data ?? []).map((o) => (
          <div className="row" key={o.id}><div className="grow"><p className="t">{o.titulo} · {(o.cliente as unknown as { nome: string })?.nome}</p>
            <p className="d">{o.agenda_data ? `${diaSemana(o.agenda_data)}, ${brCurta(o.agenda_data)} às ${hora(o.agenda_hora)}` : 'A agendar'}</p></div>
            <span className="mono faint">OS {o.numero}</span></div>
        ))}
        {!data?.length && <Vazio>Nenhuma visita agendada</Vazio>}
      </div>
    </div>
  );
}
