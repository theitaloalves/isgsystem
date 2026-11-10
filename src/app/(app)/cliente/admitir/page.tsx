import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { hoje, somarDias } from '@/lib/formato';
import { Aviso, Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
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
        <div className="form">
          <label className="field"><span>Nome completo</span><input name="nome" required autoComplete="off" /></label>
          <label className="field"><span>CPF</span><input name="cpf" required inputMode="numeric" placeholder="000.000.000-00" /></label>
          <label className="field"><span>Celular com WhatsApp</span><input name="celular" required inputMode="tel" placeholder="(21) 9 0000-0000" /></label>
          <label className="field"><span>Unidade</span>
            <select name="unidade">{(unidades ?? []).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select>
          </label>
          <label className="field"><span>Função</span>
            <select name="funcao" required>{(funcoes ?? []).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select>
          </label>
          <label className="field"><span>Primeiro dia de trabalho</span><input type="date" name="inicio" required defaultValue={somarDias(hoje(), 7)} min={hoje()} /></label>
        </div>
        <Aviso>O exame admissional precisa ser feito <b>antes do primeiro dia de trabalho</b>. Os exames saem do protocolo da função escolhida.</Aviso>
        <div className="actions"><Enviar>Criar pedido e gerar link</Enviar></div>
      </AcaoForm>
    </div>
  );
}
