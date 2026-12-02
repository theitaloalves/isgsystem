import Link from 'next/link';
import { exigir, INTERNO } from '@/lib/sessao';
import { dinheiro } from '@/lib/formato';
import { corEmpresa, resumoEmpresas } from '@/lib/empresas';
import { Pendencias } from '@/components/empresa/Pendencias';

export const metadata = { title: 'Empresas' };

const ORDEM = ['t-red', 't-amber', 't-green'];

export default async function Empresas({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await exigir(...INTERNO);
  const verFin = s.ativo.papel === 'isg_admin' || s.ativo.papel === 'isg_financeiro';
  const { q } = await searchParams;
  const todas = (await resumoEmpresas(undefined, verFin))
    .filter((r) => !q || r.nome.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => ORDEM.indexOf(corEmpresa(a)) - ORDEM.indexOf(corEmpresa(b)) || a.nome.localeCompare(b.nome));
  const vidas = todas.reduce((a, r) => a + r.vidas, 0);

  return (
    <div className="wrap">
      <div className="head">
        <div><p className="eb">Clientes</p><h1>Empresas</h1>
          <p>Cada empresa reúne os funcionários, exames, documentos, contrato e faturas dela. As que precisam de atenção aparecem primeiro.</p></div>
        <form method="get" className="filtros"><input type="search" name="q" defaultValue={q ?? ''} placeholder="Buscar empresa" aria-label="Buscar empresa" /><button className="btn" type="submit">Buscar</button></form>
      </div>
      <p className="small muted">{todas.length} empresa(s) · {vidas} vida(s) atendida(s)</p>
      <div className="painel">
        {todas.map((r) => (
          <Link key={r.id} href={`/empresas/${r.id}`} className={`card c6 empresa-card ${corEmpresa(r)}`}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div><h2>{r.nome}</h2>
                <p className="small muted">{r.vidas} vida(s) · ASO em dia {r.asoEmDia}/{r.vidas}{verFin && r.contrato ? ` · ${dinheiro(r.contrato.mensalidade)}/mês` : ''}</p></div>
              {r.contrato?.status === 'implantacao' ? <span className="tag-t t-amber">Em implantação</span> : r.contrato ? <span className="tag-t t-green">Ativo</span> : <span className="tag-t t-purple">Sem contrato</span>}
            </div>
            <Pendencias r={r} />
          </Link>
        ))}
        {!todas.length && <div className="card c12 empty">{q ? 'Nenhuma empresa com esse nome.' : 'Nenhuma empresa cliente ainda. Ela aparece aqui quando a proposta é aceita e o contrato é criado.'}</div>}
      </div>
    </div>
  );
}
