import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { hoje, somarDias } from '@/lib/formato';
import { FilaVisao, type Filtro, type Lembrete, type OS, type Tarefa } from './FilaVisao';

export const metadata = { title: 'Fila de ações' };

export default async function Fila({ searchParams }: { searchParams: Promise<{ ok?: string; g?: string }> }) {
  const s = await exigir(...OPERACAO);
  const { ok, g } = await searchParams;
  const filtro: Filtro = (['urgente', 'conferir', 'atribuir', 'terceiros'] as const).find((x) => x === g) ?? 'todas';
  const supabase = await supabaseServidor();
  const d = hoje();
  const [{ data: tarefas }, { data: oss }, { count: clientes }, { count: clinicas }] = await Promise.all([
    supabase.from('tarefas').select('id, grupo, titulo, detalhe, acao, ref_id, criado_em').eq('feito', false).order('criado_em'),
    supabase.from('ordens_servico')
      .select('id, numero, tipo, aso_tipo, titulo, prazo, status, agenda_data, agenda_hora, canal_registro, cliente:organizacoes!ordens_servico_cliente_id_fkey(nome), fornecedor:organizacoes!ordens_servico_fornecedor_id_fkey(nome), trabalhador:trabalhadores(nome)')
      .in('status', ['nova', 'agendada', 'devolvida']).order('prazo'),
    supabase.from('organizacoes').select('id', { count: 'exact', head: true }).eq('tipo', 'cliente'),
    supabase.from('organizacoes').select('id', { count: 'exact', head: true }).eq('tipo', 'fornecedor')
  ]);
  const em30 = somarDias(d, 30);
  const [{ count: docs }, { count: periodicos }, { data: vencidas }] = await Promise.all([
    supabase.from('documentos').select('id', { count: 'exact', head: true }).eq('substituido', false).lte('validade', em30),
    supabase.from('vw_vencimentos').select('id', { count: 'exact', head: true }).lte('proximo_aso', em30).eq('pedido_aberto', false),
    s.ativo.papel === 'isg_admin' ? supabase.from('faturas').select('valor_total').eq('status', 'aberta').lt('vencimento', d) : Promise.resolve({ data: [] as { valor_total: number }[] })
  ]);
  const lembretes: Lembrete[] = [];
  if (periodicos) lembretes.push({ titulo: `${periodicos} exame(s) periódico(s) vencendo em 30 dias`, detalhe: 'Ainda sem pedido. Marque e gere todos de uma vez.', href: '/trabalhadores?v=vencendo', botao: 'Ver vencimentos', icone: 'heart', tom: 'warn' });
  if (docs) lembretes.push({ titulo: `${docs} documento(s) vencido(s) ou vencendo em 30 dias`, detalhe: 'PGR, PCMSO ou laudos que precisam de renovação.', href: '/documentos?v=vencendo', botao: 'Ver documentos', icone: 'file', tom: 'warn' });
  if (vencidas?.length) lembretes.push({ titulo: `${vencidas.length} fatura(s) vencida(s) sem pagamento`, detalhe: `Total ${vencidas.reduce((a, f) => a + Number(f.valor_total), 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Cobre o cliente ou registre o pagamento.`, href: '/financeiro', botao: 'Ver faturas', icone: 'wallet', tom: 'bad' });
  return <FilaVisao lembretes={lembretes} filtro={filtro} ok={ok} d={d} lista={(tarefas ?? []) as Tarefa[]} abertas={(oss ?? []) as unknown as OS[]}
    semClientes={!clientes} temClinicas={!!clinicas} />;
}

