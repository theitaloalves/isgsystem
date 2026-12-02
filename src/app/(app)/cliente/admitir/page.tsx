import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { hoje, somarDias } from '@/lib/formato';
import { Aviso, Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CamposAdmissao } from '@/components/CamposAdmissao';
import { admitir } from '../actions';

export const metadata = { title: 'Admitir' };

export default async function Admitir() {
  const s = await exigir('cliente_rh');
  const cli = s.ativo.organizacao_id;
  const supabase = await supabaseServidor();
  const [{ data: unidades }, { data: funcoes }] = await Promise.all([
    supabase.from('unidades').select('id, nome').eq('cliente_id', cli).eq('ativo', true).order('nome'),
    supabase.from('funcoes').select('id, nome, funcao_exames(exame)').eq('cliente_id', cli).eq('ativo', true).order('nome')
  ]);
  return (
    <div className="wrap">
      <Cabecalho titulo="Admitir funcionário" sub="Só o essencial. O resto o funcionário preenche pelo celular."
        voltar={<Link className="btn sm ghost" href="/cliente">← Início</Link>} />
      <AcaoForm action={admitir} className="card pad sec">
        <CamposAdmissao cliente={cli} unidades={unidades ?? []} funcoes={(funcoes ?? []).map((f) => ({ id: f.id, nome: f.nome, exames: (f.funcao_exames as { exame: string }[]).map((e) => e.exame) }))} />
        <Aviso>O exame admissional precisa ser feito <b>antes do primeiro dia de trabalho</b>. Os exames saem do protocolo da função escolhida.</Aviso>
        <div className="actions"><Enviar>Criar pedido e gerar link</Enviar></div>
      </AcaoForm>
    </div>
  );
}
