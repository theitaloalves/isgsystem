import Link from 'next/link';
import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, hoje, situacao } from '@/lib/formato';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { desligar } from '../../operacao-acoes';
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
          <thead><tr><th>Nome</th><th>Função</th><th>Unidade</th><th>Situação</th><th>Próximo exame</th><th></th></tr></thead>
          <tbody>
            {lista.map(({ t, s: st }) => (
              <tr key={t.id}>
                <td><b>{t.nome}</b>{st.motivo && <><br /><span className="small faint">{st.motivo}</span></>}</td>
                <td>{t.funcao_nome}</td>
                <td className="small">{t.unidade_nome}</td>
                <td><Pill tom={st.tom}>{st.texto}</Pill></td>
                <td className="num">{br(t.proximo_aso)}</td>
                <td>{['ativo', 'afastado'].includes(t.status) && (
                  <details><summary className="btn sm ghost">Desligar</summary>
                    <AcaoForm action={desligar} className="sec">
                      <input type="hidden" name="trabalhador" value={t.id} />
                      <label className="field"><span>Último dia de trabalho</span><input type="date" name="data" required defaultValue={hoje()} /></label>
                      <label className="field"><span>Motivo</span><input name="motivo" placeholder="Opcional" /></label>
                      <Enviar className="btn sm danger">Pedir desligamento</Enviar>
                    </AcaoForm>
                  </details>
                )}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={6} className="empty">Nenhum funcionário cadastrado</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="small faint">O RH vê apto ou inapto. Resultados de exames ficam só com a clínica.</p>
    </div>
  );
}
