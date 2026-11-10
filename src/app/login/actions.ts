'use server';

import { redirect } from 'next/navigation';
import { supabaseServidor } from '@/lib/supabase/server';
import type { EstadoAcao } from '@/components/AcaoForm';

export async function entrar(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const supabase = await supabaseServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(dados.get('email') ?? '').trim(),
    password: String(dados.get('senha') ?? '')
  });
  if (error) return { erro: 'E-mail ou senha incorretos.' };
  const volta = String(dados.get('volta') ?? '');
  redirect(volta.startsWith('/') && !volta.startsWith('//') ? volta : '/');
}

export async function sair() {
  const supabase = await supabaseServidor();
  await supabase.auth.signOut();
  redirect('/login');
}
