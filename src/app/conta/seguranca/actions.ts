'use server';

import { supabaseServidor } from '@/lib/supabase/server';
import type { EstadoAcao } from '@/components/AcaoForm';

export async function trocarSenha(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const nova = String(d.get('nova') ?? '');
  const conf = String(d.get('confirmacao') ?? '');
  if (nova.length < 10) return { erro: 'Use pelo menos 10 caracteres.' };
  if (nova !== conf) return { erro: 'As duas senhas não são iguais.' };
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erro: 'Sua sessão expirou. Entre de novo.' };
  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) {
    if (/same|different/i.test(error.message)) return { erro: 'A nova senha precisa ser diferente da atual.' };
    if (/weak|pwned|leaked/i.test(error.message)) return { erro: 'Essa senha é fraca ou já vazou em outro site. Escolha outra.' };
    if (/reauth|nonce|recent/i.test(error.message)) return { erro: 'Por segurança, saia e entre de novo antes de trocar a senha.' };
    return { erro: 'Não foi possível trocar a senha. Tente de novo.' };
  }
  return { ok: 'Senha trocada. Use a nova no próximo login.' };
}
