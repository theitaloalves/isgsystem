import Link from 'next/link';
import { exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { brCurta, diasEntre, hoje } from '@/lib/formato';
import { ETAPAS_FUNIL, MOTIVOS_PERDA, NOME_ETAPA } from '@/lib/comercial';
import { Cabecalho, Pill } from '@/components/ui';

export const metadata = { title: 'Funil' };

type Op = {
  id: string; titulo: string; etapa: string; proxima_acao: string | null; proxima_data: string | null; vidas_estimadas: number | null;
  responsavel_id: string | null; motivo_perda: string | null; movimentada_em: string;
  empresa: { nome: string; nome_fantasia: string | null } | null; parceiro: { nome: string } | null;
};

export default async function Funil({ searchParams }: { searchParams: Promise<{ meus?: string }> }) {
  const s = await exigir(...INTERNO);
  const { meus } = await searchParams;
  const supabase = await supabaseServidor();
  let q = supabase.from('oportunidades')
    .select('id, titulo, etapa, proxima_acao, proxima_data, vidas_estimadas, responsavel_id, motivo_perda, movimentada_em, empresa:organizacoes!oportunidades_organizacao_id_fkey(nome, nome_fantasia), parceiro:organizacoes!oportunidades_parceiro_id_fkey(nome)')
    .order('proxima_data', { ascending: true, nullsFirst: false });
  if (meus) q = q.eq('responsavel_id', s.userId);
  const { data } = await q;
  const ops = (data ?? []) as unknown as Op[];
  const d = hoje();
  const abertas = ETAPAS_FUNIL.filter((e) => e.numero <= 5);
  const encerradas = ops.filter((o) => ['ganho', 'perdido', 'adiado'].includes(o.etapa) && diasEntre(o.movimentada_em, d) <= 60);
  const atrasadas = ops.filter((o) => abertas.some((e) => e.id === o.etapa) && o.proxima_data && o.proxima_data < d).length;

  const cartao = (o: Op) => {
    const atraso = o.proxima_data && o.proxima_data < d;
    return (
      <Link key={o.id} href={`/comercial/${o.id}`} className="card pad sec" style={{ padding: 12, gap: 4, textDecoration: 'none', color: 'inherit' }}>
        <b>{o.empresa?.nome_fantasia || o.empresa?.nome}</b>
        <span className="small muted">{o.vidas_estimadas ? `${o.vidas_estimadas} vidas` : 'vidas a confirmar'}{o.parceiro ? ` · indicação de ${o.parceiro.nome}` : ''}</span>
        <span className={`small ${atraso ? 'c-bad' : 'faint'}`}>{o.proxima_acao ?? 'Sem próxima ação'}{o.proxima_data ? ` · ${brCurta(o.proxima_data)}` : ''}</span>
      </Link>
    );
  };

  return (
    <div className="wrap" style={{ maxWidth: 1400 }}>
      <Cabecalho titulo="Funil de vendas" sub={`${ops.filter((o) => abertas.some((e) => e.id === o.etapa)).length} oportunidades abertas${atrasadas ? ` · ${atrasadas} com próxima ação atrasada` : ''}`}
        acao={<div className="actions">
          <Link className="chip" href={meus ? '/comercial' : '/comercial?meus=1'}>{meus ? 'Ver todas' : 'Só as minhas'}</Link>
          {s.ativo.papel === 'isg_admin' || s.ativo.papel === 'isg_comercial' ? <Link className="btn pri" href="/comercial/novo">Novo lead</Link> : null}
        </div>} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', alignItems: 'start' }}>
        {abertas.map((e) => {
          const lista = ops.filter((o) => o.etapa === e.id);
          return (
            <section key={e.id} className="sec" aria-label={e.nome}>
              <p className="group-h"><span className="tag">{e.numero}</span>{e.nome} <span className="faint">{lista.length}</span></p>
              {lista.map(cartao)}
              {!lista.length && <p className="small faint" style={{ padding: '8px 2px' }}>Nada nesta etapa</p>}
            </section>
          );
        })}
      </div>
      <section className="sec">
        <h2>Encerrados nos últimos 60 dias</h2>
        <div className="card rows">
          {encerradas.map((o) => (
            <Link key={o.id} href={`/comercial/${o.id}`} className="row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className="grow">{o.empresa?.nome_fantasia || o.empresa?.nome}</span>
              {o.etapa === 'perdido' && o.motivo_perda && <span className="small muted">{MOTIVOS_PERDA[o.motivo_perda]}</span>}
              <Pill tom={o.etapa === 'ganho' ? 'ok' : o.etapa === 'perdido' ? 'bad' : 'warn'}>{NOME_ETAPA[o.etapa]}</Pill>
            </Link>
          ))}
          {!encerradas.length && <div className="empty">Nenhum ainda</div>}
        </div>
      </section>
    </div>
  );
}
