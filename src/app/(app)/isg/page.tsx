import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { hoje } from '@/lib/formato';
import { FilaVisao, type Filtro, type OS, type Tarefa } from './FilaVisao';

export const metadata = { title: 'Fila de ações' };

export default async function Fila({ searchParams }: { searchParams: Promise<{ ok?: string; g?: string }> }) {
  await exigir(...OPERACAO);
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
  return <FilaVisao filtro={filtro} ok={ok} d={d} lista={(tarefas ?? []) as Tarefa[]} abertas={(oss ?? []) as unknown as OS[]}
    semClientes={!clientes} temClinicas={!!clinicas} />;
}

