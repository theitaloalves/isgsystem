import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cpf, hoje, somarDias, TIPO_PEDIDO } from '@/lib/formato';
import { Aviso, Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { gerarOS } from '../../../actions';

export const metadata = { title: 'Gerar ordem de serviço' };

export default async function GerarOS({ params }: { params: Promise<{ id: string }> }) {
  await exigir(...OPERACAO);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: p } = await supabase.from('pedidos')
    .select('id, numero, tipo, etapa, dados, cliente_id, cliente:organizacoes!pedidos_cliente_id_fkey(nome), trabalhador:trabalhadores(id, nome, cpf, nascimento)')
    .eq('id', id).maybeSingle();
  if (!p) notFound();
  const trab = p.trabalhador as unknown as { id: string; nome: string; cpf: string; nascimento: string | null };
  const [{ data: h }, { data: forn }] = await Promise.all([
    supabase.from('historico_funcao').select('funcoes(nome, setor, funcao_riscos(tipo, descricao), funcao_exames(exame)), unidades(nome)').eq('trabalhador_id', trab.id).is('fim', null).maybeSingle(),
    supabase.from('atribuicoes').select('fornecedor:organizacoes!atribuicoes_fornecedor_id_fkey(id, nome)').eq('cliente_id', p.cliente_id).eq('ativo', true)
  ]);
  const f = h?.funcoes as unknown as { nome: string; setor: string; funcao_riscos: { tipo: string; descricao: string }[]; funcao_exames: { exame: string }[] } | null;
  const dados = p.dados as { funcao_confirmada?: boolean };

  return (
    <div className="wrap">
      <Cabecalho titulo={`Gerar ordem de serviço · ${trab.nome}`} sub={`${(p.cliente as unknown as { nome: string }).nome} · ${TIPO_PEDIDO[p.tipo]} · pedido ${p.numero}`}
        voltar={<Link className="btn sm ghost" href="/isg">← Caixa de entrada</Link>} />
      {p.etapa !== 'validacao' && <Aviso tom="warn">Este pedido já saiu da etapa de validação.</Aviso>}
      {dados.funcao_confirmada === false && <Aviso tom="warn">O funcionário indicou que a função pode estar errada. Confirme com o RH antes de gerar a OS.</Aviso>}
      <div className="card pad">
        <dl className="kv">
          <dt>CPF</dt><dd className="mono">{cpf(trab.cpf)}</dd>
          <dt>Nascimento</dt><dd>{br(trab.nascimento)}</dd>
          <dt>Função</dt><dd>{f?.nome} · {f?.setor}</dd>
          <dt>Unidade</dt><dd>{(h?.unidades as unknown as { nome: string } | null)?.nome ?? '—'}</dd>
        </dl>
      </div>
      <div className="impact">
        <div><h4>Riscos da função (PGR)</h4><ul>{f?.funcao_riscos.map((r, i) => <li key={i}>{r.tipo}: {r.descricao}</li>)}</ul></div>
        <div><h4>Exames do protocolo (PCMSO)</h4><ul>{f?.funcao_exames.map((e) => <li key={e.exame}>{e.exame}</li>)}</ul></div>
      </div>
      <AcaoForm action={gerarOS} className="card pad sec">
        <input type="hidden" name="pedido" value={p.id} />
        <div className="form">
          <label className="field"><span>Fornecedor</span>
            <select name="fornecedor" required>
              {(forn ?? []).map((x) => { const o = x.fornecedor as unknown as { id: string; nome: string }; return <option key={o.id} value={o.id}>{o.nome}</option>; })}
            </select>
          </label>
          <label className="field"><span>Prazo para o resultado</span><input type="date" name="prazo" required defaultValue={somarDias(hoje(), 5)} min={hoje()} /></label>
        </div>
        <div className="actions"><Enviar>Gerar OS e enviar à clínica</Enviar></div>
      </AcaoForm>
    </div>
  );
}
