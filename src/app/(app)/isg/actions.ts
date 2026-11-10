'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { mensagemErro } from '@/lib/formato';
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
