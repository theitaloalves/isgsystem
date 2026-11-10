import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cpf, hoje } from '@/lib/formato';
import { Aviso, Cabecalho, Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { registrarASO } from '../../actions';

export const metadata = { title: 'Registrar resultado' };

export default async function Registrar({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir('medico', 'fornecedor_gestor');
  const { id } = await params;
  const supabase = await supabaseServidor();
  const [{ data: o }, { data: perfil }, { data: aso }] = await Promise.all([
    supabase.from('ordens_servico')
      .select('id, numero, aso_tipo, status, prazo, agenda_data, motivo_devolucao, trabalhador_id, trabalhador:trabalhadores(nome, cpf), cliente:organizacoes!ordens_servico_cliente_id_fkey(nome), os_exames(exame)')
      .eq('id', id).maybeSingle(),
    supabase.from('perfis').select('nome, registro_profissional').eq('id', s.userId).maybeSingle(),
    supabase.from('asos').select('arquivo_path').eq('os_id', id).maybeSingle()
  ]);
  if (!o) notFound();
  const t = o.trabalhador as unknown as { nome: string; cpf: string };
  const { data: h } = await supabase.from('historico_funcao').select('funcoes(nome, funcao_riscos(descricao))').eq('trabalhador_id', o.trabalhador_id!).is('fim', null).maybeSingle();
  const f = h?.funcoes as unknown as { nome: string; funcao_riscos: { descricao: string }[] } | null;
  const aberta = o.status === 'agendada' || o.status === 'devolvida';

  return (
    <div className="wrap">
      <Cabecalho titulo={`Registrar resultado · OS ${o.numero}`} sub={`${t.nome} · ${f?.nome ?? ''} · ${(o.cliente as unknown as { nome: string }).nome}`}
        voltar={<Link className="btn sm ghost" href="/medico">← Minha lista</Link>}
        acao={<Pill tom={o.prazo < hoje() ? 'bad' : 'info'}>Prazo {br(o.prazo)}</Pill>} />
      {o.status === 'devolvida' && <Aviso tom="bad"><b>Devolvido pela ISG:</b> {o.motivo_devolucao}</Aviso>}
      {!aberta && <Aviso tom="warn">Este ASO já foi enviado à ISG.</Aviso>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <div className="sec">
          <div className="card pad sec"><p className="eyebrow">Dados do funcionário</p>
            <dl className="kv"><dt>CPF</dt><dd className="mono">{cpf(t.cpf)}</dd><dt>Função</dt><dd>{f?.nome}</dd>
              <dt>Riscos</dt><dd className="small">{f?.funcao_riscos.map((r) => r.descricao).join('; ')}</dd></dl></div>
          <div className="card pad sec"><p className="eyebrow">Exames pedidos</p>
            {(o.os_exames as { exame: string }[]).map((e) => <p key={e.exame}>{e.exame}</p>)}</div>
        </div>
        {aberta && (
          <AcaoForm action={registrarASO} className="card pad sec">
            <input type="hidden" name="os" value={o.id} />
            {aso?.arquivo_path && <input type="hidden" name="ja_tem_arquivo" value="1" />}
            <label className="field"><span>PDF do ASO</span><input type="file" name="arquivo" accept="application/pdf" required={!aso?.arquivo_path} />
              <small>{aso?.arquivo_path ? 'Já existe um PDF. Envie outro só se precisar substituir.' : 'O mesmo arquivo que a clínica já gera. Até 10 MB.'}</small></label>
            <div className="form">
              <label className="field"><span>Tipo de exame</span><input value={o.aso_tipo ?? ''} readOnly /></label>
              <label className="field"><span>Data do exame</span><input type="date" name="data" required max={hoje()} defaultValue={o.agenda_data && o.agenda_data <= hoje() ? o.agenda_data : hoje()} /></label>
              <label className="field"><span>Médico</span><input name="medico" required defaultValue={perfil?.nome ?? ''} /></label>
              <label className="field"><span>CRM</span><input name="crm" required defaultValue={perfil?.registro_profissional ?? ''} placeholder="CRM-RJ 000000" /></label>
            </div>
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <span>Conclusão</span>
              <div style={{ display: 'flex', gap: 16 }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="radio" name="conclusao" value="apto" required style={{ width: 18, minHeight: 18 }} /> Apto</label>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="radio" name="conclusao" value="inapto" style={{ width: 18, minHeight: 18 }} /> Inapto</label>
              </div>
            </fieldset>
            <label className="field"><span>Observação para a ISG</span><input name="obs" placeholder="Opcional" /><small>O cliente não vê este campo.</small></label>
            <Enviar className="btn pri block">Enviar para a ISG</Enviar>
          </AcaoForm>
        )}
      </div>
    </div>
  );
}
