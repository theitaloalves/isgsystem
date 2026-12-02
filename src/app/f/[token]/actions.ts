'use server';

import { redirect } from 'next/navigation';
import { supabaseAnonimo } from '@/lib/supabase/server';
import type { EstadoAcao } from '@/components/AcaoForm';

export async function enviarPrecadastro(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const token = String(dados.get('token') ?? '');
  const { error } = await supabaseAnonimo().rpc('funcionario_precadastro', {
    p_token: token,
    p_nome: String(dados.get('nome') ?? ''),
    p_nascimento: String(dados.get('nascimento') ?? '') || null,
    p_cep: String(dados.get('cep') ?? ''),
    p_endereco: [String(dados.get('endereco') ?? '').replace(/,\s*$/, ''), [String(dados.get('numero') ?? '').trim(), String(dados.get('complemento') ?? '').trim()].filter(Boolean).join(' - '), String(dados.get('cidade') ?? '').trim()].filter(Boolean).join(', '),
    p_funcao_ok: dados.get('funcao_ok') === 'sim'
  });
  if (error) return { erro: error.message, campo: /nascimento/i.test(error.message) ? 'nascimento' : /cep/i.test(error.message) ? 'cep' : undefined };
  redirect(`/f/${token}`);
}

export async function assinarEpi(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const token = String(dados.get('token') ?? '');
  if (!dados.get('ciente')) return { erro: 'Marque a confirmação para assinar.' };
  const { error } = await supabaseAnonimo().rpc('funcionario_assinar_epi', { p_token: token });
  if (error) return { erro: error.message };
  redirect(`/f/${token}`);
}
