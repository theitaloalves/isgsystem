import { hoje } from '@/lib/formato';
import { Pill } from './ui';

export function SituacaoFatura({ status, vencimento }: { status: string; vencimento: string }) {
  if (status === 'paga') return <Pill tom="ok">Paga</Pill>;
  if (status === 'cancelada') return <Pill tom="muted">Cancelada</Pill>;
  return vencimento < hoje() ? <Pill tom="bad">Vencida</Pill> : <Pill tom="warn">Em aberto</Pill>;
}
