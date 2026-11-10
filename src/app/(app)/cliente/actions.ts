'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { mensagemErro } from '@/lib/formato';
import type { EstadoAcao } from '@/components/AcaoForm';

async function origem() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const h = await headers();
  return `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
}

export async function admitir(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const s = await exigir('cliente_rh', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc('rh_admitir', {
    p_cliente: s.ativo.organizacao_id,
    p_nome: String(dados.get('nome') ?? ''),
    p_cpf: String(dados.get('cpf') ?? ''),
    p_celular: String(dados.get('celular') ?? ''),
    p_unidade: String(dados.get('unidade') ?? '') || null,
    p_funcao: String(dados.get('funcao') ?? ''),
    p_inicio: String(dados.get('inicio') ?? '')
  });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/cliente');
  return { ok: 'Pedido de admissão criado.', link: `${await origem()}/f/${(data as { token: string }).token}` };
}

export async function novoLink(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir('cliente_rh', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc('rh_novo_link', { p_trabalhador: String(dados.get('trabalhador') ?? '') });
  if (error) return { erro: mensagemErro(error) };
  return { ok: 'Novo link gerado.', link: `${await origem()}/f/${data as string}` };
}

export async function confirmarExame(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir('cliente_rh', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('rh_confirmar_exame', { p_os: String(dados.get('os') ?? '') });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/cliente');
  return { ok: 'Presença confirmada.' };
}
