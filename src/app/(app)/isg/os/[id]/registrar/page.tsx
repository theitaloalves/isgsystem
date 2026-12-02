import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, hoje, hora } from '@/lib/formato';
import { Aviso, Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoData, MedicoCRM } from '@/components/Campos';
import { lancarASO, registrarAgendamento } from '../../../actions';

export const metadata = { title: 'Registrar pela clínica' };

const CANAIS = ['WhatsApp', 'E-mail', 'Telefone', 'Portal da clínica'];

function Canal({ id, rotulo }: { id: string; rotulo: string }) {
  return (
    <label className="field"><span>{rotulo}</span>
      <input name="canal" list={id} required placeholder="WhatsApp, e-mail, telefone…" defaultValue="WhatsApp" />
      <datalist id={id}>{CANAIS.map((c) => <option key={c} value={c} />)}</datalist>
      <small>Fica no histórico do pedido, para saber de onde veio a informação.</small>
    </label>
  );
}

export default async function RegistrarPelaClinica({ params }: { params: Promise<{ id: string }> }) {
  await exigir(...OPERACAO);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const [{ data: o }, { data: aso }] = await Promise.all([
    supabase.from('ordens_servico')
      .select('id, numero, tipo, aso_tipo, fornecedor_id, titulo, status, prazo, agenda_data, agenda_hora, motivo_devolucao, canal_registro, trabalhador:trabalhadores(nome), cliente:organizacoes!ordens_servico_cliente_id_fkey(nome), fornecedor:organizacoes!ordens_servico_fornecedor_id_fkey(nome), os_exames(exame)')
      .eq('id', id).maybeSingle(),
    supabase.from('asos').select('arquivo_path').eq('os_id', id).maybeSingle()
  ]);
  if (!o) notFound();
  const { data: anteriores } = await supabase.from('asos').select('medico_nome, crm, ordens_servico!inner(fornecedor_id)')
    .eq('ordens_servico.fornecedor_id', (o as unknown as { fornecedor_id: string }).fornecedor_id).neq('crm', '—').order('criado_em', { ascending: false }).limit(200);
  const medicos = [...new Map((anteriores ?? []).map((a) => [`${a.medico_nome}|${a.crm}`, { nome: a.medico_nome, crm: a.crm }])).values()];
  const d = hoje();
  const trab = (o.trabalhador as unknown as { nome: string } | null)?.nome;
  const cli = (o.cliente as unknown as { nome: string } | null)?.nome;
  const forn = o.fornecedor as unknown as { nome: string } | null;
  const nome = o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase() ?? ''}`;
  const podeAgendar = o.status === 'nova' || o.status === 'agendada';
  const podeASO = o.tipo === 'aso' && ['nova', 'agendada', 'devolvida'].includes(o.status);

  return (
    <div className="wrap">
      <div className="head">
        <div>
          <Link className="btn sm ghost" href={`/isg/os/${o.id}`}>← Ordem de serviço</Link>
          <p className="eb" style={{ marginTop: 10 }}>Registrar pela clínica · OS {o.numero}</p>
          <h1>{nome}{trab ? ` · ${trab}` : ''}</h1>
          <p>{cli} · {forn?.nome} · prazo {br(o.prazo)}</p>
        </div>
        <Pill tom={o.prazo < d && o.status !== 'entregue' ? 'bad' : 'info'}>
          {o.status === 'agendada' ? `Agendado ${br(o.agenda_data)}${o.agenda_hora ? ` · ${hora(o.agenda_hora)}` : ''}` : o.status === 'nova' ? 'Sem data marcada' : o.status === 'devolvida' ? 'Devolvido para correção' : 'Já entregue'}
        </Pill>
      </div>

      <Aviso>Use esta tela quando a clínica mandar a informação por fora do sistema. O ASO lançado aqui ainda passa pela conferência antes de ir ao eSocial.</Aviso>
      {o.status === 'devolvida' && <Aviso tom="bad"><b>Motivo da devolução:</b> {o.motivo_devolucao}</Aviso>}
      {!podeAgendar && !podeASO && <Aviso tom="warn">Esta OS não está mais com a clínica. Nada a registrar aqui.</Aviso>}

      <div className="grid g2" style={{ alignItems: 'start' }}>
        {podeAgendar && (
          <AcaoForm action={registrarAgendamento} className="card pad sec">
            <h2>1 · A clínica marcou o exame</h2>
            <input type="hidden" name="os" value={o.id} />
            <div className="form">
              <label className="field"><span>Data</span><CampoData name="data" required defaultValue={o.agenda_data} /></label>
              <label className="field"><span>Horário</span><input type="time" name="hora" defaultValue={o.agenda_hora ? hora(o.agenda_hora) : ''} /><small>Se a clínica não disse, deixe em branco.</small></label>
            </div>
            <Canal id="canal-agenda" rotulo="Como a clínica avisou" />
            <Enviar className="btn pri block">Registrar agendamento</Enviar>
          </AcaoForm>
        )}

        {podeASO && (
          <AcaoForm action={lancarASO} className="card pad sec">
            <h2>{podeAgendar ? '2 · ' : ''}A clínica mandou o ASO</h2>
            <input type="hidden" name="os" value={o.id} />
            {aso?.arquivo_path && <input type="hidden" name="ja_tem_arquivo" value="1" />}
            {!!(o.os_exames as { exame: string }[] | null)?.length && (
              <p className="small"><span className="muted">Exames pedidos:</span> {(o.os_exames as { exame: string }[]).map((e) => e.exame).join(', ')}</p>
            )}
            <label className="field"><span>PDF do ASO</span><input type="file" name="arquivo" accept="application/pdf" required={!aso?.arquivo_path} />
              <small>{aso?.arquivo_path ? 'Já existe um PDF. Envie outro só se precisar substituir.' : 'O arquivo que a clínica mandou. Até 10 MB.'}</small></label>
            <div className="form">
              <label className="field"><span>Data do exame</span><CampoData name="data" required max={d} defaultValue={o.agenda_data && o.agenda_data <= d ? o.agenda_data : d} /></label>
              <label className="field"><span>Tipo</span><input value={o.aso_tipo ?? ''} readOnly /></label>
              <MedicoCRM medicos={medicos} />
            </div>
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <span>Conclusão</span>
              <div style={{ display: 'flex', gap: 16 }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="radio" name="conclusao" value="apto" required style={{ width: 18, minHeight: 18 }} /> Apto</label>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="radio" name="conclusao" value="inapto" style={{ width: 18, minHeight: 18 }} /> Inapto</label>
              </div>
            </fieldset>
            <label className="field"><span>Observação interna</span><input name="obs" placeholder="Opcional" /><small>O cliente não vê este campo.</small></label>
            <Canal id="canal-aso" rotulo="Como o ASO chegou" />
            <Enviar className="btn pri block">Lançar ASO e mandar para conferência</Enviar>
          </AcaoForm>
        )}
      </div>
    </div>
  );
}
