'use server';

import { revalidatePath } from 'next/cache';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { mensagemErro } from '@/lib/formato';
import type { EstadoAcao } from '@/components/AcaoForm';

const num = (d: FormData, k: string) => Number(String(d.get(k) ?? '0').replace(',', '.')) || 0;
const txt = (d: FormData, k: string) => String(d.get(k) ?? '').trim();

export async function salvarServico(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('isg_admin');
  const supabase = await supabaseServidor();
  const { error } = await supabase.from('servicos').update({
    preco: num(d, 'preco'), custo: num(d, 'custo'), prazo_dias: txt(d, 'prazo') ? Number(txt(d, 'prazo')) : null, ativo: d.get('ativo') === 'on'
  }).eq('id', txt(d, 'id'));
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/config/catalogo');
  return { ok: 'Salvo.' };
}

export async function novoServico(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('isg_admin');
  const supabase = await supabaseServidor();
  const { error } = await supabase.from('servicos').insert({
    codigo: txt(d, 'codigo').toUpperCase(), nome: txt(d, 'nome'), categoria: txt(d, 'categoria'), unidade_cobranca: txt(d, 'unidade'),
    preco: num(d, 'preco'), custo: num(d, 'custo'), executor: txt(d, 'executor'), emissor_fiscal: txt(d, 'emissor'),
    prazo_dias: txt(d, 'prazo') ? Number(txt(d, 'prazo')) : null, cobertura: txt(d, 'cobertura') || null
  });
  if (error) return { erro: error.code === '23505' ? 'Já existe um serviço com este código.' : mensagemErro(error) };
  revalidatePath('/config/catalogo');
  return { ok: 'Serviço criado.' };
}

/** Faixas valem para propostas novas; as já criadas guardam a tabela da data delas. */
export async function salvarFaixas(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('isg_admin');
  const supabase = await supabaseServidor();
  const nome = txt(d, 'nome') || `Tabela de ${new Date().toLocaleDateString('pt-BR')}`;
  const linhas = d.getAll('min').map((_, i) => ({
    vidas_min: Number(d.getAll('min')[i]), vidas_max: String(d.getAll('max')[i]).trim() ? Number(d.getAll('max')[i]) : null,
    valor: Number(String(d.getAll('valor')[i]).replace(',', '.')), valor_vida_adicional: Number(String(d.getAll('adicional')[i] || '0').replace(',', '.'))
  })).filter((l) => l.vidas_min > 0 && l.valor > 0).sort((a, b) => a.vidas_min - b.vidas_min);
  if (!linhas.length) return { erro: 'Informe ao menos uma faixa.' };
  for (let i = 1; i < linhas.length; i++) {
    const ant = linhas[i - 1];
    if (ant.vidas_max === null || ant.vidas_max + 1 !== linhas[i].vidas_min) return { erro: `As faixas precisam ser contínuas: depois de ${ant.vidas_max ?? 'sem teto'} vem ${linhas[i].vidas_min}.` };
  }
  if (linhas[0].vidas_min !== 1) return { erro: 'A primeira faixa começa em 1 vida.' };
  // nova tabela vigente; a anterior fica no histórico
  const { error: e1 } = await supabase.from('tabelas_mensalidade').update({ vigente: false }).eq('vigente', true);
  if (e1) return { erro: mensagemErro(e1) };
  const { data: t, error: e2 } = await supabase.from('tabelas_mensalidade').insert({ nome, vigente: true }).select('id').single();
  if (e2) return { erro: mensagemErro(e2) };
  const { error: e3 } = await supabase.from('faixas_mensalidade').insert(linhas.map((l) => ({ ...l, tabela_id: t.id })));
  if (e3) return { erro: mensagemErro(e3) };
  revalidatePath('/config/catalogo');
  return { ok: `“${nome}” agora é a tabela vigente. Propostas já criadas mantêm os valores delas.` };
}
