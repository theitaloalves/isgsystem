import Link from 'next/link';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { hoje, somarDias } from '@/lib/formato';
import { Aviso } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { isgAdmitir } from '../../operacao-acoes';

export const metadata = { title: 'Lançar admissão' };

export default async function IsgAdmitir({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await exigir(...OPERACAO);
  const { cliente } = await searchParams;
  const supabase = await supabaseServidor();
  const { data: clientes } = await supabase.from('organizacoes').select('id, nome, nome_fantasia').eq('tipo', 'cliente').eq('status_conta', 'cliente').order('nome');
  const [{ data: unidades }, { data: funcoes }] = cliente ? await Promise.all([
    supabase.from('unidades').select('id, nome').eq('cliente_id', cliente).eq('ativo', true).order('nome'),
    supabase.from('funcoes').select('id, nome').eq('cliente_id', cliente).eq('ativo', true).order('nome')
  ]) : [{ data: [] }, { data: [] }];
  const escolhido = (clientes ?? []).find((c) => c.id === cliente);

  return (
    <div className="wrap">
      <div className="head"><div>
        <Link className="btn sm ghost" href="/isg">← Fila de ações</Link>
        <p className="eb" style={{ marginTop: 10 }}>Operação</p><h1>Lançar admissão pelo RH</h1>
        <p>Quando o RH manda os dados por WhatsApp ou e-mail. O pedido segue o mesmo caminho de quando o próprio RH lança.</p></div></div>

      <form className="card pad filtros" method="get">
        <label className="field" style={{ flex: '1 1 260px' }}><span>Cliente</span>
          <select name="cliente" defaultValue={cliente ?? ''} required>
            <option value="" disabled>Escolha o cliente…</option>
            {(clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome_fantasia || c.nome}</option>)}
          </select></label>
        <button className="btn" type="submit" style={{ alignSelf: 'flex-end' }}>Continuar</button>
      </form>

      {escolhido && (!funcoes?.length ? (
        <Aviso tom="warn">{escolhido.nome_fantasia || escolhido.nome} ainda não tem funções cadastradas. Complete a implantação antes.</Aviso>
      ) : (
        <AcaoForm action={isgAdmitir} className="card pad sec">
          <input type="hidden" name="cliente" value={escolhido.id} />
          <h2>{escolhido.nome_fantasia || escolhido.nome}</h2>
          <div className="form">
            <label className="field"><span>Nome completo</span><input name="nome" required autoComplete="off" /></label>
            <label className="field"><span>CPF</span><input name="cpf" required inputMode="numeric" placeholder="000.000.000-00" /></label>
            <label className="field"><span>Celular com WhatsApp</span><input name="celular" inputMode="tel" placeholder="(21) 9 0000-0000" /></label>
            <label className="field"><span>Unidade</span><select name="unidade">{(unidades ?? []).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
            <label className="field"><span>Função</span><select name="funcao" required>{(funcoes ?? []).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
            <label className="field"><span>Primeiro dia de trabalho</span><input type="date" name="inicio" required defaultValue={somarDias(hoje(), 7)} /></label>
            <label className="field full"><span>Como o RH pediu</span><input name="canal" list="canais-adm" required defaultValue="WhatsApp" />
              <datalist id="canais-adm"><option value="WhatsApp" /><option value="E-mail" /><option value="Telefone" /></datalist>
              <small>Fica no histórico do pedido, que o RH também vê.</small></label>
          </div>
          <div className="actions"><Enviar>Lançar admissão e gerar link</Enviar></div>
        </AcaoForm>
      ))}
    </div>
  );
}
