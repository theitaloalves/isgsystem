'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { COMERCIAL, exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { mensagemErro } from '@/lib/formato';
import { ROTEIRO } from '@/lib/comercial';
import type { EstadoAcao } from '@/components/AcaoForm';

const txt = (d: FormData, k: string) => String(d.get(k) ?? '').trim();

async function rpc(nome: string, args: Record<string, unknown>) {
  await exigir(...COMERCIAL);
  const supabase = await supabaseServidor();
  return supabase.rpc(nome, args);
}

export async function novoLead(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const campos = ['empresa', 'cnpj', 'municipio', 'uf', 'origem', 'canal', 'parceiro', 'contato_nome', 'contato_cargo', 'contato_email',
    'contato_telefone', 'canal_preferido', 'contato_papel', 'necessidade', 'faixa_trabalhadores', 'proxima_acao', 'proxima_data'];
  const p = Object.fromEntries(campos.map((k) => [k, txt(d, k)]));
  const { data, error } = await rpc('comercial_novo_lead', { p });
  if (error) return { erro: mensagemErro(error) };
  redirect(`/comercial/${data}`);
}

export async function mover(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const op = txt(d, 'op');
  const dados = Object.fromEntries(['necessidade', 'faixa_trabalhadores', 'vidas_estimadas', 'motivo_perda', 'motivo_detalhe', 'concorrente', 'data_retomada'].map((k) => [k, txt(d, k)]));
  const { error } = await rpc('comercial_mover', { p_op: op, p_etapa: txt(d, 'etapa'), p_dados: dados });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/${op}`);
  return { ok: 'Etapa atualizada.' };
}

export async function proximaAcao(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const op = txt(d, 'op');
  const { error } = await rpc('comercial_proxima_acao', { p_op: op, p_texto: txt(d, 'texto'), p_data: txt(d, 'data') || null });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/${op}`);
  return { ok: 'Próxima ação salva.' };
}

export async function registrar(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const op = txt(d, 'op');
  const { error } = await rpc('comercial_registrar', { p_op: op, p_tipo: txt(d, 'tipo') || 'nota', p_texto: txt(d, 'texto') });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/${op}`);
  return { ok: 'Registrado na linha do tempo.' };
}

export async function salvarDiagnostico(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const op = txt(d, 'op');
  const respostas = Object.fromEntries(ROTEIRO.map((q) => [q.id, txt(d, q.id)]).filter(([, v]) => v));
  if (!Object.keys(respostas).length) return { erro: 'Responda ao menos uma pergunta do roteiro.' };
  const { error } = await rpc('comercial_diagnostico', { p_op: op, p_respostas: respostas });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/${op}`);
  return { ok: 'Diagnóstico salvo.' };
}

export async function criarProposta(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const { data, error } = await rpc('proposta_criar', { p_op: txt(d, 'op') });
  if (error) return { erro: mensagemErro(error) };
  redirect(`/comercial/propostas/${data}`);
}

export async function definirProposta(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const id = txt(d, 'proposta');
  const { error } = await rpc('proposta_definir', {
    p_prop: id, p_vidas: Number(txt(d, 'vidas')) || null, p_unidades: d.getAll('unidades').map(String),
    p_premissas: txt(d, 'premissas'), p_validade: txt(d, 'validade') || null
  });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/propostas/${id}`);
  return { ok: 'Proposta atualizada.' };
}

export async function adicionarItem(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const id = txt(d, 'proposta');
  const preco = txt(d, 'preco').replace(',', '.');
  const { error } = await rpc('proposta_item_adicionar', {
    p_prop: id, p_servico: txt(d, 'servico'), p_quantidade: Number(txt(d, 'quantidade').replace(',', '.')), p_preco: preco ? Number(preco) : null
  });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/propostas/${id}`);
  return { ok: 'Item adicionado.' };
}

export async function removerItem(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const { error } = await rpc('proposta_item_remover', { p_item: txt(d, 'item') });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/propostas/${txt(d, 'proposta')}`);
  return undefined;
}

export async function enviarProposta(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const id = txt(d, 'proposta');
  const { error } = await rpc('proposta_enviar', { p_prop: id, p_destinatarios: txt(d, 'destinatarios'), p_validade: txt(d, 'validade') || null });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/propostas/${id}`);
  return { ok: 'Proposta registrada como enviada. Ela não muda mais; para negociar, crie uma nova versão.' };
}

export async function novaVersao(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const { data, error } = await rpc('proposta_nova_versao', { p_prop: txt(d, 'proposta') });
  if (error) return { erro: mensagemErro(error) };
  redirect(`/comercial/propostas/${data}`);
}

export async function decidir(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const id = txt(d, 'proposta');
  const aceita = txt(d, 'decisao') === 'aceita';
  const { error } = await rpc('proposta_decidir', { p_prop: id, p_aceita: aceita, p_motivo: txt(d, 'motivo') || null });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/comercial/propostas/${id}`);
  return { ok: aceita ? 'Proposta aceita. A tarefa de contrato e implantação foi criada.' : 'Recusa registrada.' };
}
