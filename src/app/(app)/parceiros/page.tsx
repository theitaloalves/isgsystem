import { COMERCIAL, exigir, INTERNO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cnpj, dinheiro } from '@/lib/formato';
import { Cabecalho, Pill, Stat } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoMascara } from '@/components/Campos';
import { convidarParceiro, novoParceiro } from './actions';

export const metadata = { title: 'Parceiros' };

const SIT: Record<string, ['ok' | 'info' | 'muted' | 'bad', string]> = { ativa: ['info', 'Ativa'], convertida: ['ok', 'Convertida'], expirada: ['muted', 'Expirada'], perdida: ['bad', 'Não fechou'] };

export default async function Parceiros() {
  const s = await exigir(...INTERNO);
  const pode = COMERCIAL.includes(s.ativo.papel);
  const supabase = await supabaseServidor();
  const [{ data: parceiros }, { data: inds }, { data: ext }] = await Promise.all([
    supabase.from('organizacoes').select('id, nome, cnpj, municipio').eq('tipo', 'indicador').order('nome'),
    supabase.from('vw_indicacoes').select('id, parceiro_id, empresa_nome, cnpj, registrada_em, expira_em, situacao, oportunidade_id').order('registrada_em', { ascending: false }),
    supabase.rpc('parceiro_extrato')
  ]);
  const extrato = (ext ?? []) as { indicacao_id: string; comissao_mensal: number }[];
  const comissao = (id: string) => Number(extrato.find((e) => e.indicacao_id === id)?.comissao_mensal ?? 0);
  const nomeParc = (id: string) => parceiros?.find((p) => p.id === id)?.nome ?? '—';
  const lista = inds ?? [];

  return (
    <div className="wrap">
      <Cabecalho titulo="Parceiros comissionados" sub="Contabilidades, RHs e vendedores: o principal canal de vendas" />
      <div className="grid g4">
        <Stat rotulo="Parceiros" valor={parceiros?.length ?? 0} />
        <Stat rotulo="Indicações ativas" valor={lista.filter((i) => i.situacao === 'ativa').length} tom="info" />
        <Stat rotulo="Convertidas" valor={lista.filter((i) => i.situacao === 'convertida').length} tom="ok" />
        <Stat rotulo="Comissões por mês" valor={dinheiro(extrato.reduce((a, e) => a + Number(e.comissao_mensal ?? 0), 0))} />
      </div>
      <section className="sec">
        <h2>Ranking por clientes trazidos</h2>
        <div className="card tbl-wrap"><table>
          <thead><tr><th>Parceiro</th><th>Indicações</th><th>Clientes</th><th>Comissão mensal</th>{pode && <th>Acesso</th>}</tr></thead>
          <tbody>
            {(parceiros ?? []).map((p) => ({ p, conv: lista.filter((i) => i.parceiro_id === p.id && i.situacao === 'convertida'), todas: lista.filter((i) => i.parceiro_id === p.id) }))
              .sort((a, b) => b.conv.length - a.conv.length || b.todas.length - a.todas.length)
              .map(({ p, conv, todas }) => (
                <tr key={p.id}>
                  <td><b>{p.nome}</b><br /><span className="mono faint">{p.cnpj ? cnpj(p.cnpj) : ''}</span></td>
                  <td className="num">{todas.length}</td>
                  <td className="num">{conv.length}</td>
                  <td className="num">{dinheiro(conv.reduce((a, i) => a + comissao(i.id), 0))}</td>
                  {pode && <td><AcaoForm action={convidarParceiro} inline><input type="hidden" name="parceiro" value={p.id} /><input name="email" type="email" placeholder="e-mail do parceiro" required aria-label="E-mail" style={{ width: 200 }} /><Enviar className="btn sm">Convidar</Enviar></AcaoForm></td>}
                </tr>
              ))}
          </tbody>
        </table></div>
      </section>
      <section className="sec">
        <h2>Indicações</h2>
        <div className="card tbl-wrap"><table>
          <thead><tr><th>Empresa</th><th>Parceiro</th><th>Registrada</th><th>Vale até</th><th>Situação</th></tr></thead>
          <tbody>
            {lista.map((i) => (
              <tr key={i.id}>
                <td>{i.oportunidade_id ? <a href={`/comercial/${i.oportunidade_id}`}>{i.empresa_nome}</a> : i.empresa_nome}<br /><span className="mono faint">{cnpj(i.cnpj)}</span></td>
                <td className="small">{nomeParc(i.parceiro_id)}</td>
                <td className="num small">{br(i.registrada_em)}</td>
                <td className="num small">{i.situacao === 'ativa' ? br(i.expira_em) : '—'}</td>
                <td><Pill tom={SIT[i.situacao][0]}>{SIT[i.situacao][1]}</Pill></td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={5} className="empty">Nenhuma indicação ainda</td></tr>}
          </tbody>
        </table></div>
        <p className="small faint">Quem registra primeiro leva a comissão. Indicação sem avanço no funil expira em 90 dias. Comissão de 5% só sobre a mensalidade de gestão, enquanto o contrato durar.</p>
      </section>
      {pode && (
        <AcaoForm action={novoParceiro} className="card pad sec">
          <p className="eyebrow">Novo parceiro</p>
          <div className="form">
            <label className="field"><span>Nome</span><input name="nome" required placeholder="Contabilidade, RH ou vendedor" /></label>
            <label className="field"><span>CNPJ ou CPF</span><CampoMascara tipo="doc" name="documento" autoComplete="off" /></label>
            <label className="field"><span>Cidade</span><input name="municipio" /></label>
          </div>
          <div className="actions"><Enviar className="btn">Cadastrar parceiro</Enviar></div>
        </AcaoForm>
      )}
    </div>
  );
}
