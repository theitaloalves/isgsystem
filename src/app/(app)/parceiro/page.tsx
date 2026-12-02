import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro } from '@/lib/formato';
import { Cabecalho, Pill, Stat } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoCNPJ, CampoMascara } from '@/components/Campos';
import { indicar } from './actions';

export const metadata = { title: 'Minhas indicações' };

type Linha = { indicacao_id: string; empresa: string; registrada_em: string; situacao: string; etapa: string | null; comissao_mensal: number | null; expira_em: string };
const SIT: Record<string, ['ok' | 'info' | 'muted' | 'bad', string]> = { ativa: ['info', 'Em andamento'], convertida: ['ok', 'Virou cliente'], expirada: ['muted', 'Expirada'], perdida: ['bad', 'Não fechou'] };

export default async function Parceiro() {
  const s = await exigir('parceiro_comercial');
  const supabase = await supabaseServidor();
  const { data } = await supabase.rpc('parceiro_extrato');
  const lista = (data ?? []) as Linha[];
  const conv = lista.filter((l) => l.situacao === 'convertida');
  const mensal = conv.reduce((a, l) => a + Number(l.comissao_mensal ?? 0), 0);
  return (
    <div className="wrap">
      <Cabecalho titulo="Minhas indicações" sub={s.ativo.organizacao_nome} />
      <div className="grid g4">
        <Stat rotulo="Indicações" valor={lista.length} />
        <Stat rotulo="Em andamento" valor={lista.filter((l) => l.situacao === 'ativa').length} tom="info" />
        <Stat rotulo="Viraram clientes" valor={conv.length} tom="ok" />
        <Stat rotulo="Comissão prevista por mês" valor={dinheiro(mensal)} />
      </div>

      <AcaoForm action={indicar} className="card pad sec">
        <p className="eyebrow">Registrar indicação</p>
        <div className="form">
          <label className="field"><span>CNPJ da empresa indicada</span><CampoCNPJ name="cnpj" required preencher={{ nome: 'empresa', municipio: 'cidade' }} /></label>
          <label className="field"><span>Empresa</span><input name="empresa" required /></label>
          <label className="field"><span>Contato na empresa</span><input name="contato_nome" /></label>
          <label className="field"><span>WhatsApp do contato</span><CampoMascara tipo="telefone" name="contato_telefone" autoComplete="off" /></label>
          <label className="field"><span>Cidade</span><input name="cidade" /></label>
          <label className="field"><span>Observação</span><input name="observacao" placeholder="Ex.: troca de fornecedor em março" /></label>
        </div>
        <p className="small faint">Quem registra primeiro leva a comissão. Combine com a empresa antes de passar o contato.</p>
        <div className="actions"><Enviar>Registrar</Enviar></div>
      </AcaoForm>

      <section className="sec">
        <h2>Extrato</h2>
        <div className="card tbl-wrap"><table>
          <thead><tr><th>Empresa</th><th>Registrada</th><th>Andamento</th><th>Situação</th><th>Comissão mensal</th></tr></thead>
          <tbody>
            {lista.map((l) => (
              <tr key={l.indicacao_id}>
                <td><b>{l.empresa}</b>{l.situacao === 'ativa' && <><br /><span className="small faint">Vale até {br(l.expira_em)} se não avançar</span></>}</td>
                <td className="num small">{br(l.registrada_em)}</td>
                <td className="small">{l.etapa ?? '—'}</td>
                <td><Pill tom={SIT[l.situacao][0]}>{SIT[l.situacao][1]}</Pill></td>
                <td className="num">{l.comissao_mensal ? dinheiro(l.comissao_mensal) : '—'}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={5} className="empty">Nenhuma indicação ainda</td></tr>}
          </tbody>
        </table></div>
      </section>
      <div className="card pad sec">
        <p className="eyebrow">Regras da comissão</p>
        <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
          <li>5% sobre a mensalidade de gestão do cliente indicado, paga até o dia 10 do mês seguinte.</li>
          <li>Recorrente enquanto o contrato durar, inclusive nas renovações. Termina se o contrato for encerrado sem renovação.</li>
          <li>Plano anual à vista: 5% do valor pago, de uma vez.</li>
          <li>Indicação sem avanço na negociação expira em 90 dias.</li>
        </ul>
      </div>
    </div>
  );
}
