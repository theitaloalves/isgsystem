import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServidor } from './supabase/server';

export type Papel =
  | 'isg_admin' | 'isg_comercial' | 'isg_operacao' | 'isg_financeiro'
  | 'fornecedor_gestor' | 'medico' | 'tecnico'
  | 'cliente_dono' | 'cliente_rh' | 'cliente_financeiro'
  | 'parceiro_comercial';
export type Vinculo = { papel: Papel; organizacao_id: string; organizacao_nome: string; organizacao_tipo: string };

export const NOME_PAPEL: Record<Papel, string> = {
  isg_admin: 'ISG · gestão geral', isg_comercial: 'ISG · comercial', isg_operacao: 'ISG · operação', isg_financeiro: 'ISG · financeiro',
  fornecedor_gestor: 'Fornecedor · gestão', medico: 'Fornecedor · médico', tecnico: 'Fornecedor · técnico',
  cliente_dono: 'Cliente · dono', cliente_rh: 'Cliente · RH', cliente_financeiro: 'Cliente · financeiro',
  parceiro_comercial: 'Parceiro comercial'
};
export const NIVEL: Record<Papel, string> = {
  isg_admin: 'Nível 1 · ISG', isg_comercial: 'Nível 1 · ISG', isg_operacao: 'Nível 1 · ISG', isg_financeiro: 'Nível 1 · ISG',
  fornecedor_gestor: 'Nível 2 · Fornecedor', medico: 'Nível 2 · Fornecedor', tecnico: 'Nível 2 · Fornecedor',
  cliente_dono: 'Nível 3 · Cliente', cliente_rh: 'Nível 3 · Cliente', cliente_financeiro: 'Nível 3 · Cliente',
  parceiro_comercial: 'Parceiro comercial'
};
export const INICIO: Record<Papel, string> = {
  isg_admin: '/isg', isg_operacao: '/isg', isg_comercial: '/comercial', isg_financeiro: '/cadastro/empresas',
  fornecedor_gestor: '/fornecedor', medico: '/medico', tecnico: '/tecnico',
  cliente_dono: '/cliente', cliente_rh: '/cliente', cliente_financeiro: '/cliente/financeiro',
  parceiro_comercial: '/parceiro'
};
const PRIORIDADE: Papel[] = ['isg_admin', 'isg_comercial', 'isg_operacao', 'isg_financeiro', 'cliente_rh', 'cliente_dono', 'cliente_financeiro',
  'fornecedor_gestor', 'medico', 'tecnico', 'parceiro_comercial'];
export const COOKIE_PAPEL = 'isg_papel';

/** Papéis por área do sistema */
export const COMERCIAL: Papel[] = ['isg_admin', 'isg_comercial'];
export const INTERNO: Papel[] = ['isg_admin', 'isg_comercial', 'isg_operacao', 'isg_financeiro'];
export const OPERACAO: Papel[] = ['isg_admin', 'isg_operacao'];

export type Sessao = { userId: string; email: string; nome: string; vinculos: Vinculo[]; ativo: Vinculo };

/** Dois fatores obrigatórios, salvo MFA_OBRIGATORIO=false (só para demonstração local). */
export const mfaObrigatorio = () => process.env.MFA_OBRIGATORIO !== 'false';

/** Usuário logado, seus vínculos e o papel em uso. Garante o segundo fator antes de liberar qualquer tela. */
export const sessao = cache(async (): Promise<Sessao> => {
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') redirect('/login/2fa');
  if (mfaObrigatorio() && aal?.nextLevel !== 'aal2') redirect('/conta/seguranca?obrigatorio=1');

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
