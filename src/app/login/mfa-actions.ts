'use server';

import { redirect } from 'next/navigation';
import { supabaseServidor } from '@/lib/supabase/server';
import type { EstadoAcao } from '@/components/AcaoForm';

export type EstadoCadastro = EstadoAcao & { fatorId?: string; qr?: string; segredo?: string };

/** Confere o código do autenticador e eleva a sessão para o nível 2 (aal2). */
export async function verificarCodigo(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const supabase = await supabaseServidor();
  const codigo = String(dados.get('codigo') ?? '').replace(/\D/g, '');
  const { data: fatores } = await supabase.auth.mfa.listFactors();
  const fator = fatores?.totp?.[0];
  if (!fator) redirect('/conta/seguranca');
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo });
  if (error) return { erro: 'Código inválido ou expirado. Confira o relógio do celular e tente de novo.' };
  redirect('/');
}

/** Começa o cadastro do autenticador: gera o QR Code e o segredo. */
export async function iniciarCadastro(_: EstadoCadastro): Promise<EstadoCadastro> {
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  // remove tentativas anteriores não concluídas
  const { data: fatores } = await supabase.auth.mfa.listFactors();
  for (const f of fatores?.all ?? []) {
    if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `ISG ${new Date().toISOString().slice(0, 10)}` });
  if (error || !data) return { erro: 'Não foi possível começar o cadastro. Tente de novo.' };
  return { fatorId: data.id, qr: data.totp.qr_code, segredo: data.totp.secret };
}

/** Conclui o cadastro com o primeiro código gerado pelo aplicativo. */
export async function concluirCadastro(estado: EstadoCadastro, dados: FormData): Promise<EstadoCadastro> {
  const supabase = await supabaseServidor();
  const fatorId = String(dados.get('fator') ?? '');
  const codigo = String(dados.get('codigo') ?? '').replace(/\D/g, '');
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo });
  if (error) return { ...estado, erro: 'Código inválido. Confira se escaneou o QR Code certo e tente de novo.' };
  redirect('/');
}
