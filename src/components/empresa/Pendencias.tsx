import type { ResumoEmpresa } from '@/lib/empresas';

export function Pendencias({ r }: { r: ResumoEmpresa }) {
  const itens: [string, string][] = [];
  if (r.urgentes) itens.push(['t-red', `${r.urgentes} urgente(s)`]);
  if (r.periodicoVencido) itens.push(['t-red', `${r.periodicoVencido} periódico(s) vencido(s)`]);
  if (r.osAtrasadas) itens.push(['t-red', `${r.osAtrasadas} OS atrasada(s)`]);
  if (r.docsVencidos) itens.push(['t-red', `${r.docsVencidos} documento(s) vencido(s)`]);
  if (r.faturasVencidas) itens.push(['t-red', `${r.faturasVencidas} fatura(s) vencida(s)`]);
  if (r.periodicoVencendo) itens.push(['t-amber', `${r.periodicoVencendo} periódico(s) em 30 dias`]);
  if (r.semAso) itens.push(['t-amber', `${r.semAso} sem ASO`]);
  if (r.faltaPGR || r.faltaPCMSO) itens.push(['t-amber', `Falta ${[r.faltaPGR && 'PGR', r.faltaPCMSO && 'PCMSO'].filter(Boolean).join(' e ')}`]);
  if (r.docsVencendo) itens.push(['t-amber', `${r.docsVencendo} documento(s) vencendo`]);
  if (r.osAbertas - r.osAtrasadas > 0) itens.push(['t-blue', `${r.osAbertas - r.osAtrasadas} OS com a clínica`]);
  if (r.admissao) itens.push(['t-blue', `${r.admissao} em admissão`]);
  if (!itens.length) itens.push(['t-green', 'Tudo em dia']);
  return <div className="chips">{itens.map(([c, t]) => <span key={t} className={`tag-t ${c}`}>{t}</span>)}</div>;
}
