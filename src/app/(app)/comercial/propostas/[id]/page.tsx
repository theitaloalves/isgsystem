import Link from 'next/link';
import { notFound } from 'next/navigation';
import { COMERCIAL, exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro, hoje, somarDias } from '@/lib/formato';
import { CATEGORIA, QUEM, STATUS_PROPOSTA } from '@/lib/comercial';
import { Aviso, Cabecalho, Pill, Stat } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoDinheiro } from '@/components/Campos';
import { adicionarItem, decidir, definirProposta, enviarProposta, novaVersao, removerItem } from '../../actions';

export const metadata = { title: 'Proposta' };

type Item = { id: string; descricao: string; categoria: string; recorrente: boolean; quantidade: number; preco_unit: number; custo_unit: number; executor: string; emissor_fiscal: string; ordem: number };

export default async function Proposta({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir(...INTERNO);
  const pode = COMERCIAL.includes(s.ativo.papel);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: p } = await supabase.from('propostas').select('*, oportunidade:oportunidades(id, numero, etapa, organizacao_id, empresa:organizacoes!oportunidades_organizacao_id_fkey(nome, nome_fantasia))').eq('id', id).maybeSingle();
  if (!p) notFound();
  const op = p.oportunidade as { id: string; numero: number; etapa: string; organizacao_id: string; empresa: { nome: string; nome_fantasia: string | null } };
  const [{ data: itensRaw }, { data: unis }, { data: catalogo }] = await Promise.all([
    supabase.from('proposta_itens').select('*').eq('proposta_id', id).order('ordem'),
    supabase.from('unidades').select('id, nome, trabalhadores').eq('cliente_id', op.organizacao_id).eq('ativo', true).order('nome'),
    supabase.from('servicos').select('id, nome, categoria, unidade_cobranca, preco').in('categoria', ['avulso', 'adicional']).eq('ativo', true).order('nome')
  ]);
  const itens = (itensRaw ?? []) as Item[];
  const rascunho = p.status === 'rascunho';
  const [rotulo, tom] = STATUS_PROPOSTA[p.status];
  const margemMensal = Number(p.mensalidade) - Number(p.custo_mensal);
  const margemAvulso = Number(p.valor_avulso) - Number(p.custo_avulso);
  const snap = p.tabela_snapshot as { tabela?: { nome: string }; data?: string };
  const cobertas = new Set<string>(p.unidades_cobertas ?? []);

  return (
    <div className="wrap">
      <Cabecalho titulo={`Proposta v${p.versao} · ${op.empresa.nome_fantasia || op.empresa.nome}`}
        sub={`Tabela: ${snap.tabela?.nome ?? '—'}, congelada em ${br(snap.data)} · válida até ${br(p.validade)}`}
        voltar={<Link className="btn sm ghost" href={`/comercial/${op.id}`}>← Oportunidade {op.numero}</Link>}
        acao={<div className="actions"><Pill tom={tom}>{rotulo}</Pill><Link className="btn" href={`/proposta/${id}`} target="_blank">Versão para o cliente</Link></div>} />
      {p.status === 'enviada' && <Aviso>Enviada em {br(p.enviada_em)} para {p.destinatarios}. Ela não muda mais: para negociar, crie uma nova versão.</Aviso>}
      {p.status === 'recusada' && <Aviso tom="bad">Recusada: {p.motivo_recusa}</Aviso>}
      {p.status === 'aceita' && <Aviso tom="ok">Aceita em {br(p.decidida_em)}. Esta versão é a referência do contrato e da operação.</Aviso>}

      <div className="grid g4">
        <Stat rotulo="Mensalidade" valor={dinheiro(p.mensalidade)} />
        <Stat rotulo="Avulsos" valor={dinheiro(p.valor_avulso)} />
        <Stat rotulo="Margem mensal (interna)" valor={dinheiro(margemMensal)} tom={margemMensal > 0 ? 'ok' : 'bad'} />
        <Stat rotulo="Margem dos avulsos (interna)" valor={dinheiro(margemAvulso)} tom={margemAvulso >= 0 ? 'ok' : 'bad'} />
      </div>

      {rascunho && pode && (
        <AcaoForm action={definirProposta} className="card pad sec">
          <input type="hidden" name="proposta" value={id} />
          <p className="eyebrow">Escopo</p>
          <div className="form">
            <label className="field"><span>Nº de vidas</span><input name="vidas" type="number" inputMode="numeric" min={1} required defaultValue={p.vidas || ''} /><small>Define a faixa da mensalidade</small></label>
            <label className="field"><span>Validade</span><input name="validade" type="date" required defaultValue={p.validade ?? somarDias(hoje(), 15)} min={hoje()} /></label>
            <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}><span>Unidades cobertas</span>
              {(unis ?? []).map((u) => (
                <label key={u.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="checkbox" name="unidades" value={u.id} defaultChecked={cobertas.has(u.id)} style={{ width: 18, minHeight: 18 }} />
                  {u.nome}{u.trabalhadores != null ? <span className="faint small">· {u.trabalhadores} trabalhadores</span> : null}
                </label>
              ))}
              {!unis?.length && <small>Cadastre as unidades na ficha da empresa.</small>}
            </fieldset>
            <label className="field full"><span>Premissas</span><textarea name="premissas" defaultValue={p.premissas ?? ''} style={{ fontFamily: 'var(--font)', minHeight: 70 }} /></label>
          </div>
          <div className="actions"><Enviar className="btn">Atualizar e recalcular</Enviar></div>
        </AcaoForm>
      )}

      <section className="sec">
        <h2>Itens</h2>
        <div className="card tbl-wrap"><table>
          <thead><tr><th>Item</th><th>Tipo</th><th>Qtd.</th><th>Preço</th><th>Custo</th><th>Executa · fatura</th><th></th></tr></thead>
          <tbody>
            {itens.map((i) => (
              <tr key={i.id}>
                <td>{i.descricao}</td>
                <td className="small">{CATEGORIA[i.categoria]}{i.recorrente ? ' · mensal' : ''}</td>
                <td className="num">{Number(i.quantidade)}</td>
                <td className="num">{i.categoria === 'incluido' || (i.categoria === 'implantacao' && !Number(i.preco_unit)) ? <span className="small c-ok">Incluso</span> : dinheiro(i.preco_unit)}</td>
                <td className="num faint">{dinheiro(i.custo_unit)}</td>
                <td className="small">{QUEM[i.executor]} · {QUEM[i.emissor_fiscal]}</td>
                <td>{rascunho && pode && ['avulso', 'adicional'].includes(i.categoria) && (
                  <AcaoForm action={removerItem} inline><input type="hidden" name="item" value={i.id} /><input type="hidden" name="proposta" value={id} /><Enviar className="btn sm ghost">Remover</Enviar></AcaoForm>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {rascunho && pode && (
          <AcaoForm action={adicionarItem} className="card pad sec">
            <input type="hidden" name="proposta" value={id} />
            <p className="eyebrow">Adicionar avulso ou adicional</p>
            <div className="form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
              <label className="field"><span>Serviço</span><select name="servico" required>{(catalogo ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome} · {dinheiro(c.preco)}/{c.unidade_cobranca}</option>)}</select></label>
              <label className="field"><span>Quantidade</span><input name="quantidade" inputMode="decimal" defaultValue="1" required /></label>
              <label className="field"><span>Preço negociado</span><CampoDinheiro name="preco" placeholder="Deixe vazio para usar a tabela" /></label>
              <div className="field" style={{ justifyContent: 'flex-end' }}><Enviar className="btn">Adicionar</Enviar></div>
            </div>
          </AcaoForm>
        )}
      </section>

      <div className="card pad sec">
        <p className="eyebrow">Regra de reenquadramento</p><p className="small">{p.regra_reenquadramento}</p>
        {p.premissas && <><p className="eyebrow">Premissas</p><p className="small">{p.premissas}</p></>}
      </div>

      {pode && rascunho && (
        <AcaoForm action={enviarProposta} className="card pad sec">
          <input type="hidden" name="proposta" value={id} />
          <p className="eyebrow">Registrar envio</p>
          <div className="form">
            <label className="field"><span>Enviada para</span><input name="destinatarios" placeholder="Nome e e-mail de quem recebeu" required /></label>
            <label className="field"><span>Válida até</span><input name="validade" type="date" required defaultValue={p.validade ?? somarDias(hoje(), 15)} min={hoje()} /></label>
          </div>
          <p className="small faint">Depois de enviada, a proposta fica travada com a tabela e os valores de hoje.</p>
          <div className="actions"><Enviar>Marcar como enviada</Enviar></div>
        </AcaoForm>
      )}
      {pode && p.status === 'enviada' && (
        <div className="grid g2">
          <AcaoForm action={decidir} className="card pad sec">
            <input type="hidden" name="proposta" value={id} /><input type="hidden" name="decisao" value="aceita" />
            <p className="eyebrow">Cliente aceitou</p><p className="small muted">Marca o negócio como ganho e cria a tarefa de contrato e implantação.</p>
            <Enviar>Registrar aceite</Enviar>
          </AcaoForm>
          <AcaoForm action={decidir} className="card pad sec">
            <input type="hidden" name="proposta" value={id} /><input type="hidden" name="decisao" value="recusada" />
            <p className="eyebrow">Cliente recusou</p>
            <label className="field"><span>Motivo</span><input name="motivo" required /></label>
            <Enviar className="btn danger">Registrar recusa</Enviar>
          </AcaoForm>
        </div>
      )}
      {pode && ['enviada', 'recusada'].includes(p.status) && !['ganho', 'perdido'].includes(op.etapa) && (
        <AcaoForm action={novaVersao} className="actions"><input type="hidden" name="proposta" value={id} /><Enviar className="btn">Criar nova versão para negociar</Enviar></AcaoForm>
      )}
    </div>
  );
}
