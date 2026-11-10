import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { Aviso, Cabecalho, Pill, Stat, type Tom } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { reabrirEvento, transmitir, transmitirTodos } from '../actions';

export const metadata = { title: 'eSocial' };

const STATUS: Record<string, [Tom, string]> = {
  rascunho: ['muted', 'Rascunho'], conferido: ['info', 'Conferido'], transmitido: ['warn', 'Transmitido'], aceito: ['ok', 'Aceito'], rejeitado: ['bad', 'Rejeitado']
};

export default async function ESocial({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await exigir(...OPERACAO);
  const { ok } = await searchParams;
  const supabase = await supabaseServidor();
  const { data } = await supabase.from('eventos_esocial')
    .select('id, numero, tipo, status, descricao, recibo, erro, criado_em, trabalhador:trabalhadores(nome), cliente:organizacoes!eventos_esocial_cliente_id_fkey(nome)')
    .order('criado_em', { ascending: false }).limit(200);
  const evs = data ?? [];
  const n = (s: string) => evs.filter((e) => e.status === s).length;
  const pend = evs.filter((e) => ['conferido', 'rejeitado', 'rascunho'].includes(e.status));
  const feitos = evs.filter((e) => e.status === 'aceito').slice(0, 30);

  const linha = (e: (typeof evs)[number]) => (
    <tr key={e.id}>
      <td><span className="tag">{e.tipo}</span> <span className="small">{e.descricao}</span>
        {e.erro && <><br /><span className="small c-bad">{e.erro}</span></>}
        {e.recibo && <><br /><span className="mono faint">Recibo {e.recibo}</span></>}</td>
      <td className="small">{(e.cliente as unknown as { nome: string })?.nome}</td>
      <td>{(e.trabalhador as unknown as { nome: string } | null)?.nome ?? '—'}</td>
      <td><Pill tom={STATUS[e.status][0]}>{STATUS[e.status][1]}</Pill></td>
      <td>
        {e.status === 'conferido' && <AcaoForm action={transmitir}><input type="hidden" name="evento" value={e.id} /><Enviar className="btn sm pri">Transmitir</Enviar></AcaoForm>}
        {e.status === 'rejeitado' && <AcaoForm action={reabrirEvento}><input type="hidden" name="evento" value={e.id} /><Enviar className="btn sm">Corrigido, reabrir</Enviar></AcaoForm>}
      </td>
    </tr>
  );

  return (
    <div className="wrap">
      <Cabecalho titulo="eSocial" sub={`Eventos de SST. Nada é transmitido sem conferência. Provedor: ${process.env.ESOCIAL_PROVEDOR ?? 'simulado'}.`}
        acao={n('conferido') ? <AcaoForm action={transmitirTodos}><Enviar>Transmitir {n('conferido')} conferido(s)</Enviar></AcaoForm> : null} />
      {ok === 'conferido' && <Aviso tom="ok">ASO conferido. Os eventos estão prontos para transmitir.</Aviso>}
      {(process.env.ESOCIAL_PROVEDOR ?? 'simulado') === 'simulado' && <Aviso tom="warn">Modo simulado: os eventos são validados e recebem um recibo de teste, mas nada vai ao governo.</Aviso>}
      <div className="grid g4">
        <Stat rotulo="Conferidos" valor={n('conferido')} tom="info" />
        <Stat rotulo="Rejeitados" valor={n('rejeitado')} tom="bad" />
        <Stat rotulo="Aceitos" valor={n('aceito')} tom="ok" />
        <Stat rotulo="Rascunhos" valor={n('rascunho')} />
      </div>
      <section className="sec"><h2>Pendentes</h2>
        <div className="card tbl-wrap"><table><thead><tr><th>Evento</th><th>Cliente</th><th>Trabalhador</th><th>Status</th><th></th></tr></thead>
          <tbody>{pend.map(linha)}{!pend.length && <tr><td colSpan={5} className="empty">Nada pendente</td></tr>}</tbody></table></div>
      </section>
      <section className="sec"><h2>Aceitos recentemente</h2>
        <div className="card tbl-wrap"><table><thead><tr><th>Evento</th><th>Cliente</th><th>Trabalhador</th><th>Status</th><th></th></tr></thead>
          <tbody>{feitos.map(linha)}{!feitos.length && <tr><td colSpan={5} className="empty">Nenhum ainda</td></tr>}</tbody></table></div>
      </section>
    </div>
  );
}
