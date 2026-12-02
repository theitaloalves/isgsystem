import { diasEntre, hoje } from './formato';

export const TIPOS_DOC = ['PGR', 'PCMSO', 'LTCAT', 'Laudo de insalubridade', 'Laudo de periculosidade', 'AET', 'Relatório anual do PCMSO', 'Outro'];

/** Situação da validade: vencido, vence em até 60 dias ou em dia. */
export function situacaoDoc(validade: string | null): ['ok' | 'warn' | 'bad' | 'muted', string] {
  if (!validade) return ['muted', 'Sem validade'];
  const dias = diasEntre(hoje(), validade);
  if (dias < 0) return ['bad', `Vencido há ${-dias} dia(s)`];
  if (dias <= 60) return ['warn', `Vence em ${dias} dia(s)`];
  return ['ok', 'Em dia'];
}
