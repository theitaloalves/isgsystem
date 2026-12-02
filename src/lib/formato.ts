// Datas são tratadas como dias (YYYY-MM-DD), sem fuso, para não "voltar um dia".
export function hoje(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}
export function br(d?: string | null): string {
  if (!d) return '—';
  const [y, m, dia] = d.slice(0, 10).split('-');
  return `${dia}/${m}/${y}`;
}
export function brCurta(d?: string | null): string {
  if (!d) return '—';
  const [, m, dia] = d.slice(0, 10).split('-');
  return `${dia}/${m}`;
}
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(b.slice(0, 10) + 'T12:00:00Z') - Date.parse(a.slice(0, 10) + 'T12:00:00Z')) / 864e5);
}
export function somarDias(d: string, n: number): string {
  const x = new Date(d.slice(0, 10) + 'T12:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export function diaSemana(d: string): string {
  return ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(d.slice(0, 10) + 'T12:00:00Z').getUTCDay()];
}
export function hora(h?: string | null): string {
  return h ? h.slice(0, 5) : '';
}
export function cpf(c?: string | null): string {
  if (!c || c.length !== 11) return c ?? '';
  return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`;
}
export function primeiroNome(n: string): string {
  return n.split(' ')[0];
}

export const TIPO_PEDIDO: Record<string, string> = {
  admissao: 'Admissão', mudanca: 'Mudança de função', desligamento: 'Desligamento', afastamento: 'Afastamento',
  retorno: 'Retorno ao trabalho', acidente: 'Acidente', periodico: 'Exame periódico'
};

const ETAPAS: Record<string, [string, number]> = {
  precadastro: ['Aguardando pré-cadastro', 1], validacao: ['ISG validando', 1], agendamento: ['Aguardando agendamento', 2],
  agendado: ['Exame agendado', 2], resultado: ['ASO em conferência', 3], transmissao: ['Informando ao governo', 3],
  concluido: ['Concluído', 4], inapto: ['A ISG vai entrar em contato', 3]
};
export function etapa(e: string, tipo?: string): { texto: string; passo: number } {
  const [texto, passo] = ETAPAS[e] ?? [e, 1];
  if (e === 'concluido' && tipo && ['admissao', 'mudanca', 'retorno', 'periodico'].includes(tipo)) return { texto: 'Apto · informado ao governo', passo };
  return { texto, passo };
}

export type Situacao = { tom: 'ok' | 'warn' | 'bad' | 'muted' | 'info'; texto: string; nivel: number; motivo?: string };
/** Situação do funcionário a partir do status e do próximo exame. */
export function situacao(t: { status: string; proximo_aso: string | null; epi_assinado?: boolean }): Situacao {
  if (t.status === 'desligado') return { tom: 'muted', texto: 'Desligado', nivel: 0 };
  if (t.status === 'admissao') return { tom: 'info', texto: 'Em admissão', nivel: 0 };
  if (t.status === 'afastado') return { tom: 'muted', texto: 'Afastado', nivel: 0 };
  if (!t.proximo_aso) return { tom: 'bad', texto: 'Sem ASO', nivel: 3, motivo: 'Nenhum ASO registrado' };
  const d = diasEntre(hoje(), t.proximo_aso);
  if (d < 0) return { tom: 'bad', texto: 'Vencido', nivel: 3, motivo: `Exame periódico venceu em ${br(t.proximo_aso)}` };
  if (d <= 30) return { tom: 'warn', texto: 'Vencendo', nivel: 2, motivo: `Exame periódico vence em ${br(t.proximo_aso)}` };
  if (t.epi_assinado === false) return { tom: 'warn', texto: 'Vencendo', nivel: 2, motivo: 'Ficha de EPI sem assinatura' };
  return { tom: 'ok', texto: 'Em dia', nivel: 1 };
}

/** Mensagem legível de um erro do banco (as funções já levantam mensagens em português). */
export function mensagemErro(e: { message?: string } | null | undefined): string {
  const m = e?.message ?? 'Algo deu errado. Tente de novo.';
  if (m.includes('JWT') || m.includes('session')) return 'Sua sessão expirou. Entre de novo.';
  return m;
}

const CAMPOS_ERRO: [RegExp, string][] = [
  [/\bCPF\b/i, 'cpf'], [/\bCNPJ\b/i, 'cnpj'], [/e-?mail/i, 'email'], [/celular|telefone|whatsapp/i, 'celular'],
  [/nascimento/i, 'nascimento'], [/validade/i, 'validade'], [/\bCRM\b/i, 'crm'], [/fun[çc][ãa]o/i, 'funcao'], [/unidade/i, 'unidade'],
  [/nome/i, 'nome'], [/data/i, 'data'], [/valor|pre[çc]o/i, 'valor']
];
/** Erro do banco já com o campo provável, para o formulário destacar e levar o cursor até ele. */
export function falha(e: { message?: string } | null | undefined): { erro: string; campo?: string } {
  const erro = mensagemErro(e);
  return { erro, campo: CAMPOS_ERRO.find(([r]) => r.test(erro))?.[1] };
}

export function dinheiro(v: number | string | null | undefined): string {
  return Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
export function cnpj(c?: string | null): string {
  if (!c || c.length !== 14) return c ?? '';
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`;
}
