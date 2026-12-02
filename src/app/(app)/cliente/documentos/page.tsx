import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br } from '@/lib/formato';
import { situacaoDoc } from '@/lib/documentos';
import { Cabecalho, Pill } from '@/components/ui';

export const metadata = { title: 'Documentos' };

export default async function DocumentosCliente() {
  const s = await exigir('cliente_rh', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { data: docs } = await supabase.from('documentos').select('id, tipo, titulo, emissao, validade, arquivo_path')
    .eq('cliente_id', s.ativo.organizacao_id).eq('substituido', false).order('tipo');
  return (
    <div className="wrap">
      <Cabecalho titulo="Documentos" sub="PGR, PCMSO e laudos da sua empresa. A ISG avisa e renova antes de vencer." />
      <section className="card"><div className="tbl-wrap"><table>
        <thead><tr><th>Documento</th><th>Emissão</th><th>Validade</th><th></th></tr></thead>
        <tbody>
          {(docs ?? []).map((d) => {
            const [tom, rot] = situacaoDoc(d.validade);
            return (
              <tr key={d.id}><td><span className="tag">{d.tipo}</span> <b>{d.titulo}</b></td><td className="small">{br(d.emissao)}</td>
                <td className="small">{br(d.validade)} <Pill tom={tom}>{rot}</Pill></td>
                <td>{d.arquivo_path && <a className="btn sm" href={`/arquivo/documento/${d.id}`} target="_blank" rel="noreferrer">Baixar PDF</a>}</td></tr>
            );
          })}
          {!docs?.length && <tr><td colSpan={4} className="empty">Os documentos aparecem aqui assim que a ISG registrar.</td></tr>}
        </tbody>
      </table></div></section>
    </div>
  );
}
