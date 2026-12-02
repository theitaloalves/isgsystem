'use server';

import { revalidatePath } from 'next/cache';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { falha } from '@/lib/formato';
import type { EstadoAcao } from '@/components/AcaoForm';

export async function agendar(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir('fornecedor_gestor');
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('fornecedor_agendar', {
    p_os: String(dados.get('os') ?? ''),
    p_profissional: String(dados.get('profissional') ?? ''),
    p_data: String(dados.get('data') ?? ''),
    p_hora: String(dados.get('hora') ?? '')
  });
  if (error) return falha(error);
  revalidatePath('/fornecedor');
  return { ok: 'Agendado. O funcionário vê a data no link dele.' };
}
