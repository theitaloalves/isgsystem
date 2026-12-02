import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, hoje, somarDias } from '@/lib/formato';
import { situacaoDoc, TIPOS_DOC } from '@/lib/documentos';
import { Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { salvarDocumento } from '../operacao-acoes';

export const metadata = { title: 'Documentos e laudos' };

export default async function Documentos({ searchParams }: { searchParams: Promise<{ cliente?: string; v?: string }> }) {
  await exigir(...OPERACAO);
  const { cliente, v } = await searchParams;
  const supabase = await supabaseServidor();
  const { data: clientes } = await supabase.from('organizacoes').select('id, nome, nome_fantasia').eq('tipo', 'cliente').eq('status_conta', 'cliente').order('nome');
  let q = supabase.from('documentos').select('id, cliente_id, tipo, titulo, emissao, validade, responsavel, arquivo_path, unidade:unidades(nome)').eq('substituido', false).order('validade', { nullsFirst: false });
  if (cliente) q = q.eq('cliente_id', cliente);
  if (v === 'vencendo') q = q.lte('validade', somarDias(hoje(), 60));
  const { data: docs } = await q;
  const nomeCli = new Map((clientes ?? []).map((c) => [c.id, c.nome_fantasia || c.nome]));
  // clientes sem PGR ou PCMSO válidos
  const { data: todos } = await supabase.from('documentos').select('cliente_id, tipo, validade').eq('substituido', false).in('tipo', ['PGR', 'PCMSO']);
  const faltando = (clientes ?? []).flatMap((c) => ['PGR', 'PCMSO'].filter((t) => !(todos ?? []).some((d) => d.cliente_id === c.id && d.tipo === t && (!d.validade || d.validade >= hoje()))).map((t) => `${c.nome_fantasia || c.nome}: ${t}`));

  return (
    <div className="wrap">
      <div className="head"><div><p className="eb">Operação</p><h1>Documentos e laudos</h1>
        <p>PGR, PCMSO e laudos de cada cliente, com a validade. O que vence em até 60 dias aparece na fila de ações.</p></div></div>
      {!!faltando.length && <p className="note warn"><span><b>Sem documento válido:</b> {faltando.slice(0, 12).join(' · ')}{faltando.length > 12 ? '…' : ''}</span></p>}

      <form className="filtros" method="get">
        <select name="cliente" defaultValue={cliente ?? ''} aria-label="Cliente"><option value="">Todos os clientes</option>
          {(clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome_fantasia || c.nome}</option>)}</select>
        <select name="v" defaultValue={v ?? ''} aria-label="Validade"><option value="">Todas as validades</option><option value="vencendo">Vencidos ou vencendo em 60 dias</option></select>
        <button className="btn" type="submit">Filtrar</button>
      </form>

      <section className="card"><div className="tbl-wrap"><table>
        <thead><tr><th>Documento</th><th>Cliente</th><th>Emissão</th><th>Validade</th><th>Responsável</th><th></th></tr></thead>
        <tbody>
          {(docs ?? []).map((d) => {
            const [tom, rot] = situacaoDoc(d.validade);
            return (
              <tr key={d.id}>
                <td><span className="tag">{d.tipo}</span> <b>{d.titulo}</b>{(d.unidade as unknown as { nome: string } | null)?.nome && <><br /><span className="small faint">{(d.unidade as unknown as { nome: string }).nome}</span></>}</td>
                <td className="small">{nomeCli.get(d.cliente_id)}</td><td className="small">{br(d.emissao)}</td>
                <td className="small">{br(d.validade)} <Pill tom={tom}>{rot}</Pill></td><td className="small">{d.responsavel ?? '—'}</td>
                <td>{d.arquivo_path ? <a className="btn sm" href={`/arquivo/documento/${d.id}`} target="_blank" rel="noreferrer">Abrir PDF</a> : <span className="faint small">Sem arquivo</span>}</td>
              </tr>
            );
          })}
          {!docs?.length && <tr><td colSpan={6} className="empty">Nenhum documento com esses filtros.</td></tr>}
        </tbody>
      </table></div></section>

      <AcaoForm action={salvarDocumento} className="card pad sec">
        <h2>Registrar documento</h2>
        <div className="form">
          <label className="field"><span>Cliente</span><select name="cliente" required defaultValue={cliente ?? ''}>
            <option value="" disabled>Escolha…</option>{(clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome_fantasia || c.nome}</option>)}</select></label>
          <label className="field"><span>Tipo</span><select name="tipo" required>{TIPOS_DOC.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="field full"><span>Título</span><input name="titulo" required placeholder="PGR 2026 · Loja Centro" /></label>
          <label className="field"><span>Emissão</span><input type="date" name="emissao" max={hoje()} /></label>
          <label className="field"><span>Validade</span><input type="date" name="validade" /><small>PGR: revisão a cada 2 anos. PCMSO: anual, com o relatório.</small></label>
          <label className="field"><span>Responsável técnico</span><input name="responsavel" placeholder="Nome e registro" /></label>
          <label className="field"><span>PDF</span><input type="file" name="arquivo" accept="application/pdf" /></label>
          {cliente && !!docs?.length && (
            <label className="field full"><span>Substitui um documento anterior?</span><select name="substitui" defaultValue="">
              <option value="">Não</option>{(docs ?? []).map((d) => <option key={d.id} value={d.id}>{d.tipo} · {d.titulo}</option>)}</select>
              <small>O anterior sai da lista de vigentes, mas continua guardado.</small></label>
          )}
        </div>
        <div className="actions"><Enviar>Registrar</Enviar></div>
      </AcaoForm>
    </div>
  );
}
