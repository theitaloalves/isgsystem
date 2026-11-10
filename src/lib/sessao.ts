import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServidor } from './supabase/server';

export type Papel = 'isg_admin' | 'fornecedor_gestor' | 'medico' | 'tecnico' | 'cliente_dono' | 'cliente_rh';
export type Vinculo = { papel: Papel; organizacao_id: string; organizacao_nome: string; organizacao_tipo: string };

export const NOME_PAPEL: Record<Papel, string> = {
  isg_admin: 'ISG · gestão geral',
  fornecedor_gestor: 'Fornecedor · gestão',
  medico: 'Fornecedor · médico',
  tecnico: 'Fornecedor · técnico',
  cliente_dono: 'Cliente · dono',
  cliente_rh: 'Cliente · RH'
};
export const NIVEL: Record<Papel, string> = {
  isg_admin: 'Nível 1 · ISG',
  fornecedor_gestor: 'Nível 2 · Fornecedor', medico: 'Nível 2 · Fornecedor', tecnico: 'Nível 2 · Fornecedor',
  cliente_dono: 'Nível 3 · Cliente', cliente_rh: 'Nível 3 · Cliente'
};
export const INICIO: Record<Papel, string> = {
  isg_admin: '/isg', fornecedor_gestor: '/fornecedor', medico: '/medico', tecnico: '/tecnico', cliente_dono: '/cliente', cliente_rh: '/cliente'
};
const PRIORIDADE: Papel[] = ['isg_admin', 'cliente_rh', 'cliente_dono', 'fornecedor_gestor', 'medico', 'tecnico'];
export const COOKIE_PAPEL = 'isg_papel';

export type Sessao = { userId: string; email: string; nome: string; vinculos: Vinculo[]; ativo: Vinculo };

/** Usuário logado, seus vínculos e o papel em uso. Redireciona ao login se não houver sessão. */
export const sessao = cache(async (): Promise<Sessao> => {
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: vincs }, { data: perfil }] = await Promise.all([
    supabase.from('vinculos').select('papel, organizacao_id, organizacoes(nome, tipo)').eq('usuario_id', user.id).eq('ativo', true),
    supabase.from('perfis').select('nome').eq('id', user.id).maybeSingle()
  ]);
  const vinculos: Vinculo[] = (vincs ?? []).map((v) => {
    const org = v.organizacoes as unknown as { nome: string; tipo: string } | null;
    return { papel: v.papel as Papel, organizacao_id: v.organizacao_id, organizacao_nome: org?.nome ?? '', organizacao_tipo: org?.tipo ?? '' };
  }).sort((a, b) => PRIORIDADE.indexOf(a.papel) - PRIORIDADE.indexOf(b.papel));

  if (!vinculos.length) redirect('/login?erro=sem-vinculo');
  const escolhido = (await cookies()).get(COOKIE_PAPEL)?.value;
  const ativo = vinculos.find((v) => `${v.papel}:${v.organizacao_id}` === escolhido) ?? vinculos[0];
  return { userId: user.id, email: user.email ?? '', nome: perfil?.nome ?? user.email ?? '', vinculos, ativo };
});

/** Garante que o papel em uso é um dos permitidos para a página. */
export async function exigir(...papeis: Papel[]): Promise<Sessao> {
  const s = await sessao();
  if (!papeis.includes(s.ativo.papel)) redirect(INICIO[s.ativo.papel]);
  return s;
}
