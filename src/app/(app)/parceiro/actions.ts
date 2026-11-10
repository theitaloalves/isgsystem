'use server';

import { revalidatePath } from 'next/cache';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { mensagemErro } from '@/lib/formato';
import type { EstadoAcao } from '@/components/AcaoForm';

export async function indicar(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('parceiro_comercial');
  const supabase = await supabaseServidor();
  const p = Object.fromEntries(['empresa', 'cnpj', 'contato_nome', 'contato_telefone', 'cidade', 'observacao'].map((k) => [k, String(d.get(k) ?? '').trim()]));
  const { error } = await supabase.rpc('parceiro_indicar', { p });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/parceiro');
  return { ok: 'Indicação registrada. A ISG faz o primeiro contato.' };
}
