'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { mensagemErro } from '@/lib/formato';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { provedorESocial, type EventoParaEnvio } from '@/lib/esocial/provedor';
import type { EstadoAcao } from '@/components/AcaoForm';

export async function gerarOS(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('isg_gerar_os', {
    p_pedido: String(dados.get('pedido') ?? ''),
    p_fornecedor: String(dados.get('fornecedor') ?? ''),
    p_prazo: String(dados.get('prazo') ?? '')
  });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg');
  redirect('/isg?ok=os');
}

export async function devolverOS(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('isg_devolver_os', { p_os: String(dados.get('os') ?? ''), p_motivo: String(dados.get('motivo') ?? '') });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg');
  redirect('/isg?ok=devolvido');
}

export async function confirmarASO(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('isg_confirmar_aso', { p_os: String(dados.get('os') ?? '') });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg');
  redirect('/isg/esocial?ok=conferido');
}

export async function fecharTarefa(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('isg_fechar_tarefa', { p_tarefa: String(dados.get('tarefa') ?? '') });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg');
  return { ok: 'Registrado.' };
}

async function transmitirUm(id: string) {
  const supabase = await supabaseServidor();
  const { data: ev, error } = await supabase.from('eventos_esocial')
    .select('id, tipo, status, payload, cliente:organizacoes!eventos_esocial_cliente_id_fkey(cnpj)').eq('id', id).single();
  if (error || !ev) throw new Error('Evento não encontrado');
  if (ev.status !== 'conferido') throw new Error('Só eventos conferidos podem ser transmitidos');
  const envio: EventoParaEnvio = {
    id: ev.id, tipo: ev.tipo as EventoParaEnvio['tipo'], payload: ev.payload as Record<string, unknown>,
    cnpjEmpregador: (ev.cliente as unknown as { cnpj: string } | null)?.cnpj ?? ''
  };
  const r = await provedorESocial().transmitir(envio);
  const { error: e2 } = await supabase.rpc('isg_registrar_transmissao', {
    p_evento: id, p_aceito: r.aceito, p_recibo: r.aceito ? r.recibo : null, p_erro: r.aceito ? null : r.erro
  });
  if (e2) throw new Error(mensagemErro(e2));
  return r.aceito;
}

export async function transmitir(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  try {
    const ok = await transmitirUm(String(dados.get('evento') ?? ''));
    revalidatePath('/isg/esocial');
    return ok ? { ok: 'Aceito pelo eSocial.' } : { erro: 'O eSocial rejeitou o evento. Veja o motivo na lista.' };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

export async function transmitirTodos(_: EstadoAcao): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { data } = await supabase.from('eventos_esocial').select('id').eq('status', 'conferido');
  let aceitos = 0, rejeitados = 0;
  for (const ev of data ?? []) {
    try { (await transmitirUm(ev.id)) ? aceitos++ : rejeitados++; } catch { rejeitados++; }
  }
  revalidatePath('/isg/esocial');
  return rejeitados ? { erro: `${aceitos} aceito(s), ${rejeitados} rejeitado(s). Veja os motivos na lista.` } : { ok: `${aceitos} evento(s) aceito(s) pelo eSocial.` };
}

export async function reabrirEvento(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('isg_reabrir_evento', { p_evento: String(dados.get('evento') ?? ''), p_payload: null });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg/esocial');
  return { ok: 'Evento pronto para transmitir de novo.' };
}

// ---- A ISG registra em nome da clínica (o que chegou por WhatsApp, e-mail ou telefone) ----
const MAX_PDF = 10 * 1024 * 1024;
const canal = (d: FormData) => String(d.get('canal') ?? '').trim();

export async function registrarAgendamento(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const h = String(dados.get('hora') ?? '');
  const { error } = await supabase.rpc('isg_registrar_agendamento', {
    p_os: String(dados.get('os') ?? ''), p_data: String(dados.get('data') ?? ''), p_hora: h || null, p_canal: canal(dados)
  });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg');
  redirect('/isg?g=terceiros&ok=agendado');
}

export async function lancarASO(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const os = String(dados.get('os') ?? '');
  const conclusao = String(dados.get('conclusao') ?? '');
  if (conclusao !== 'apto' && conclusao !== 'inapto') return { erro: 'Marque a conclusão: apto ou inapto.' };
  const c = canal(dados);
  if (!c) return { erro: 'Informe como o ASO chegou.' };
  const supabase = await supabaseServidor();
  const { data: pode, error: e0 } = await supabase.rpc('pode_registrar_aso', { p_os: os });
  if (e0 || !pode) return { erro: 'Esta OS não está aberta para lançar ASO.' };

  let caminho: string | null = null;
  const arquivo = dados.get('arquivo');
  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.type !== 'application/pdf') return { erro: 'Envie o ASO em PDF.' };
    if (arquivo.size > MAX_PDF) return { erro: 'O PDF passa de 10 MB.' };
    const { data: o } = await supabase.from('ordens_servico').select('cliente_id').eq('id', os).single();
    caminho = `${o?.cliente_id}/${os}/${Date.now()}.pdf`;
    const { error: e1 } = await supabaseAdmin().storage.from('asos').upload(caminho, arquivo, { contentType: 'application/pdf', upsert: false });
    if (e1) return { erro: 'Não foi possível guardar o PDF. Tente de novo.' };
  } else if (!dados.get('ja_tem_arquivo')) {
    return { erro: 'Anexe o PDF do ASO que a clínica mandou.' };
  }

  const { error } = await supabase.rpc('isg_registrar_aso', {
    p_os: os, p_data: String(dados.get('data') ?? ''), p_medico: String(dados.get('medico') ?? ''), p_crm: String(dados.get('crm') ?? ''),
    p_conclusao: conclusao, p_obs: String(dados.get('obs') ?? ''), p_arquivo: caminho, p_canal: c
  });
  if (error) {
    if (caminho) await supabaseAdmin().storage.from('asos').remove([caminho]);
    return { erro: mensagemErro(error) };
  }
  revalidatePath('/isg');
  redirect('/isg?g=conferir&ok=aso');
}
