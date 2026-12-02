import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigir, INTERNO, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { br, cnpj, cpf, hoje, hora } from '@/lib/formato';
import { BotaoImprimir } from '@/components/BotaoImprimir';
import { Icone } from '@/components/Icone';

export const metadata = { title: 'Ordem de serviço' };

const SITUACAO: Record<string, [string, string]> = {
  nova: ['Com a clínica, sem data', 't-blue'], agendada: ['Agendada', 't-green'], entregue: ['ASO recebido, falta conferir', 't-orange'],
  conferida: ['Concluída', 't-green'], devolvida: ['Devolvida para correção', 't-red']
};

export default async function OrdemServico({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir(...INTERNO);
  const opera = OPERACAO.includes(s.ativo.papel);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: o } = await supabase.from('ordens_servico')
    .select('id, numero, tipo, aso_tipo, titulo, prazo, status, agenda_data, agenda_hora, motivo_devolucao, canal_registro, criado_em, cliente_id, trabalhador_id, pedido_id, profissional_id, cliente:organizacoes!ordens_servico_cliente_id_fkey(nome, nome_fantasia, cnpj, municipio, uf), fornecedor:organizacoes!ordens_servico_fornecedor_id_fkey(nome, cnpj, municipio, uf), trabalhador:trabalhadores(nome, cpf, nascimento, celular), os_exames(exame), pedido:pedidos(numero, tipo, dados)')
    .eq('id', id).maybeSingle();
  if (!o) notFound();
  type Org = { nome: string; nome_fantasia?: string | null; cnpj: string | null; municipio: string | null; uf: string | null };
  const cli = o.cliente as unknown as Org; const forn = o.fornecedor as unknown as Org;
  const trab = o.trabalhador as unknown as { nome: string; cpf: string; nascimento: string | null; celular: string | null } | null;
  const pedido = o.pedido as unknown as { numero: number; tipo: string; dados: Record<string, string> } | null;
  const exames = ((o.os_exames ?? []) as { exame: string }[]).map((e) => e.exame);

  const [{ data: hf }, { data: aso }, { data: log }] = await Promise.all([
    o.trabalhador_id ? supabase.from('historico_funcao').select('inicio, funcao:funcoes(nome, setor, funcao_riscos(tipo, descricao, vigencia_fim)), unidade:unidades(nome, endereco)')
      .eq('trabalhador_id', o.trabalhador_id).order('inicio', { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('asos').select('id, data_exame, medico_nome, crm, conclusao, conferido, arquivo_path, canal_registro').eq('os_id', id).maybeSingle(),
    o.pedido_id ? supabase.from('pedido_log').select('id, quando, texto').eq('pedido_id', o.pedido_id).order('quando') : Promise.resolve({ data: [] })
  ]);
  const funcao = (hf?.funcao as unknown as { nome: string; setor: string; funcao_riscos: { tipo: string; descricao: string; vigencia_fim: string | null }[] } | null);
  const unidade = hf?.unidade as unknown as { nome: string; endereco: string | null } | null;
  const riscos = (funcao?.funcao_riscos ?? []).filter((r) => !r.vigencia_fim || r.vigencia_fim >= hoje());

  let pdf: string | null = null;
  if (opera && aso?.arquivo_path) {
    const { data } = await supabaseAdmin().storage.from('asos').createSignedUrl(aso.arquivo_path, 300);
    pdf = data?.signedUrl ?? null;
    await supabase.rpc('registrar_acesso', { p_tabela: 'asos', p_id: aso.id, p_detalhe: { os: id, tela: 'os' } });
  }
  const [rot, cor] = SITUACAO[o.status] ?? [o.status, 't-blue'];
  const atrasada = ['nova', 'agendada', 'devolvida'].includes(o.status) && o.prazo < hoje();
  const nomeOS = o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase() ?? ''}`;

  return (
    <div className="wrap">
      <div className="head no-print">
        <div>
          <Link className="btn sm ghost" href={`/empresas/${o.cliente_id}?aba=exames`}>← {cli.nome_fantasia || cli.nome}</Link>
          <p className="eb" style={{ marginTop: 10 }}>Ordem de serviço {o.numero}{pedido ? ` · pedido ${pedido.numero}` : ''}</p>
          <h1>{nomeOS}{trab ? ` · ${trab.nome}` : ''}</h1>
          <p><span className={`tag-t ${atrasada ? 't-red' : cor}`}>{atrasada ? `Atrasada · ${rot.toLowerCase()}` : rot}</span>{' '}
            <span className="small muted">criada em {br(o.criado_em)} · prazo {br(o.prazo)}</span></p>
        </div>
        <div className="acoes-rapidas">
          {opera && ['nova', 'agendada', 'devolvida'].includes(o.status) && <Link className="btn pri" href={`/isg/os/${id}/registrar`}>Registrar pela clínica</Link>}
          {opera && o.status === 'entregue' && <Link className="btn pri" href={`/isg/os/${id}/conferir`}>Conferir ASO</Link>}
          <BotaoImprimir />
        </div>
      </div>
      {o.status === 'devolvida' && o.motivo_devolucao && <p className="note bad no-print"><span><b>Motivo da devolução:</b> {o.motivo_devolucao}</span></p>}

      <div className="painel no-print">
        <section className="card c6 pad sec">
          <h2>Funcionário</h2>
          <dl className="kv">
            <dt>Nome</dt><dd><b>{trab?.nome ?? '—'}</b></dd>
            <dt>CPF</dt><dd className="mono">{trab ? cpf(trab.cpf) : '—'}</dd>
            <dt>Nascimento</dt><dd>{br(trab?.nascimento)}</dd>
            <dt>Função</dt><dd>{funcao ? `${funcao.nome} · ${funcao.setor}` : '—'}</dd>
            <dt>Unidade</dt><dd>{unidade?.nome ?? '—'}</dd>
            <dt>Empresa</dt><dd><Link href={`/empresas/${o.cliente_id}`}>{cli.nome_fantasia || cli.nome}</Link></dd>
          </dl>
        </section>
        <section className="card c6 pad sec">
          <h2>Clínica e agenda</h2>
          <dl className="kv">
            <dt>Clínica</dt><dd><b>{forn.nome}</b>{forn.municipio ? ` · ${forn.municipio}` : ''}</dd>
            <dt>Prazo</dt><dd className={atrasada ? 'c-bad' : undefined}>{br(o.prazo)}</dd>
            <dt>Agendado</dt><dd>{o.agenda_data ? `${br(o.agenda_data)}${o.agenda_hora ? ` às ${hora(o.agenda_hora)}` : ''}` : <span className="faint">Sem data</span>}{o.canal_registro ? <span className="small faint"> · informado por {o.canal_registro}</span> : null}</dd>
            <dt>Exames</dt><dd>{exames.length ? exames.join(', ') : '—'}</dd>
            {pedido?.dados?.data && <><dt>Último dia</dt><dd>{br(pedido.dados.data)}{pedido.dados.motivo ? ` · ${pedido.dados.motivo}` : ''}</dd></>}
          </dl>
        </section>

        <section className={`card c6 pad sec ${aso ? (aso.conclusao === 'inapto' ? 't-red' : aso.conferido ? 't-green' : 't-orange') : ''}`} style={aso ? { borderLeft: '4px solid var(--t)' } : undefined}>
          <h2>Resultado (ASO)</h2>
          {aso ? (
            <dl className="kv">
              <dt>Data do exame</dt><dd>{br(aso.data_exame)}</dd>
              <dt>Médico</dt><dd>{aso.medico_nome} · {aso.crm}</dd>
              <dt>Conclusão</dt><dd>{aso.conclusao === 'apto' ? <span className="tag-t t-green">Apto</span> : <span className="tag-t t-red">Inapto</span>}</dd>
              <dt>Conferido</dt><dd>{aso.conferido ? 'Sim, pela ISG' : <span className="c-warn">Ainda não</span>}{aso.canal_registro ? <span className="small faint"> · lançado pela ISG ({aso.canal_registro})</span> : null}</dd>
              {pdf && <><dt>Arquivo</dt><dd><a className="btn sm" href={pdf} target="_blank" rel="noreferrer">Abrir PDF do ASO</a></dd></>}
            </dl>
          ) : <p className="small muted">A clínica ainda não enviou o resultado.</p>}
        </section>

        <section className="card c6">
          <div className="card-h"><div><h2>Histórico</h2><p>Tudo o que aconteceu com este pedido</p></div></div>
          <ul className="hist">
            <li><time>{br(o.criado_em)}</time><span>OS {o.numero} enviada para {forn.nome}</span></li>
            {((log ?? []) as { id: number; quando: string; texto: string }[]).map((h) => <li key={h.id}><time>{br(h.quando)}</time><span>{h.texto}</span></li>)}
          </ul>
        </section>
      </div>

      {/* Guia que vai para a clínica (e é o que sai na impressão) */}
      <section className="card pad sec guia">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="brand"><img src="/logo-isg.svg" alt="ISG" width={56} height={43} /><span>Gestão de SST</span></div>
          <div style={{ textAlign: 'right' }}><p className="eb">Guia de encaminhamento</p><h2>Ordem de serviço nº {o.numero}</h2><p className="small muted">Emitida em {br(o.criado_em)} · realizar até {br(o.prazo)}</p></div>
        </div>
        <div className="form">
          <div><p className="eyebrow">Empresa</p><p><b>{cli.nome}</b>{cli.cnpj ? <><br />CNPJ {cnpj(cli.cnpj)}</> : null}{unidade ? <><br />Unidade: {unidade.nome}</> : null}</p></div>
          <div><p className="eyebrow">Clínica</p><p><b>{forn.nome}</b>{forn.cnpj ? <><br />CNPJ {cnpj(forn.cnpj)}</> : null}{o.agenda_data ? <><br />Agendado: {br(o.agenda_data)}{o.agenda_hora ? ` às ${hora(o.agenda_hora)}` : ''}</> : null}</p></div>
          <div><p className="eyebrow">Funcionário</p><p><b>{trab?.nome}</b>{trab ? <><br />CPF {cpf(trab.cpf)}</> : null}{trab?.nascimento ? <><br />Nascimento {br(trab.nascimento)}</> : null}</p></div>
          <div><p className="eyebrow">Exame</p><p><b>{o.aso_tipo ? `ASO ${o.aso_tipo.toLowerCase()}` : nomeOS}</b>{funcao ? <><br />Função: {funcao.nome} ({funcao.setor})</> : null}</p></div>
        </div>
        <div><p className="eyebrow">Exames a realizar</p><ul style={{ margin: '4px 0 0 18px' }}>{exames.map((e) => <li key={e}>{e}</li>)}</ul></div>
        {!!riscos.length && <div><p className="eyebrow">Riscos ocupacionais da função (PGR)</p><p className="small">{riscos.map((r) => `${r.tipo}: ${r.descricao}`).join(' · ')}</p></div>}
        <p className="small faint">Envie o ASO assinado à ISG Gestão de SST com o número desta OS. Dúvidas: fale com a ISG pelo WhatsApp.</p>
      </section>
      <p className="small muted no-print"><Icone nome="file" pequeno /> &quot;Imprimir ou salvar PDF&quot; gera só a guia acima, para mandar à clínica ou ao funcionário.</p>
    </div>
  );
}
