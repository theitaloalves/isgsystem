import { exigir } from '@/lib/sessao';
import { Aviso, Cabecalho } from '@/components/ui';

export const metadata = { title: 'Faturas' };

export default async function FinanceiroCliente() {
  const s = await exigir('cliente_financeiro', 'cliente_dono');
  return (
    <div className="wrap">
      <Cabecalho titulo="Faturas" sub={s.ativo.organizacao_nome} />
      <Aviso>A fatura única mensal, com a segunda via e o histórico, chega com o motor de faturamento (bloco E).</Aviso>
    </div>
  );
}
