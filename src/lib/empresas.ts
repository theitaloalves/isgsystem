import 'server-only';
import { supabaseServidor } from './supabase/server';
import { hoje, somarDias } from './formato';

export type ResumoEmpresa = {
  id: string; nome: string; contrato: { id: string; status: string; mensalidade: number } | null;
  vidas: number; admissao: number; asoEmDia: number; periodicoVencido: number; periodicoVencendo: number; semAso: number;
  osAbertas: number; osAtrasadas: number; docsVencidos: number; docsVencendo: number; faltaPGR: boolean; faltaPCMSO: boolean;
  faturasVencidas: number; urgentes: number;
};

/** Um resumo por empresa cliente: o que está em dia e o que precisa de atenção. */
export async function resumoEmpresas(filtro?: string, verFin = false): Promise<ResumoEmpresa[]> {
  const supabase = await supabaseServidor();
  const d = hoje(); const em30 = somarDias(d, 30); const em60 = somarDias(d, 60);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const por = (q: any): PromiseLike<{ data: unknown }> => (filtro ? q.eq('cliente_id', filtro) : q);
  const [orgs, contratos, trabs, oss, docs, fats, tarefas] = await Promise.all([
    filtro ? supabase.from('organizacoes').select('id, nome, nome_fantasia').eq('id', filtro)
      : supabase.from('organizacoes').select('id, nome, nome_fantasia').eq('tipo', 'cliente').eq('status_conta', 'cliente').order('nome'),
    por(supabase.from('contratos').select('id, cliente_id, status, mensalidade').neq('status', 'encerrado')),
    por(supabase.from('vw_trabalhadores').select('cliente_id, status, proximo_aso').neq('status', 'desligado')),
    por(supabase.from('ordens_servico').select('cliente_id, prazo').in('status', ['nova', 'agendada', 'devolvida'])),
    por(supabase.from('documentos').select('cliente_id, tipo, validade').eq('substituido', false)),
    verFin ? por(supabase.from('faturas').select('cliente_id, vencimento').eq('status', 'aberta').lt('vencimento', d)) : Promise.resolve({ data: [] }),
    por(supabase.from('tarefas').select('cliente_id, grupo').eq('feito', false).eq('grupo', 'urgente'))
  ]);
  type Row = Record<string, string | null>;
  const de = (r: { data: unknown } | null, id: string) => ((r?.data ?? []) as Row[]).filter((x) => x.cliente_id === id);
  return ((orgs.data ?? []) as { id: string; nome: string; nome_fantasia: string | null }[]).map((o) => {
    const ts = de(trabs, o.id); const ativos = ts.filter((t) => t.status === 'ativo');
    const ds = de(docs, o.id);
    const valido = (tipo: string) => ds.some((x) => x.tipo === tipo && (!x.validade || x.validade >= d));
    const c = de(contratos, o.id)[0] as unknown as ResumoEmpresa['contrato'];
    const os = de(oss, o.id);
    return {
      id: o.id, nome: o.nome_fantasia || o.nome, contrato: c ?? null,
      vidas: ativos.length, admissao: ts.filter((t) => t.status === 'admissao').length,
      asoEmDia: ativos.filter((t) => t.proximo_aso && t.proximo_aso >= d).length,
      periodicoVencido: ativos.filter((t) => t.proximo_aso && t.proximo_aso < d).length,
      periodicoVencendo: ativos.filter((t) => t.proximo_aso && t.proximo_aso >= d && t.proximo_aso <= em30).length,
      semAso: ativos.filter((t) => !t.proximo_aso).length,
      osAbertas: os.length, osAtrasadas: os.filter((x) => (x.prazo ?? '') < d).length,
      docsVencidos: ds.filter((x) => x.validade && x.validade < d).length,
      docsVencendo: ds.filter((x) => x.validade && x.validade >= d && x.validade <= em60).length,
      faltaPGR: !valido('PGR'), faltaPCMSO: !valido('PCMSO'),
      faturasVencidas: de(fats, o.id).length, urgentes: de(tarefas, o.id).length
    };
  });
}

/** Cor geral da empresa: vermelho se há algo vencido ou urgente, âmbar se algo vence logo, verde se está tudo em dia. */
export function corEmpresa(r: ResumoEmpresa) {
  if (r.urgentes || r.periodicoVencido || r.osAtrasadas || r.docsVencidos || r.faturasVencidas) return 't-red';
  if (r.periodicoVencendo || r.docsVencendo || r.semAso || r.faltaPGR || r.faltaPCMSO || r.contrato?.status === 'implantacao') return 't-amber';
  return 't-green';
}
