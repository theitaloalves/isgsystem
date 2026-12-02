import Link from 'next/link';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { Aviso } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CamposAdmissao } from '@/components/CamposAdmissao';
import { SelectEnvia } from '@/components/Campos';
import { isgAdmitir } from '../../operacao-acoes';

export const metadata = { title: 'Lançar admissão' };

export default async function IsgAdmitir({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await exigir(...OPERACAO);
  const { cliente } = await searchParams;
  const supabase = await supabaseServidor();
  const { data: clientes } = await supabase.from('organizacoes').select('id, nome, nome_fantasia').eq('tipo', 'cliente').eq('status_conta', 'cliente').order('nome');
  const [{ data: unidades }, { data: funcoes }] = cliente ? await Promise.all([
    supabase.from('unidades').select('id, nome').eq('cliente_id', cliente).eq('ativo', true).order('nome'),
    supabase.from('funcoes').select('id, nome, funcao_exames(exame)').eq('cliente_id', cliente).eq('ativo', true).order('nome')
  ]) : [{ data: [] }, { data: [] }];
  const escolhido = (clientes ?? []).find((c) => c.id === cliente);

  return (
    <div className="wrap">
      <div className="head"><div>
        <Link className="btn sm ghost" href={cliente ? `/empresas/${cliente}` : '/isg'}>{cliente ? '← Empresa' : '← Fila de ações'}</Link>
        <p className="eb" style={{ marginTop: 10 }}>Operação</p><h1>Lançar admissão pelo RH</h1>
        <p>Quando o RH manda os dados por WhatsApp ou e-mail. O pedido segue o mesmo caminho de quando o próprio RH lança.</p></div></div>

      <form className="card pad filtros" method="get">
        <label className="field" style={{ flex: '1 1 260px' }}><span>Cliente</span>
          <SelectEnvia name="cliente" defaultValue={cliente ?? ''} required>
            <option value="" disabled>Escolha o cliente…</option>
            {(clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome_fantasia || c.nome}</option>)}
          </SelectEnvia></label>
        <noscript><button className="btn" type="submit">Continuar</button></noscript>
      </form>

      {escolhido && (!funcoes?.length ? (
        <Aviso tom="warn">{escolhido.nome_fantasia || escolhido.nome} ainda não tem funções cadastradas. Complete a implantação antes.</Aviso>
      ) : (
        <AcaoForm action={isgAdmitir} className="card pad sec">
          <input type="hidden" name="cliente" value={escolhido.id} />
          <h2>{escolhido.nome_fantasia || escolhido.nome}</h2>
          <CamposAdmissao cliente={escolhido.id} unidades={unidades ?? []} celularObrigatorio={false}
            funcoes={(funcoes ?? []).map((f) => ({ id: f.id, nome: f.nome, exames: ((f as { funcao_exames?: { exame: string }[] }).funcao_exames ?? []).map((e) => e.exame) }))} />
          <div className="form">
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
