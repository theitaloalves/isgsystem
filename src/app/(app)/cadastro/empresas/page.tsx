import Link from 'next/link';
import { exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { cnpj } from '@/lib/formato';
import { STATUS_CONTA } from '@/lib/comercial';
import { Cabecalho, Pill } from '@/components/ui';

export const metadata = { title: 'Empresas' };

export default async function Empresas({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await exigir(...INTERNO);
  const { status, q } = await searchParams;
  const supabase = await supabaseServidor();
  let consulta = supabase.from('organizacoes')
    .select('id, nome, nome_fantasia, cnpj, municipio, uf, status_conta, grupo:grupos_economicos(nome), unidades(trabalhadores, trabalhadores_confirmado)')
    .eq('tipo', 'cliente').order('nome');
  if (status) consulta = consulta.eq('status_conta', status);
  if (q) consulta = consulta.or(`nome.ilike.%${q.replace(/[%,()]/g, '')}%,nome_fantasia.ilike.%${q.replace(/[%,()]/g, '')}%`);
  const { data } = await consulta;
  return (
    <div className="wrap">
      <Cabecalho titulo="Empresas" sub="Cadastro único para vendas e operação" acao={<Link className="btn pri" href="/comercial/novo">Novo lead</Link>} />
      <form className="row" method="get">
        <div className="chips">
          <Link className={`chip ${!status ? 'on' : ''}`} href="/cadastro/empresas">Todas</Link>
          {Object.entries(STATUS_CONTA).map(([k, v]) => <Link key={k} className={`chip ${status === k ? 'on' : ''}`} href={`/cadastro/empresas?status=${k}`}>{v}</Link>)}
        </div>
        <input name="q" defaultValue={q ?? ''} placeholder="Buscar por nome" aria-label="Buscar por nome" style={{ maxWidth: 260 }} />
      </form>
      <div className="card tbl-wrap"><table>
        <thead><tr><th>Empresa</th><th>CNPJ</th><th>Cidade</th><th>Trabalhadores</th><th>Situação</th></tr></thead>
        <tbody>
          {(data ?? []).map((e) => {
            const unis = (e.unidades ?? []) as { trabalhadores: number | null; trabalhadores_confirmado: boolean }[];
            const total = unis.reduce((a, u) => a + (u.trabalhadores ?? 0), 0);
            const estimado = unis.some((u) => u.trabalhadores != null && !u.trabalhadores_confirmado);
            return (
              <tr key={e.id}>
                <td><Link href={`/cadastro/empresas/${e.id}`}><b>{e.nome_fantasia || e.nome}</b></Link>{(e.grupo as unknown as { nome: string } | null) && <><br /><span className="small faint">{(e.grupo as unknown as { nome: string }).nome}</span></>}</td>
                <td className="mono">{e.cnpj ? cnpj(e.cnpj) : <span className="faint">a informar</span>}</td>
                <td className="small">{e.municipio ? `${e.municipio}/${e.uf ?? ''}` : '—'}</td>
                <td className="num">{total || '—'}{estimado && <span className="small c-warn"> estimado</span>}</td>
                <td><Pill tom={e.status_conta === 'cliente' ? 'ok' : e.status_conta === 'encerrado' ? 'muted' : 'info'}>{STATUS_CONTA[e.status_conta ?? 'lead']}</Pill></td>
              </tr>
            );
          })}
          {!data?.length && <tr><td colSpan={5} className="empty">Nenhuma empresa encontrada</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
