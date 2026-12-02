import Link from 'next/link';
import { notFound } from 'next/navigation';
import { COMERCIAL, exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cnpj, dinheiro, hoje } from '@/lib/formato';
import { ETAPAS_FUNIL, MOTIVOS_PERDA, NOME_ETAPA, PAPEIS_CONTATO, ROTEIRO, STATUS_PROPOSTA } from '@/lib/comercial';
import { Aviso, Cabecalho, Passos, Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoData, MostrarSe } from '@/components/Campos';
import { FAIXAS_TRABALHADORES } from '@/lib/mascaras';
import { criarProposta, mover, proximaAcao, registrar, salvarDiagnostico } from '../actions';

export const metadata = { title: 'Oportunidade' };

export default async function Oportunidade({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir(...INTERNO);
  const pode = COMERCIAL.includes(s.ativo.papel);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: o } = await supabase.from('oportunidades')
    .select('*, empresa:organizacoes!oportunidades_organizacao_id_fkey(id, nome, nome_fantasia, cnpj, municipio, uf, status_conta), parceiro:organizacoes!oportunidades_parceiro_id_fkey(nome)')
    .eq('id', id).maybeSingle();
  if (!o) notFound();
  const emp = o.empresa as { id: string; nome: string; nome_fantasia: string | null; cnpj: string | null; municipio: string | null; uf: string | null };
  const [{ data: ativs }, { data: props }, { data: contatos }, { data: unis }] = await Promise.all([
    supabase.from('atividades_comerciais').select('id, tipo, texto, quando').eq('organizacao_id', emp.id).order('quando', { ascending: false }).limit(50),
    supabase.from('propostas').select('id, versao, status, mensalidade, valor_avulso, validade, criado_em').eq('oportunidade_id', id).order('versao', { ascending: false }),
    supabase.from('contato_vinculos').select('papel, contatos(id, nome, cargo, telefone, email)').eq('organizacao_id', emp.id),
    supabase.from('unidades').select('nome, trabalhadores, trabalhadores_confirmado').eq('cliente_id', emp.id).eq('ativo', true)
  ]);
  const etapa = ETAPAS_FUNIL.find((e) => e.id === o.etapa)!;
  const diag = (o.diagnostico ?? {}) as Record<string, string>;
  const encerrada = ['ganho', 'perdido'].includes(o.etapa);
  const porContato = new Map<string, { nome: string; cargo: string | null; telefone: string | null; email: string | null; papeis: string[] }>();
  for (const v of contatos ?? []) {
    const c = v.contatos as unknown as { id: string; nome: string; cargo: string | null; telefone: string | null; email: string | null };
    if (!porContato.has(c.id)) porContato.set(c.id, { ...c, papeis: [] });
    porContato.get(c.id)!.papeis.push(PAPEIS_CONTATO[v.papel]);
  }
  const vidasUnidades = (unis ?? []).reduce((a, u) => a + (u.trabalhadores ?? 0), 0);

  return (
    <div className="wrap">
      <Cabecalho titulo={emp.nome_fantasia || emp.nome} sub={<>{o.titulo} · oportunidade {o.numero}{o.parceiro ? ` · indicação de ${(o.parceiro as { nome: string }).nome}` : ''}</>}
        voltar={<Link className="btn sm ghost" href="/comercial">← Funil</Link>}
        acao={<Pill tom={o.etapa === 'ganho' ? 'ok' : o.etapa === 'perdido' ? 'bad' : o.etapa === 'adiado' ? 'warn' : 'info'}>{etapa.numero}. {NOME_ETAPA[o.etapa]}</Pill>} />
      <Passos passo={Math.min(etapa.numero, 5)} concluido={o.etapa === 'ganho'} />
      {o.etapa === 'perdido' && <Aviso tom="bad">Perdido por {MOTIVOS_PERDA[o.motivo_perda] ?? '—'}{o.motivo_detalhe ? `: ${o.motivo_detalhe}` : ''}{o.concorrente ? ` · concorrente: ${o.concorrente}` : ''}</Aviso>}
      {o.etapa === 'adiado' && <Aviso tom="warn">Adiado. Retomar em {br(o.data_retomada)}.</Aviso>}
      {!encerrada && o.proxima_data && o.proxima_data < hoje() && <Aviso tom="bad">Próxima ação atrasada desde {br(o.proxima_data)}.</Aviso>}

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="sec">
          <div className="card pad sec">
            <p className="eyebrow">Próxima ação</p>
            {pode && !encerrada ? (
              <AcaoForm action={proximaAcao} className="sec">
                <input type="hidden" name="op" value={id} />
                <div className="form" style={{ gridTemplateColumns: '2fr 1fr' }}>
                  <label className="field"><span>O quê</span><input name="texto" defaultValue={o.proxima_acao ?? ''} required /></label>
                  <label className="field"><span>Quando</span><CampoData name="data" defaultValue={o.proxima_data ?? hoje()} required /></label>
                </div>
                <div className="actions"><Enviar className="btn">Salvar</Enviar></div>
              </AcaoForm>
            ) : <p>{o.proxima_acao ?? '—'} · {br(o.proxima_data)}</p>}
          </div>

          {pode && (
            <AcaoForm action={mover} className="card pad sec">
              <input type="hidden" name="op" value={id} />
              <p className="eyebrow">Mover no funil</p>
              <label className="field"><span>Nova etapa</span>
                <select name="etapa" defaultValue="">
                  <option value="" disabled>Escolha</option>
                  {ETAPAS_FUNIL.filter((e) => e.id !== o.etapa).map((e) => <option key={e.id} value={e.id}>{e.numero}. {e.nome}</option>)}
                </select></label>
              <div className="form">
                <MostrarSe campo="etapa" igual={['qualificado', 'diagnostico', 'proposta_enviada', 'negociacao', 'ganho']}>
                  <label className="field"><span>Necessidade</span><input name="necessidade" defaultValue={o.necessidade ?? ''} /></label>
                  <label className="field"><span>Faixa de trabalhadores</span>
                    <select name="faixa_trabalhadores" defaultValue={o.faixa_trabalhadores ?? ''}><option value="">A confirmar</option>{FAIXAS_TRABALHADORES.map((f) => <option key={f}>{f}</option>)}</select></label>
                  <label className="field"><span>Vidas estimadas</span><input name="vidas_estimadas" type="number" min={1} inputMode="numeric" defaultValue={o.vidas_estimadas ?? ''} /></label>
                </MostrarSe>
                <MostrarSe campo="etapa" igual={['perdido']}>
                  <label className="field"><span>Motivo da perda</span><select name="motivo_perda" defaultValue=""><option value="">Escolha…</option>{Object.entries(MOTIVOS_PERDA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="field"><span>Para qual concorrente</span><input name="concorrente" defaultValue={o.concorrente ?? ''} placeholder="Se souber" /></label>
                  <label className="field full"><span>O que aconteceu</span><input name="motivo_detalhe" /></label>
                </MostrarSe>
                <MostrarSe campo="etapa" igual={['adiado']}>
                  <label className="field"><span>Retomar em</span><CampoData name="data_retomada" min={hoje()} /></label>
                  <label className="field"><span>Motivo</span><input name="motivo_detalhe" placeholder="Ex.: contrato atual vence em março" /></label>
                </MostrarSe>
              </div>
              <p className="small faint">Cada etapa exige o mínimo dela: qualificar pede necessidade, faixa, cidade e decisor; perder pede o motivo.</p>
              <div className="actions"><Enviar className="btn">Mover</Enviar></div>
            </AcaoForm>
          )}

          <AcaoForm action={salvarDiagnostico} className="card pad sec">
            <input type="hidden" name="op" value={id} />
            <p className="eyebrow">Roteiro do diagnóstico comercial</p>
            <div className="form">
              {ROTEIRO.map((q) => (
                <label key={q.id} className={`field ${q.tipo === 'numero' || q.tipo === 'opcoes' ? '' : 'full'}`}><span>{q.rotulo}</span>
                  {q.tipo === 'opcoes'
                    ? <select name={q.id} defaultValue={diag[q.id] ?? ''} disabled={!pode}><option value="">—</option>{q.opcoes!.map((x) => <option key={x}>{x}</option>)}</select>
                    : <input name={q.id} type={q.tipo === 'numero' ? 'number' : 'text'} inputMode={q.tipo === 'numero' ? 'numeric' : undefined} defaultValue={diag[q.id] ?? ''} disabled={!pode} />}
                </label>
              ))}
            </div>
            {pode && <div className="actions"><Enviar className="btn">Salvar diagnóstico</Enviar></div>}
          </AcaoForm>
        </div>

        <div className="sec">
          <div className="card pad sec">
            <div className="row"><p className="eyebrow">Empresa</p><Link className="btn sm ghost" href={`/cadastro/empresas/${emp.id}`}>Abrir cadastro</Link></div>
            <dl className="kv">
              <dt>Razão social</dt><dd>{emp.nome}</dd>
              <dt>CNPJ</dt><dd className="mono">{emp.cnpj ? cnpj(emp.cnpj) : 'a informar'}</dd>
              <dt>Cidade</dt><dd>{emp.municipio ? `${emp.municipio}/${emp.uf ?? ''}` : 'a informar'}</dd>
              <dt>Unidades</dt><dd>{(unis ?? []).length ? `${unis!.length} · ${vidasUnidades} trabalhadores` : 'a cadastrar'}</dd>
            </dl>
            <p className="eyebrow" style={{ marginTop: 8 }}>Contatos</p>
            {[...porContato.values()].map((c, i) => <p key={i} className="small"><b>{c.nome}</b>{c.cargo ? ` · ${c.cargo}` : ''} · {c.papeis.join(', ')}<br /><span className="faint">{[c.telefone, c.email].filter(Boolean).join(' · ')}</span></p>)}
            {!porContato.size && <p className="small faint">Nenhum contato. Cadastre o decisor para qualificar.</p>}
          </div>

          <div className="card pad sec">
            <div className="row"><p className="eyebrow">Propostas</p>
              {pode && !encerrada && <AcaoForm action={criarProposta} inline><input type="hidden" name="op" value={id} /><Enviar className="btn sm">Nova proposta</Enviar></AcaoForm>}</div>
            {(props ?? []).map((p) => (
              <Link key={p.id} href={`/comercial/propostas/${p.id}`} className="row" style={{ textDecoration: 'none', color: 'inherit', padding: '6px 0' }}>
                <span><b>v{p.versao}</b> · {dinheiro(p.mensalidade)}/mês{Number(p.valor_avulso) ? ` + ${dinheiro(p.valor_avulso)} avulso` : ''}</span>
                <Pill tom={STATUS_PROPOSTA[p.status][1]}>{STATUS_PROPOSTA[p.status][0]}</Pill>
              </Link>
            ))}
            {!props?.length && <p className="small faint">Nenhuma proposta ainda.</p>}
          </div>

          <div className="card pad sec">
            <p className="eyebrow">Linha do tempo</p>
            {pode && (
              <AcaoForm action={registrar} className="sec">
                <input type="hidden" name="op" value={id} />
                <div className="form" style={{ gridTemplateColumns: '1fr 2fr' }}>
                  <label className="field"><span>Tipo</span><select name="tipo"><option value="nota">Nota</option><option value="ligacao">Ligação</option><option value="reuniao">Reunião</option><option value="whatsapp">WhatsApp</option><option value="email">E-mail</option></select></label>
                  <label className="field"><span>O que aconteceu</span><input name="texto" required /></label>
                </div>
                <div className="actions"><Enviar className="btn sm">Registrar</Enviar></div>
              </AcaoForm>
            )}
            <ul className="timeline">
              {(ativs ?? []).map((a) => <li key={a.id}><span className="num faint">{br(a.quando)}</span><i /><span><span className="tag">{a.tipo}</span> {a.texto}</span></li>)}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
