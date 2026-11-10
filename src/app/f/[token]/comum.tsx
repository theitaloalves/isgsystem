import { supabaseAnonimo } from '@/lib/supabase/server';

export type Resumo = {
  nome: string; empresa: string; funcao: string; status: string; epi_assinado: boolean; epis: string[]; cpf_final: string;
  pedido: { tipo: string; etapa: string } | null;
  exame: { tipo: string; data: string; hora: string; local: string; jejum: boolean } | null;
  asos: { tipo: string; data: string }[];
};

export async function carregarResumo(token: string): Promise<{ r?: Resumo; erro?: string }> {
  const { data, error } = await supabaseAnonimo().rpc('funcionario_resumo', { p_token: token });
  if (error) return { erro: error.message };
  return { r: data as Resumo };
}

export function TelaErro({ msg }: { msg: string }) {
  return <main className="fphone"><div className="screen"><h2>Link indisponível</h2><p className="muted">{msg}</p></div></main>;
}

