'use server';

import { revalidatePath } from 'next/cache';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { falha } from '@/lib/formato';
import { senhaProvisoria } from '@/lib/senha';
import type { EstadoAcao } from '@/components/AcaoForm';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** O banco confirma que quem pede é da gestão geral antes de qualquer chamada com a chave de serviço. */
async function confirmarAdmin() {
  const supabase = await supabaseServidor();
  const { data } = await supabase.rpc('eh_admin');
  if (!data) throw new Error('Só a gestão geral da ISG cuida dos acessos.');
  return supabase;
}

export async function criarAcesso(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('isg_admin');
  const email = String(d.get('email') ?? '').trim().toLowerCase();
  const nome = String(d.get('nome') ?? '').trim();
  const papel = String(d.get('papel') ?? '');
  const orgFinal = String(d.get('org') ?? '');
  if (!EMAIL.test(email)) return { erro: 'Confira o e-mail.', campo: 'email' };
  if (!nome) return { erro: 'Informe o nome da pessoa.', campo: 'nome' };
  if (!papel || !orgFinal) return { erro: 'Escolha o tipo de acesso e a empresa.', campo: papel ? 'org' : 'papel' };
  try {
    const supabase = await confirmarAdmin();
    const { data: existente, error: e0 } = await supabase.rpc('admin_usuario_por_email', { p_email: email });
    if (e0) return falha(e0);
    let id = existente as string | null;
    let senha: string | undefined;
    if (!id) {
      senha = senhaProvisoria();
      const { data, error } = await supabaseAdmin().auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } });
      if (error || !data.user) return { erro: 'Não foi possível criar o login. Confira o e-mail e tente de novo.' };
      id = data.user.id;
    }
    const { error } = await supabase.rpc('admin_conceder_acesso', { p_usuario: id, p_nome: nome, p_email: email, p_papel: papel, p_org: orgFinal });
    if (error) {
      if (senha) await supabaseAdmin().auth.admin.deleteUser(id);
      return falha(error);
    }
    revalidatePath('/config/acessos');
    return senha
      ? { ok: `Acesso criado para ${email}. Senha provisória: ${senha} — mande por mensagem privada. No primeiro login a pessoa liga a verificação em duas etapas e pode trocar a senha em Segurança da conta.` }
      : { ok: `${email} já tinha login. O novo acesso foi somado ao que ela já tinha (ela escolhe em "Acessar como").` };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

export async function revogarAcesso(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('isg_admin');
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('admin_revogar_acesso', { p_vinculo: String(d.get('vinculo') ?? '') });
  if (error) return falha(error);
  revalidatePath('/config/acessos');
  return { ok: 'Acesso retirado.' };
}

export async function novaSenha(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('isg_admin');
  try {
    await confirmarAdmin();
    const senha = senhaProvisoria();
    const { error } = await supabaseAdmin().auth.admin.updateUserById(String(d.get('usuario') ?? ''), { password: senha });
    if (error) return { erro: 'Não foi possível gerar a senha. Tente de novo.' };
    return { ok: `Nova senha provisória: ${senha}` };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Para quem trocou ou perdeu o celular: apaga o autenticador, e a pessoa cadastra de novo no próximo login. */
export async function zerarDoisFatores(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const s = await exigir('isg_admin');
  const usuario = String(d.get('usuario') ?? '');
  if (usuario === s.userId) return { erro: 'Para o seu próprio celular, peça a outra pessoa da gestão geral.' };
  try {
    await confirmarAdmin();
    const adm = supabaseAdmin();
    const { data, error } = await adm.auth.admin.mfa.listFactors({ userId: usuario });
    if (error) return { erro: 'Não foi possível consultar o autenticador.' };
    for (const f of data.factors) await adm.auth.admin.mfa.deleteFactor({ id: f.id, userId: usuario });
    revalidatePath('/config/acessos');
    return { ok: 'Verificação zerada. No próximo login a pessoa escaneia um QR Code novo.' };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}
