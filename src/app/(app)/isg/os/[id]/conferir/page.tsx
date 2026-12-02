import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { br } from '@/lib/formato';
import { Aviso, Cabecalho, Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { confirmarASO, devolverOS } from '../../../actions';

export const metadata = { title: 'Conferir ASO' };

export default async function Conferir({ params }: { params: Promise<{ id: string }> }) {
  await exigir(...OPERACAO);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: o } = await supabase.from('ordens_servico')
    .select('id, numero, status, aso_tipo, pedido:pedidos(tipo), trabalhador:trabalhadores(nome), cliente:organizacoes!ordens_servico_cliente_id_fkey(nome), os_exames(exame)')
    .eq('id', id).maybeSingle();
  if (!o) notFound();
  const { data: aso } = await supabase.from('asos').select('id, tipo, data_exame, medico_nome, crm, conclusao, arquivo_path, canal_registro, aso_observacao_restrita(texto)').eq('os_id', id).maybeSingle();

  // arquivo privado: link temporário de 5 minutos, gerado só depois de conferir que quem pede é da ISG
  let pdf: string | null = null;
  if (aso?.arquivo_path) {
    const { data } = await supabaseAdmin().storage.from('asos').createSignedUrl(aso.arquivo_path, 300);
    pdf = data?.signedUrl ?? null;
  }
  if (aso) await supabase.rpc('registrar_acesso', { p_tabela: 'asos', p_id: aso.id, p_detalhe: { os: id, tela: 'conferir' } });
  const obs = (aso?.aso_observacao_restrita as unknown as { texto: string } | null)?.texto;
  const tipoPedido = (o.pedido as unknown as { tipo: string } | null)?.tipo;
  const gera2240 = tipoPedido === 'admissao' || tipoPedido === 'mudanca';
  const apto = aso?.conclusao === 'apto';

  return (
    <div className="wrap">
      <Cabecalho titulo={`Conferir ASO · ${(o.trabalhador as unknown as { nome: string }).nome}`} sub={`${(o.cliente as unknown as { nome: string }).nome} · OS ${o.numero}`}
        voltar={<Link className="btn sm ghost" href={`/isg/os/${id}`}>← Ordem de serviço</Link>} />
      {o.status !== 'entregue' && <Aviso tom="warn">Esta OS não está aguardando conferência.</Aviso>}
      {!aso ? <Aviso tom="warn">A clínica ainda não registrou o resultado.</Aviso> : (
        <div className="grid g2">
          <div className="card pad sec">
            <p className="eyebrow">{aso.canal_registro ? `Lançado pela ISG · chegou por ${aso.canal_registro}` : 'Enviado pela clínica'}</p>
            {pdf ? <a className="btn" href={pdf} target="_blank" rel="noreferrer">Abrir PDF do ASO</a> : <p className="small faint">Sem arquivo anexado</p>}
            <dl className="kv">
              <dt>Tipo</dt><dd>{aso.tipo}</dd>
              <dt>Data do exame</dt><dd>{br(aso.data_exame)}</dd>
              <dt>Médico</dt><dd>{aso.medico_nome}</dd>
              <dt>CRM</dt><dd className="mono">{aso.crm}</dd>
              <dt>Exames</dt><dd className="small">{(o.os_exames as { exame: string }[]).map((e) => e.exame).join(', ')}</dd>
              <dt>Conclusão</dt><dd><Pill tom={apto ? 'ok' : 'bad'}>{apto ? 'Apto' : 'Inapto'}</Pill></dd>
            </dl>
            {obs && <Aviso tom="warn"><b>Observação para a ISG:</b> {obs}<br /><span className="small">O cliente não vê este texto.</span></Aviso>}
          </div>
          <div className="sec">
            <div className="card pad sec">
              <p className="eyebrow">Ao confirmar</p>
              {apto ? (
                <div className="rows" style={{ margin: '0 -18px' }}>
                  <div className="row"><span><span className="tag">S-2220</span> Monitoramento da saúde</span><Pill tom="info">Conferido</Pill></div>
                  {gera2240 && <div className="row"><span><span className="tag">S-2240</span> Condições ambientais</span><Pill tom="info">Conferido</Pill></div>}
                </div>
              ) : <Aviso tom="bad">Inapto: a ISG fala com o cliente. O RH vê só que a ISG vai entrar em contato, sem o motivo.</Aviso>}
              <AcaoForm action={confirmarASO}><input type="hidden" name="os" value={o.id} /><Enviar className="btn pri block">{apto ? 'Confirmar e gerar eventos' : 'Confirmar inapto'}</Enviar></AcaoForm>
            </div>
            <AcaoForm action={devolverOS} className="card pad sec">
              <input type="hidden" name="os" value={o.id} />
              <label className="field"><span>Devolver à clínica</span><input name="motivo" placeholder="Ex.: CRM ilegível no PDF" required /></label>
              <Enviar className="btn danger">Devolver com o motivo</Enviar>
            </AcaoForm>
          </div>
        </div>
      )}
    </div>
  );
}
