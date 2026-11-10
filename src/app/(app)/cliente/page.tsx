import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { brCurta, diaSemana, diasEntre, etapa, hoje, hora, situacao, TIPO_PEDIDO } from '@/lib/formato';
import { Cabecalho, Passos, Pill, Stat, Vazio } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { confirmarExame, novoLink } from './actions';

export const metadata = { title: 'Início' };

export default async function InicioCliente() {
  const s = await exigir('cliente_rh', 'cliente_dono');
  const cli = s.ativo.organizacao_id;
  const supabase = await supabaseServidor();
  const [{ data: trabs }, { data: pedidos }, { data: oss }] = await Promise.all([
    supabase.from('vw_trabalhadores').select('*').eq('cliente_id', cli).neq('status', 'desligado'),
    supabase.from('pedidos').select('id, tipo, etapa, trabalhador_id, atualizado_em, trabalhadores(nome)').eq('cliente_id', cli).order('criado_em', { ascending: false }).limit(30),
    supabase.from('ordens_servico').select('id, aso_tipo, agenda_data, agenda_hora, confirmado_rh, trabalhadores(nome)').eq('cliente_id', cli).eq('tipo', 'aso').eq('status', 'agendada')
  ]);
  const sit = (trabs ?? []).map((t) => situacao(t));
  const n = (tom: string) => sit.filter((x) => x.tom === tom).length;
  const ativos = sit.filter((x) => x.nivel > 0);
  const conf = ativos.length ? Math.round((ativos.filter((x) => x.nivel === 1).length / ativos.length) * 100) : 0;
  const d = hoje();
  const confirmar = (oss ?? []).filter((o) => !o.confirmado_rh && o.agenda_data && diasEntre(d, o.agenda_data) <= 7 && diasEntre(d, o.agenda_data) >= 0);
  const semPre = (pedidos ?? []).filter((p) => p.etapa === 'precadastro');
  const inaptos = (pedidos ?? []).filter((p) => p.etapa === 'inapto');
  const abertos = (pedidos ?? []).filter((p) => p.etapa !== 'concluido' || diasEntre(p.atualizado_em, d) <= 7).slice(0, 6);
  const nome = (p: { trabalhadores: unknown }) => (p.trabalhadores as { nome: string } | null)?.nome ?? '';

  return (
    <div className="wrap">
      <Cabecalho titulo={s.ativo.organizacao_nome} sub={`${trabs?.length ?? 0} funcionários`}
        acao={<Pill tom={conf >= 90 ? 'ok' : conf >= 75 ? 'warn' : 'bad'}>{conf}% em conformidade</Pill>} />
      <div className="grid g4">
        <Stat rotulo="Em dia" valor={n('ok')} tom="ok" />
        <Stat rotulo="Vencendo em 30 dias" valor={n('warn')} tom="warn" />
        <Stat rotulo="Vencidos" valor={n('bad')} tom="bad" />
        <Stat rotulo="Pedidos abertos" valor={(pedidos ?? []).filter((p) => p.etapa !== 'concluido').length} />
      </div>

      <section className="sec">
        <h2>Precisa de você</h2>
        <div className="card rows">
          {confirmar.map((o) => (
            <div className="row" key={o.id}>
              <span className="grow">Confirmar exame {o.aso_tipo?.toLowerCase()} de {nome(o)}, {diaSemana(o.agenda_data!)} {brCurta(o.agenda_data)} às {hora(o.agenda_hora)}</span>
              <AcaoForm action={confirmarExame} inline><input type="hidden" name="os" value={o.id} /><Enviar className="btn">Confirmar</Enviar></AcaoForm>
            </div>
          ))}
          {semPre.map((p) => (
            <div className="row" key={p.id}>
              <span className="grow">{nome(p)} ainda não preencheu o pré-cadastro</span>
              <AcaoForm action={novoLink}><input type="hidden" name="trabalhador" value={p.trabalhador_id} /><Enviar className="btn">Gerar novo link</Enviar></AcaoForm>
            </div>
          ))}
          {inaptos.map((p) => (
            <div className="row" key={p.id}><span className="grow">{nome(p)}: a ISG vai entrar em contato sobre o resultado do exame</span><Pill tom="bad">Inapto</Pill></div>
          ))}
          {!confirmar.length && !semPre.length && !inaptos.length && <Vazio>Nada por agora. A ISG cuida do resto.</Vazio>}
        </div>
      </section>

      {s.ativo.papel === 'cliente_rh' && (
        <section className="sec">
          <h2>Novo pedido</h2>
          <div className="opts">
            <Link className="opt" href="/cliente/admitir"><b>Admitir</b><span>Novo funcionário. Ele recebe um link para o pré-cadastro.</span></Link>
          </div>
        </section>
      )}

      <section className="sec">
        <div className="sec-t"><h2>Pedidos em andamento</h2><Link className="btn sm ghost" href="/cliente/pedidos">Ver todos</Link></div>
        <div className="card rows">
          {abertos.map((p) => {
            const e = etapa(p.etapa, p.tipo);
            return (
              <div key={p.id}>
                <div className="row"><span><b>{TIPO_PEDIDO[p.tipo]}</b> · {nome(p)}</span><span className={`small ${p.etapa === 'concluido' ? 'c-ok' : p.etapa === 'inapto' ? 'c-bad' : 'muted'}`}>{e.texto}</span></div>
                <Passos passo={e.passo} concluido={p.etapa === 'concluido'} />
              </div>
            );
          })}
          {!abertos.length && <Vazio>Nenhum pedido aberto</Vazio>}
        </div>
      </section>
    </div>
  );
}
