import Link from 'next/link';
import { notFound } from 'next/navigation';
import { COMERCIAL, exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cnpj } from '@/lib/formato';
import { NOME_ETAPA, PAPEIS_CONTATO, STATUS_CONTA } from '@/lib/comercial';
import { Cabecalho, Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { salvarContato, salvarEmpresa, salvarUnidade } from '../../actions';

export const metadata = { title: 'Empresa' };

type Unidade = { id: string; nome: string; endereco: string | null; cnpj: string | null; municipio: string | null; trabalhadores: number | null;
  trabalhadores_data_ref: string | null; trabalhadores_fonte: string | null; trabalhadores_confirmado: boolean; setores: string | null; turnos: string | null; condicoes_acesso: string | null };

function FormUnidade({ empresa, u, editar }: { empresa: string; u?: Unidade; editar: boolean }) {
  return (
    <AcaoForm action={salvarUnidade} className="sec">
      <input type="hidden" name="empresa" value={empresa} />{u && <input type="hidden" name="id" value={u.id} />}
      <div className="form">
        <label className="field"><span>Nome</span><input name="nome" defaultValue={u?.nome ?? ''} required disabled={!editar} /></label>
        <label className="field"><span>CNPJ vinculado</span><input name="cnpj" defaultValue={u?.cnpj ?? ''} disabled={!editar} /></label>
        <label className="field full"><span>Endereço</span><input name="endereco" defaultValue={u?.endereco ?? ''} disabled={!editar} /></label>
        <label className="field"><span>Nº de trabalhadores</span><input name="trabalhadores" type="number" min={0} defaultValue={u?.trabalhadores ?? ''} disabled={!editar} /></label>
        <label className="field"><span>Data de referência</span><input name="data_ref" type="date" defaultValue={u?.trabalhadores_data_ref ?? ''} disabled={!editar} /></label>
        <label className="field"><span>Fonte do número</span><input name="fonte" defaultValue={u?.trabalhadores_fonte ?? ''} placeholder="Ex.: informado pelo decisor, folha" disabled={!editar} /></label>
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" name="confirmado" defaultChecked={u?.trabalhadores_confirmado} style={{ width: 18, minHeight: 18 }} disabled={!editar} /><span style={{ color: 'var(--fg)' }}>Número confirmado</span></label>
        <label className="field"><span>Setores</span><input name="setores" defaultValue={u?.setores ?? ''} disabled={!editar} /></label>
        <label className="field"><span>Turnos</span><input name="turnos" defaultValue={u?.turnos ?? ''} disabled={!editar} /></label>
        <label className="field full"><span>Condições de acesso</span><input name="acesso" defaultValue={u?.condicoes_acesso ?? ''} placeholder="Ex.: portaria exige agendamento" disabled={!editar} /></label>
      </div>
      {editar && <div className="actions"><Enviar className="btn">{u ? 'Salvar unidade' : 'Cadastrar unidade'}</Enviar></div>}
    </AcaoForm>
  );
}

export default async function Empresa({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir(...INTERNO);
  const editar = COMERCIAL.includes(s.ativo.papel);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: e } = await supabase.from('organizacoes').select('*').eq('id', id).maybeSingle();
  if (!e) notFound();
  const [{ data: unis }, { data: vincs }, { data: grupos }, { data: ops }] = await Promise.all([
    supabase.from('unidades').select('*').eq('cliente_id', id).eq('ativo', true).order('nome'),
    supabase.from('contato_vinculos').select('papel, unidade_id, contatos(id, nome, cargo, email, telefone, canal_preferido, consentimento_lgpd)').eq('organizacao_id', id),
    supabase.from('grupos_economicos').select('id, nome').order('nome'),
    supabase.from('oportunidades').select('id, numero, titulo, etapa, proxima_data').eq('organizacao_id', id).order('criado_em', { ascending: false })
  ]);
  const contatos = new Map<string, { c: { id: string; nome: string; cargo: string | null; email: string | null; telefone: string | null; canal_preferido: string | null; consentimento_lgpd: boolean }; papeis: string[] }>();
  for (const v of vincs ?? []) {
    const c = v.contatos as unknown as { id: string; nome: string; cargo: string | null; email: string | null; telefone: string | null; canal_preferido: string | null; consentimento_lgpd: boolean };
    if (!contatos.has(c.id)) contatos.set(c.id, { c, papeis: [] });
    contatos.get(c.id)!.papeis.push(PAPEIS_CONTATO[v.papel]);
  }
  const total = (unis ?? []).reduce((a, u) => a + (u.trabalhadores ?? 0), 0);

  return (
    <div className="wrap">
      <Cabecalho titulo={e.nome_fantasia || e.nome} sub={`${e.cnpj ? cnpj(e.cnpj) : 'CNPJ a informar'} · ${(unis ?? []).length} unidade(s) · ${total} trabalhadores`}
        voltar={<Link className="btn sm ghost" href="/cadastro/empresas">← Empresas</Link>}
        acao={<Pill tom={e.status_conta === 'cliente' ? 'ok' : 'info'}>{STATUS_CONTA[e.status_conta ?? 'lead']}</Pill>} />

      <AcaoForm action={salvarEmpresa} className="card pad sec">
        <input type="hidden" name="id" value={id} />
        <p className="eyebrow">Empresa</p>
        <div className="form">
          <label className="field"><span>Razão social</span><input name="nome" defaultValue={e.nome} required disabled={!editar} /></label>
          <label className="field"><span>Nome fantasia</span><input name="nome_fantasia" defaultValue={e.nome_fantasia ?? ''} disabled={!editar} /></label>
          <label className="field"><span>CNPJ</span><input name="cnpj" defaultValue={e.cnpj ?? ''} disabled={!editar} /></label>
          <label className="field"><span>Segmento</span><input name="segmento" defaultValue={e.segmento ?? ''} disabled={!editar} /></label>
          <label className="field"><span>Município</span><input name="municipio" defaultValue={e.municipio ?? ''} disabled={!editar} /></label>
          <label className="field"><span>UF</span><input name="uf" maxLength={2} defaultValue={e.uf ?? ''} disabled={!editar} /></label>
          <label className="field"><span>Origem</span><input name="origem" defaultValue={e.origem ?? ''} disabled={!editar} /></label>
          <label className="field"><span>Grupo econômico</span>
            <select name="grupo" defaultValue={e.grupo_id ?? ''} disabled={!editar}><option value="">Nenhum</option>{(grupos ?? []).map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}</select></label>
          {editar && <label className="field"><span>Ou criar grupo</span><input name="novo_grupo" placeholder="Nome da rede" /></label>}
          {editar && <label className="field"><span>Decisão do grupo</span><select name="decisao"><option value="centralizada">Centralizada na matriz</option><option value="por_unidade">Por unidade</option></select></label>}
        </div>
        <p className="eyebrow">Dados que definem a faixa da mensalidade</p>
        <div className="form">
          <label className="field"><span>CNAE principal</span><input name="cnae" defaultValue={e.cnae ?? ''} disabled={!editar} /></label>
          <label className="field"><span>Fonte do CNAE</span><input name="cnae_fonte" defaultValue={e.cnae_fonte ?? ''} placeholder="Ex.: cartão CNPJ" disabled={!editar} /></label>
          <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" name="cnae_confirmado" defaultChecked={e.cnae_confirmado} style={{ width: 18, minHeight: 18 }} disabled={!editar} /><span style={{ color: 'var(--fg)' }}>CNAE confirmado</span></label>
          <span />
          <label className="field"><span>Grau de risco (NR-4)</span><select name="grau_risco" defaultValue={e.grau_risco ?? ''} disabled={!editar}><option value="">A definir</option>{[1, 2, 3, 4].map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
          <label className="field"><span>Fonte do grau</span><input name="grau_fonte" defaultValue={e.grau_fonte ?? ''} placeholder="Ex.: estimado pelo CNAE" disabled={!editar} /></label>
          <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" name="grau_confirmado" defaultChecked={e.grau_confirmado} style={{ width: 18, minHeight: 18 }} disabled={!editar} /><span style={{ color: 'var(--fg)' }}>Grau confirmado</span></label>
        </div>
        {editar && <div className="actions"><Enviar>Salvar cadastro</Enviar></div>}
      </AcaoForm>

      <section className="sec">
        <h2>Unidades</h2>
        {(unis ?? []).map((u) => (
          <details key={u.id} className="card pad">
            <summary style={{ cursor: 'pointer' }}><b>{u.nome}</b> <span className="small muted">· {u.trabalhadores ?? '?'} trabalhadores{u.trabalhadores != null && !u.trabalhadores_confirmado ? ` (estimado${u.trabalhadores_fonte ? `, ${u.trabalhadores_fonte}` : ''}${u.trabalhadores_data_ref ? `, ${br(u.trabalhadores_data_ref)}` : ''})` : ''}</span></summary>
            <div style={{ marginTop: 12 }}><FormUnidade empresa={id} u={u as Unidade} editar={editar} /></div>
          </details>
        ))}
        {editar && <details className="card pad"><summary style={{ cursor: 'pointer' }}><b>Nova unidade</b></summary><div style={{ marginTop: 12 }}><FormUnidade empresa={id} editar /></div></details>}
      </section>

      <section className="sec">
        <h2>Contatos e papéis</h2>
        <div className="card rows">
          {[...contatos.values()].map(({ c, papeis }) => (
            <div key={c.id} className="row"><div className="grow"><p className="t">{c.nome}{c.cargo ? ` · ${c.cargo}` : ''}</p>
              <p className="d">{[c.telefone, c.email].filter(Boolean).join(' · ')}{c.canal_preferido ? ` · prefere ${c.canal_preferido}` : ''}{c.consentimento_lgpd ? ' · consentiu receber comunicações' : ''}</p></div>
              <span className="small">{papeis.join(', ')}</span></div>
          ))}
          {!contatos.size && <div className="empty">Nenhum contato</div>}
        </div>
        {editar && (
          <AcaoForm action={salvarContato} className="card pad sec">
            <input type="hidden" name="empresa" value={id} />
            <p className="eyebrow">Novo contato</p>
            <div className="form">
              <label className="field"><span>Nome</span><input name="nome" required /></label>
              <label className="field"><span>Cargo</span><input name="cargo" /></label>
              <label className="field"><span>Telefone</span><input name="telefone" /></label>
              <label className="field"><span>E-mail</span><input name="email" type="email" /></label>
              <label className="field"><span>Canal preferido</span><select name="canal"><option value="whatsapp">WhatsApp</option><option value="email">E-mail</option><option value="telefone">Telefone</option></select></label>
              <label className="field"><span>Unidade que representa</span><select name="unidade"><option value="">Empresa toda</option>{(unis ?? []).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
              <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}><span>Papéis</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{Object.entries(PAPEIS_CONTATO).map(([k, v]) => <label key={k} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" name="papeis" value={k} style={{ width: 18, minHeight: 18 }} />{v}</label>)}</div></fieldset>
              <label className="field full" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" name="lgpd" style={{ width: 18, minHeight: 18 }} /><span style={{ color: 'var(--fg)' }}>Consentiu receber conteúdos e avisos por e-mail (LGPD)</span></label>
            </div>
            <div className="actions"><Enviar className="btn">Cadastrar contato</Enviar></div>
          </AcaoForm>
        )}
      </section>

      <section className="sec">
        <h2>Oportunidades</h2>
        <div className="card rows">
          {(ops ?? []).map((o) => <Link key={o.id} href={`/comercial/${o.id}`} className="row" style={{ textDecoration: 'none', color: 'inherit' }}><span>{o.titulo}</span><span className="small muted">{NOME_ETAPA[o.etapa]}</span></Link>)}
          {!ops?.length && <div className="empty">Nenhuma</div>}
        </div>
      </section>
    </div>
  );
}
