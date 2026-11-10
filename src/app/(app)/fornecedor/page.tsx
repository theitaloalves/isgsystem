import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, brCurta, diaSemana, hoje, hora, somarDias } from '@/lib/formato';
import { Cabecalho, Stat, Vazio } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { agendar } from './actions';

export const metadata = { title: 'Distribuir e agendar' };

type OS = {
  id: string; numero: number; tipo: string; aso_tipo: string | null; titulo: string | null; prazo: string; status: string;
  agenda_data: string | null; agenda_hora: string | null; profissional_id: string | null;
  trabalhador: { nome: string } | null; cliente: { nome: string } | null; os_exames: { exame: string }[];
};

export default async function Fornecedor() {
  const s = await exigir('fornecedor_gestor');
  const forn = s.ativo.organizacao_id;
  const supabase = await supabaseServidor();
  const [{ data: oss }, { data: profs }] = await Promise.all([
    supabase.from('ordens_servico')
      .select('id, numero, tipo, aso_tipo, titulo, prazo, status, agenda_data, agenda_hora, profissional_id, trabalhador:trabalhadores(nome), cliente:organizacoes!ordens_servico_cliente_id_fkey(nome), os_exames(exame)')
      .eq('fornecedor_id', forn).in('status', ['nova', 'agendada', 'entregue', 'devolvida']).order('prazo'),
    supabase.from('vinculos').select('usuario_id, papel').eq('organizacao_id', forn).in('papel', ['medico', 'tecnico']).eq('ativo', true)
  ]);
  const ids = (profs ?? []).map((p) => p.usuario_id);
  const { data: perfis } = ids.length ? await supabase.from('perfis').select('id, nome, registro_profissional').in('id', ids) : { data: [] };
  const nomeProf = (id: string | null) => perfis?.find((p) => p.id === id)?.nome ?? '—';
  const lista = (oss ?? []) as unknown as OS[];
  const novas = lista.filter((o) => o.status === 'nova');
  const agenda = lista.filter((o) => o.status === 'agendada' && o.agenda_data).sort((a, b) => `${a.agenda_data}${a.agenda_hora}`.localeCompare(`${b.agenda_data}${b.agenda_hora}`));
  const d = hoje();

  return (
    <div className="wrap">
      <Cabecalho titulo="Distribuir e agendar" sub={`${s.ativo.organizacao_nome} · ordens de serviço recebidas da ISG`} />
      <div className="grid g4">
        <Stat rotulo="Novas, sem agendamento" valor={novas.length} tom={novas.length ? 'warn' : undefined} />
        <Stat rotulo="Agendadas" valor={agenda.length} />
        <Stat rotulo="Entregues à ISG" valor={lista.filter((o) => o.status === 'entregue').length} />
        <Stat rotulo="Atrasadas" valor={lista.filter((o) => ['nova', 'agendada', 'devolvida'].includes(o.status) && o.prazo < d).length} tom="bad" />
      </div>

      <section className="sec">
        <h2>Novas para agendar</h2>
        {novas.map((o) => {
          const papel = o.tipo === 'aso' ? 'medico' : 'tecnico';
          const opcoes = (profs ?? []).filter((p) => p.papel === papel);
          return (
            <AcaoForm key={o.id} action={agendar} className="card pad sec">
              <input type="hidden" name="os" value={o.id} />
              <div className="row">
                <div className="grow"><p className="t">{o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase()}`}{o.trabalhador ? ` · ${o.trabalhador.nome}` : ''}</p>
                  <p className="d">{o.cliente?.nome} · prazo {br(o.prazo)}</p></div>
                <span className="mono faint">OS {o.numero}</span>
              </div>
              {!!o.os_exames?.length && <p className="small"><span className="muted">Exames pedidos:</span> {o.os_exames.map((e) => e.exame).join(', ')}</p>}
              <div className="form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
                <label className="field"><span>Profissional</span>
                  <select name="profissional" required>{opcoes.map((p) => <option key={p.usuario_id} value={p.usuario_id}>{nomeProf(p.usuario_id)}</option>)}</select></label>
                <label className="field"><span>Data</span><input type="date" name="data" required min={d} defaultValue={somarDias(d, 2)} /></label>
                <label className="field"><span>Horário</span><input type="time" name="hora" required defaultValue="08:30" /></label>
                <div className="field" style={{ justifyContent: 'flex-end' }}><Enviar>Agendar</Enviar></div>
              </div>
            </AcaoForm>
          );
        })}
        {!novas.length && <div className="card"><Vazio>Nenhuma ordem nova. Quando a ISG gerar uma OS, ela aparece aqui.</Vazio></div>}
      </section>

      <section className="sec">
        <h2>Agenda</h2>
        <div className="card tbl-wrap"><table>
          <thead><tr><th>Quando</th><th>Serviço</th><th>Cliente</th><th>Profissional</th></tr></thead>
          <tbody>
            {agenda.map((o) => (
              <tr key={o.id}><td className="num">{diaSemana(o.agenda_data!)}, {brCurta(o.agenda_data)} · {hora(o.agenda_hora)}</td>
                <td>{o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase()}`}{o.trabalhador && <><br /><span className="small faint">{o.trabalhador.nome}</span></>}</td>
                <td className="small">{o.cliente?.nome}</td><td className="small">{nomeProf(o.profissional_id)}</td></tr>
            ))}
            {!agenda.length && <tr><td colSpan={4} className="empty">Nada agendado</td></tr>}
          </tbody>
        </table></div>
      </section>
    </div>
  );
}
