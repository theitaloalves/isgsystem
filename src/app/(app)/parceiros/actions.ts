'use server';

import { revalidatePath } from 'next/cache';
import { COMERCIAL, exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { mensagemErro } from '@/lib/formato';
import type { EstadoAcao } from '@/components/AcaoForm';

const txt = (d: FormData, k: string) => String(d.get(k) ?? '').trim();

export async function novoParceiro(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...COMERCIAL);
  const supabase = await supabaseServidor();
  const doc = txt(d, 'documento').replace(/\D/g, '');
  const { error } = await supabase.from('organizacoes').insert({ tipo: 'indicador', nome: txt(d, 'nome'), cnpj: doc.length === 14 ? doc : null, municipio: txt(d, 'municipio') || null });
  if (error) return { erro: error.code === '23505' ? 'Este documento já está cadastrado.' : mensagemErro(error) };
  revalidatePath('/parceiros');
  return { ok: 'Parceiro cadastrado. Agora convide a pessoa pelo e-mail.' };
}

/** Cria o login do parceiro (convite por e-mail) e o vínculo de acesso ao portal. */
export async function convidarParceiro(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir('isg_admin');
  const supabase = await supabaseServidor();
  const parceiro = txt(d, 'parceiro');
  const email = txt(d, 'email').toLowerCase();
  // o banco confirma que o parceiro existe e que quem chama pode ver
  const { data: org } = await supabase.from('organizacoes').select('id, nome').eq('id', parceiro).eq('tipo', 'indicador').maybeSingle();
  if (!org) return { erro: 'Parceiro não encontrado.' };
  const admin = supabaseAdmin();
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  const { data: conv, error } = await admin.auth.admin.inviteUserByEmail(email, base ? { redirectTo: `${base}/conta/seguranca` } : undefined);
  let userId = conv?.user?.id;
  if (error) {
    // já tem login: só cria o vínculo
    const { data: lista } = await admin.auth.admin.listUsers({ perPage: 1000 });
    userId = lista?.users.find((u) => u.email === email)?.id;
    if (!userId) return { erro: `Não foi possível convidar: ${error.message}` };
  }
  await admin.from('perfis').upsert({ id: userId, nome: org.nome, email }, { onConflict: 'id', ignoreDuplicates: true });
  const { error: e2 } = await supabase.from('vinculos').upsert({ usuario_id: userId, organizacao_id: parceiro, papel: 'parceiro_comercial' }, { onConflict: 'usuario_id,organizacao_id,papel' });
  if (e2) return { erro: mensagemErro(e2) };
  return { ok: `Convite enviado para ${email}.` };
}
