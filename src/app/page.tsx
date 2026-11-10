import { redirect } from 'next/navigation';
import { INICIO, sessao } from '@/lib/sessao';

export default async function Raiz() {
  const s = await sessao();
  redirect(INICIO[s.ativo.papel]);
}
