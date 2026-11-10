'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_PAPEL, INICIO, sessao } from '@/lib/sessao';

export async function trocarPapel(dados: FormData) {
  const s = await sessao();
  const valor = String(dados.get('papel') ?? '');
  const v = s.vinculos.find((x) => `${x.papel}:${x.organizacao_id}` === valor);
  if (!v) redirect('/');
  (await cookies()).set(COOKIE_PAPEL, valor, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
  redirect(INICIO[v.papel]);
}
