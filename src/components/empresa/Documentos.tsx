import { supabaseServidor } from '@/lib/supabase/server';
import { br } from '@/lib/formato';
import { situacaoDoc } from '@/lib/documentos';
import { Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CamposDocumento } from '@/components/CamposDocumento';
import { salvarDocumento } from '@/app/(app)/operacao-acoes';

/** Documentos de UMA empresa, com o cadastro de novos já ligado a ela. */
export async function DocumentosEmpresa({ cliente, nome, editar }: { cliente: string; nome: string; editar: boolean }) {
  const supabase = await supabaseServidor();
  const { data: docs } = await supabase.from('documentos').select('id, tipo, titulo, emissao, validade, responsavel, arquivo_path, substituido, unidade:unidades(nome)')
    .eq('cliente_id', cliente).order('substituido').order('validade', { nullsFirst: false });
  const vigentes = (docs ?? []).filter((d) => !d.substituido);
  const antigos = (docs ?? []).filter((d) => d.substituido);
  const linha = (d: NonNullable<typeof docs>[number]) => {
    const [tom, rot] = situacaoDoc(d.validade);
    return (
      <tr key={d.id}>
        <td><span className="tag">{d.tipo}</span> <b>{d.titulo}</b>{(d.unidade as unknown as { nome: string } | null)?.nome && <><br /><span className="small faint">{(d.unidade as unknown as { nome: string }).nome}</span></>}</td>
        <td className="small">{br(d.emissao)}</td>
        <td className="small">{br(d.validade)} {!d.substituido && <Pill tom={tom}>{rot}</Pill>}</td>
        <td className="small">{d.responsavel ?? '—'}</td>
        <td>{d.arquivo_path ? <a className="btn sm" href={`/arquivo/documento/${d.id}`} target="_blank" rel="noreferrer">Abrir PDF</a> : <span className="faint small">Sem arquivo</span>}</td>
      </tr>
    );
  };
  return (
    <div className="sec">
      <section className="card"><div className="tbl-wrap"><table>
        <thead><tr><th>Documento</th><th>Emissão</th><th>Validade</th><th>Responsável</th><th></th></tr></thead>
        <tbody>
          {vigentes.map(linha)}
          {!vigentes.length && <tr><td colSpan={5} className="empty">Nenhum documento vigente. Comece pelo PGR e pelo PCMSO.</td></tr>}
        </tbody>
      </table></div></section>
      {!!antigos.length && (
        <details className="card pad"><summary style={{ cursor: 'pointer' }}><b>Versões anteriores</b> <span className="small muted">({antigos.length})</span></summary>
          <div className="tbl-wrap"><table><tbody>{antigos.map(linha)}</tbody></table></div></details>
      )}
      {editar && (
        <AcaoForm action={salvarDocumento} className="card pad sec">
          <h2>Registrar documento</h2>
          <div className="form">
            <CamposDocumento cliente={cliente} clientes={[{ valor: cliente, rotulo: nome }]} />
            <label className="field"><span>Responsável técnico</span><input name="responsavel" placeholder="Nome e registro" list="responsaveis" />
              <datalist id="responsaveis">{[...new Set((docs ?? []).map((d) => d.responsavel).filter(Boolean))].map((r) => <option key={r!} value={r!} />)}</datalist></label>
            <label className="field"><span>PDF</span><input type="file" name="arquivo" accept="application/pdf" /></label>
            {!!vigentes.length && (
              <label className="field full"><span>Substitui um documento anterior?</span><select name="substitui" defaultValue="">
                <option value="">Não</option>{vigentes.map((d) => <option key={d.id} value={d.id}>{d.tipo} · {d.titulo}</option>)}</select>
                <small>O anterior sai da lista de vigentes, mas continua guardado.</small></label>
            )}
          </div>
          <div className="actions"><Enviar>Registrar</Enviar></div>
        </AcaoForm>
      )}
    </div>
  );
}
