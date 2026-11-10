import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, situacao } from '@/lib/formato';
import { Cabecalho, Pill } from '@/components/ui';

export const metadata = { title: 'Funcionários' };

export default async function Funcionarios() {
  const s = await exigir('cliente_rh', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { data } = await supabase.from('vw_trabalhadores').select('*').eq('cliente_id', s.ativo.organizacao_id).neq('status', 'desligado');
  const lista = (data ?? []).map((t) => ({ t, s: situacao(t) })).sort((a, b) => b.s.nivel - a.s.nivel || a.t.nome.localeCompare(b.t.nome));
  return (
    <div className="wrap">
      <Cabecalho titulo="Funcionários" sub="Um status por pessoa" acao={s.ativo.papel === 'cliente_rh' ? <Link className="btn pri" href="/cliente/admitir">Admitir</Link> : null} />
      <div className="card tbl-wrap">
        <table>
          <thead><tr><th>Nome</th><th>Função</th><th>Unidade</th><th>Situação</th><th>Próximo exame</th></tr></thead>
          <tbody>
            {lista.map(({ t, s: st }) => (
              <tr key={t.id}>
                <td><b>{t.nome}</b>{st.motivo && <><br /><span className="small faint">{st.motivo}</span></>}</td>
                <td>{t.funcao_nome}</td>
                <td className="small">{t.unidade_nome}</td>
                <td><Pill tom={st.tom}>{st.texto}</Pill></td>
                <td className="num">{br(t.proximo_aso)}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={5} className="empty">Nenhum funcionário cadastrado</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="small faint">O RH vê apto ou inapto. Resultados de exames ficam só com a clínica.</p>
    </div>
  );
}
