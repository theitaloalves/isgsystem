'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { mensagemErro } from '@/lib/formato';
import type { EstadoAcao } from '@/components/AcaoForm';

const MAX = 10 * 1024 * 1024;

export async function registrarASO(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir('medico', 'fornecedor_gestor');
  const os = String(dados.get('os') ?? '');
  const conclusao = String(dados.get('conclusao') ?? '');
  if (conclusao !== 'apto' && conclusao !== 'inapto') return { erro: 'Marque a conclusão: apto ou inapto.' };

  const supabase = await supabaseServidor();
  // 1. o banco confirma que este usuário pode registrar esta OS
  const { data: pode, error: e0 } = await supabase.rpc('pode_registrar_aso', { p_os: os });
  if (e0 || !pode) return { erro: 'Você não tem permissão para registrar este ASO.' };

  // 2. só então o arquivo vai para o armazenamento privado
  let caminho: string | null = null;
  const arquivo = dados.get('arquivo');
  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.type !== 'application/pdf') return { erro: 'Envie o ASO em PDF.' };
    if (arquivo.size > MAX) return { erro: 'O PDF passa de 10 MB.' };
    const { data: o } = await supabase.from('ordens_servico').select('cliente_id').eq('id', os).single();
    caminho = `${o?.cliente_id}/${os}/${Date.now()}.pdf`;
    const { error: e1 } = await supabaseAdmin().storage.from('asos').upload(caminho, arquivo, { contentType: 'application/pdf', upsert: false });
    if (e1) return { erro: 'Não foi possível guardar o PDF. Tente de novo.' };
  } else if (!dados.get('ja_tem_arquivo')) {
    return { erro: 'Anexe o PDF do ASO.' };
  }

  // 3. registro do resultado (sem resultados de exames: só a conclusão)
  const { error } = await supabase.rpc('medico_registrar_aso', {
    p_os: os,
    p_data: String(dados.get('data') ?? ''),
    p_medico: String(dados.get('medico') ?? ''),
    p_crm: String(dados.get('crm') ?? ''),
    p_conclusao: conclusao,
    p_obs: String(dados.get('obs') ?? ''),
    p_arquivo: caminho
  });
  if (error) {
    if (caminho) await supabaseAdmin().storage.from('asos').remove([caminho]);
    return { erro: mensagemErro(error) };
  }
  revalidatePath('/medico');
  redirect('/medico?ok=1');
}
