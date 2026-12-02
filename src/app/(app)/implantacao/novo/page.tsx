import Link from 'next/link';
import { notFound } from 'next/navigation';
import { COMERCIAL, exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro, hoje } from '@/lib/formato';
import { Aviso } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { criarContrato } from '../../operacao-acoes';

export const metadata = { title: 'Novo contrato' };

export default async function NovoContrato({ searchParams }: { searchParams: Promise<{ proposta?: string }> }) {
  await exigir(...OPERACAO, ...COMERCIAL);
  const { proposta } = await searchParams;
  if (!proposta) notFound();
  const supabase = await supabaseServidor();
  const { data: p } = await supabase.from('propostas')
    .select('id, versao, status, mensalidade, vidas, decidida_em, premissas, oportunidade:oportunidades(organizacao:organizacoes!oportunidades_organizacao_id_fkey(nome, nome_fantasia, cnpj))').eq('id', proposta).maybeSingle();
  if (!p) notFound();
  const org = (p.oportunidade as unknown as { organizacao: { nome: string; nome_fantasia: string | null } }).organizacao;
  const inicio = hoje().slice(0, 8) + '01';
  return (
    <div className="wrap">
      <div className="head"><div>
        <Link className="btn sm ghost" href="/implantacao">← Contratos</Link>
        <p className="eb" style={{ marginTop: 10 }}>Novo contrato</p><h1>{org.nome_fantasia || org.nome}</h1>
        <p>Proposta v{p.versao} aceita em {br(p.decidida_em)} · {dinheiro(p.mensalidade)} por mês · {p.vidas} vidas</p></div></div>
      {p.status !== 'aceita' && <Aviso tom="warn">Esta proposta não está aceita. O contrato só nasce de proposta aceita.</Aviso>}
      <AcaoForm action={criarContrato} className="card pad sec">
        <input type="hidden" name="proposta" value={p.id} />
        <div className="form">
          <label className="field"><span>Início do contrato</span><input type="date" name="inicio" required defaultValue={inicio} /><small>A primeira fatura sai na competência deste mês.</small></label>
          <label className="field"><span>Dia de vencimento da fatura</span><input type="number" name="dia" min={1} max={28} defaultValue={10} required /><small>A fatura do mês vence nesse dia do mês seguinte.</small></label>
          <label className="field"><span>Vigência (meses)</span><input type="number" name="vigencia" min={1} max={60} defaultValue={12} required /></label>
          <label className="field"><span>Mensalidade</span><input value={dinheiro(p.mensalidade)} readOnly /><small>Vem da proposta aceita.</small></label>
        </div>
        <div className="actions"><Enviar>Criar contrato e começar a implantação</Enviar></div>
      </AcaoForm>
    </div>
  );
}
