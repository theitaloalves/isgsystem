import Link from 'next/link';
import { br, brCurta, diasEntre, hora } from '@/lib/formato';
import { Aviso, Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { Icone } from '@/components/Icone';
import { fecharTarefa } from './actions';

export type Lembrete = { titulo: string; detalhe: string; href: string; botao: string; icone: string; tom: string };
export type Filtro = 'todas' | 'urgente' | 'conferir' | 'atribuir' | 'terceiros';
export type Tarefa = { id: string; grupo: string; titulo: string; detalhe: string | null; acao: string; ref_id: string; criado_em: string; cliente_id?: string | null };
export type OS = {
  id: string; numero: number; tipo: string; aso_tipo: string | null; titulo: string | null; prazo: string; status: string; cliente_id?: string;
  agenda_data: string | null; agenda_hora: string | null; canal_registro: string | null;
  cliente: { nome: string } | null; fornecedor: { nome: string } | null; trabalhador: { nome: string } | null;
};

const OK: Record<string, string> = {
  os: 'Ordem de serviço enviada à clínica.', devolvido: 'ASO devolvido à clínica com o motivo.',
  agendado: 'Agendamento registrado. O funcionário já vê a data no link dele.', aso: 'ASO lançado. Ele entrou em "Conferir ASO".'
};
const ROTULO: Record<string, string> = { urgente: 'Urgente', conferir: 'Conferir ASO', atribuir: 'Encaminhar', terceiros: 'Com as clínicas' };
const ORDEM_COR = ['t-red', 't-orange', 't-amber', 't-purple', 't-blue', 't-green'];
const COR: Record<string, string> = { urgente: 't-red', conferir: 't-orange', atribuir: 't-amber' };
const PILULA: Record<string, string> = { gerar_os: 'Gerar OS', implantar: 'Contrato', implantacao: 'Implantação', lead: 'Comercial', conferir_aso: 'Conferir ASO', transmitir: 'eSocial' };
const ICONE: Record<string, [string, string]> = {
  gerar_os: ['file', 'warn'], implantacao: ['bld', 'warn'], conferir_aso: ['check', ''], transmitir: ['link', ''], lead: ['users2', ''], implantar: ['file', ''], contato_inapto: ['alert', 'bad']
};

function acao(t: Tarefa) {
  if (t.acao === 'gerar_os') return <Link className="btn pri" href={`/isg/pedidos/${t.ref_id}/gerar-os`}>Gerar OS</Link>;
  if (t.acao === 'conferir_aso') return <Link className="btn pri" href={`/isg/os/${t.ref_id}/conferir`}>Conferir</Link>;
  if (t.acao === 'transmitir') return <Link className="btn pri" href="/isg/esocial">Transmitir</Link>;
  if (t.acao === 'lead') return <Link className="btn" href={`/comercial/${t.ref_id}`}>Abrir lead</Link>;
  if (t.acao === 'implantar') return <Link className="btn pri" href={`/implantacao/novo?proposta=${t.ref_id}`}>Criar contrato</Link>;
  if (t.acao === 'implantacao') return <Link className="btn pri" href={`/implantacao/${t.ref_id}`}>Continuar implantação</Link>;
  return (
    <AcaoForm action={fecharTarefa} inline>
      <input type="hidden" name="tarefa" value={t.id} /><Enviar className="btn">Registrar contato</Enviar>
    </AcaoForm>
  );
}

function situacao(o: OS, d: string) {
  if (o.status === 'devolvida') return <Pill tom="bad">Devolvido para correção</Pill>;
  if (o.status === 'agendada') return <Pill tom="info">Agendado {brCurta(o.agenda_data)}{o.agenda_hora ? ` · ${hora(o.agenda_hora)}` : ''}</Pill>;
  return <Pill tom={o.prazo < d ? 'bad' : 'warn'}>Sem data marcada</Pill>;
}

export function FilaVisao({ filtro, ok, d, lista, abertas, semClientes, temClinicas, lembretes = [] }: {
  filtro: Filtro; ok?: string; d: string; lista: Tarefa[]; abertas: OS[]; semClientes: boolean; temClinicas: boolean; lembretes?: Lembrete[];
}) {
  const atrasadas = abertas.filter((o) => o.prazo < d);
  const por = (x: string) => lista.filter((t) => t.grupo === x);
  const n = { urgente: por('urgente').length, conferir: por('conferir').length, atribuir: por('atribuir').length, terceiros: abertas.length };
  const total = lista.length + atrasadas.length;

  const tarefasVisiveis = filtro === 'todas' ? lista : filtro === 'terceiros' ? [] : por(filtro);
  // na visão "Todas", só as OS atrasadas entram na fila; em "Com as clínicas", aparecem todas as abertas
  const osVisiveis = filtro === 'terceiros' ? abertas : filtro === 'todas' ? atrasadas : [];
  const ordem = (t: Tarefa) => ['urgente', 'conferir', 'atribuir'].indexOf(t.grupo);
  tarefasVisiveis.sort((a, b) => ordem(a) - ordem(b) || a.criado_em.localeCompare(b.criado_em));

  const kpi = (chave: Filtro, rotulo: string, valor: number, sub: string, icone: string, tom: string) => (
    <Link className={`kpi ${valor ? tom : 'zero'} ${filtro === chave ? 'on' : ''}`} href={filtro === chave ? '/isg' : `/isg?g=${chave}`} aria-current={filtro === chave ? 'page' : undefined}>
      <span className="l">{rotulo}</span><span className={`k ${valor ? tom : ''}`}><Icone nome={icone} pequeno /></span>
      <span className="v">{valor}</span><span className="s">{sub}</span>
    </Link>
  );

  return (
    <div className="wrap">
      <div className="head">
        <div>
          <p className="eb">Operação</p>
          <h1>{filtro === 'todas' ? 'Fila de ações' : ROTULO[filtro]}</h1>
          <p>{filtro === 'terceiros'
            ? 'Ordens de serviço que estão com as clínicas. Quando a clínica avisar por WhatsApp, e-mail ou telefone, registre aqui.'
            : total ? `${total} ${total > 1 ? 'itens esperam' : 'item espera'} uma decisão da ISG. Comece pelos urgentes.` : 'Nada esperando a ISG agora.'}</p>
        </div>
        <div className="actions">{filtro !== 'todas' && <Link className="btn" href="/isg">Ver todas</Link>}<Link className="btn pri" href="/isg/admitir">Lançar admissão</Link></div>
      </div>

      {ok && OK[ok] && <Aviso tom="ok">{OK[ok]}</Aviso>}

      <div className="kpis">
        {kpi('urgente', 'Urgente', n.urgente, 'Resolver hoje', 'alert', 't-red')}
        {kpi('conferir', 'Conferir ASO', n.conferir, 'Antes de ir ao eSocial', 'check', 't-orange')}
        {kpi('atribuir', 'Encaminhar', n.atribuir, 'OS, contratos e implantações', 'file', 't-amber')}
        {kpi('terceiros', 'Com as clínicas', n.terceiros, atrasadas.length ? `${atrasadas.length} com prazo vencido` : 'Nenhuma atrasada', 'truck', atrasadas.length ? 't-red' : 't-blue')}
      </div>

      <div className="legenda" aria-label="Legenda de cores">
        <span className="t-red"><i />Urgente ou atrasado</span><span className="t-orange"><i />Conferir</span><span className="t-amber"><i />Encaminhar ou renovar</span>
        <span className="t-blue"><i />Com a clínica, no prazo</span><span className="t-green"><i />Agendado</span>
      </div>

      {semClientes && (
        <section className="card">
          <div className="card-h"><div><h2>Primeiros passos</h2><p>A plataforma ainda não tem clientes. Siga nesta ordem e a fila começa a se encher sozinha.</p></div></div>
          <div className="passos">
            <Link href="/cadastro/fornecedores" className={temClinicas ? 'feito' : ''}><div><b>Cadastre as clínicas parceiras</b><span>Quem faz os exames e as visitas. A clínica não precisa usar o sistema: a ISG pode registrar por ela.</span></div></Link>
            <Link href="/config/catalogo"><div><b>Confira o catálogo e os preços</b><span>A tabela usada nas propostas.</span></div></Link>
            <Link href="/comercial/novo"><div><b>Registre o primeiro lead</b><span>Indicações dos contadores entram aqui e seguem pelo funil até a proposta aceita.</span></div></Link>
            <Link href="/comercial"><div><b>Envie a proposta e registre o aceite</b><span>Quando o cliente aceita, a empresa vira cliente e a implantação entra nesta fila.</span></div></Link>
          </div>
        </section>
      )}

      {!(semClientes && !tarefasVisiveis.length && !osVisiveis.length && !lembretes.length) && <section className="card">
        <div className="fila">
          {[
            ...tarefasVisiveis.map((t) => {
              const [ic] = t.grupo === 'urgente' ? ['alert'] : ICONE[t.acao] ?? ['inbox'];
              const cor = COR[t.grupo] ?? 't-blue';
              return { cor, el: (
                <div className={`item ${cor}`} key={t.id}>
                  <span className="ico"><Icone nome={ic} /></span>
                  <div className="txt"><p className="t">{t.titulo}</p><p className="d">{t.detalhe}{t.detalhe ? ' · ' : ''}desde {br(t.criado_em)}{t.cliente_id ? <> · <Link href={`/empresas/${t.cliente_id}`}>ver empresa</Link></> : null}</p></div>
                  <div className="acts">{filtro === 'todas' && <span className="tag-t">{t.grupo === 'urgente' ? 'Urgente' : PILULA[t.acao] ?? ROTULO[t.grupo]}</span>}{acao(t)}</div>
                </div>) };
            }),
            ...osVisiveis.map((o) => {
              const atraso = o.prazo < d ? diasEntre(o.prazo, d) : 0;
              const nome = o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase() ?? ''}`;
              const cor = atraso || o.status === 'devolvida' ? 't-red' : o.status === 'agendada' ? 't-green' : 't-blue';
              return { cor, el: (
                <div className={`item ${cor}`} key={o.id}>
                  <span className="ico"><Icone nome="truck" /></span>
                  <div className="txt">
                    <p className="t"><Link href={`/isg/os/${o.id}`}>OS {o.numero}</Link> · {nome}{o.trabalhador ? ` · ${o.trabalhador.nome}` : ''}</p>
                    <p className="d">{o.cliente_id ? <Link href={`/empresas/${o.cliente_id}`}>{o.cliente?.nome}</Link> : o.cliente?.nome} · {o.fornecedor?.nome} · {atraso ? <span className="c-bad">prazo era {br(o.prazo)}, {atraso} dia(s) de atraso</span> : `prazo ${br(o.prazo)}`}
                      {o.canal_registro ? ` · registrado pela ISG (${o.canal_registro})` : ''}</p>
                  </div>
                  <div className="acts">{situacao(o, d)}<Link className="btn soft" href={`/isg/os/${o.id}/registrar`}>Registrar pela clínica</Link></div>
                </div>) };
            }),
            ...(filtro === 'todas' ? lembretes : []).map((l) => {
              const cor = l.tom === 'bad' ? 't-red' : l.tom === 'warn' ? 't-amber' : 't-purple';
              return { cor, el: (
                <div className={`item ${cor}`} key={l.href + l.titulo}>
                  <span className="ico"><Icone nome={l.icone} /></span>
                  <div className="txt"><p className="t">{l.titulo}</p><p className="d">{l.detalhe}</p></div>
                  <div className="acts"><span className="tag-t">Lembrete</span><Link className="btn" href={l.href}>{l.botao}</Link></div>
                </div>) };
            })
          ].map((x, i) => ({ ...x, i })).sort((a, b) => ORDEM_COR.indexOf(a.cor) - ORDEM_COR.indexOf(b.cor) || a.i - b.i).map((x) => x.el)}
          {!tarefasVisiveis.length && !osVisiveis.length && !(filtro === 'todas' && lembretes.length) && (
            <div className="empty">{filtro === 'todas' ? 'Fila vazia. A operação está em dia.' : 'Nada aqui agora.'}</div>
          )}
        </div>
      </section>}
      {filtro === 'todas' && abertas.length > atrasadas.length && (
        <p className="small muted">Mais {abertas.length - atrasadas.length} ordem(ns) de serviço dentro do prazo com as clínicas. <Link href="/isg?g=terceiros">Ver todas</Link></p>
      )}
    </div>
  );
}
