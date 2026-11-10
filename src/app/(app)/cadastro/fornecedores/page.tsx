import { exigir, INTERNO, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { cnpj } from '@/lib/formato';
import { Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { atribuirCliente, salvarFornecedor } from '../actions';

export const metadata = { title: 'Fornecedores' };

export default async function Fornecedores() {
  const s = await exigir(...INTERNO);
  const opera = OPERACAO.includes(s.ativo.papel);
  const supabase = await supabaseServidor();
  const [{ data: forns }, { data: clientes }, { data: atrib }] = await Promise.all([
    supabase.from('organizacoes').select('id, nome, cnpj, municipio, uf, servicos, regioes, prazos_acordados, contrato_situacao').eq('tipo', 'fornecedor').order('nome'),
    supabase.from('organizacoes').select('id, nome').eq('tipo', 'cliente').eq('status_conta', 'cliente').order('nome'),
    supabase.from('atribuicoes').select('fornecedor_id, cliente:organizacoes!atribuicoes_cliente_id_fkey(nome)').eq('ativo', true)
  ]);
  return (
    <div className="wrap">
      <Cabecalho titulo="Fornecedores executores" sub="Cada CNPJ tem registro próprio, com serviços, regiões e prazos acordados" />
      <div className="card tbl-wrap"><table>
        <thead><tr><th>Fornecedor</th><th>Serviços</th><th>Regiões</th><th>Prazos</th><th>Clientes atendidos</th></tr></thead>
        <tbody>
          {(forns ?? []).map((f) => (
            <tr key={f.id}>
              <td><b>{f.nome}</b><br /><span className="mono faint">{f.cnpj ? cnpj(f.cnpj) : ''}</span>{f.contrato_situacao && <><br /><span className="small muted">{f.contrato_situacao}</span></>}</td>
              <td className="small">{(f.servicos ?? []).join(', ') || '—'}</td>
              <td className="small">{(f.regioes ?? []).join(', ') || '—'}</td>
              <td className="small">{f.prazos_acordados ?? '—'}</td>
              <td className="small">{(atrib ?? []).filter((a) => a.fornecedor_id === f.id).map((a) => (a.cliente as unknown as { nome: string }).nome).join(', ') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {opera && (
        <AcaoForm action={atribuirCliente} className="card pad sec">
          <p className="eyebrow">Atribuir cliente a um fornecedor</p>
          <div className="form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <label className="field"><span>Fornecedor</span><select name="fornecedor">{(forns ?? []).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
            <label className="field"><span>Cliente</span><select name="cliente">{(clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
            <div className="field" style={{ justifyContent: 'flex-end' }}><Enviar className="btn">Atribuir</Enviar></div>
          </div>
        </AcaoForm>
      )}
      <AcaoForm action={salvarFornecedor} className="card pad sec">
        <p className="eyebrow">Novo fornecedor</p>
        <div className="form">
          <label className="field"><span>Nome</span><input name="nome" required /></label>
          <label className="field"><span>CNPJ</span><input name="cnpj" required /></label>
          <label className="field"><span>Município</span><input name="municipio" /></label>
          <label className="field"><span>UF</span><input name="uf" maxLength={2} defaultValue="RJ" /></label>
          <label className="field"><span>Serviços (separados por vírgula)</span><input name="servicos" placeholder="ASO, exames, PGR, LTCAT" /></label>
          <label className="field"><span>Regiões</span><input name="regioes" placeholder="Rio de Janeiro, Niterói" /></label>
          <label className="field"><span>Prazos acordados</span><input name="prazos" placeholder="ASO em 3 dias úteis; laudos em 30 dias" /></label>
          <label className="field"><span>Situação do contrato</span><input name="situacao" placeholder="Contrato assinado em…" /></label>
        </div>
        <div className="actions"><Enviar className="btn">Cadastrar fornecedor</Enviar></div>
      </AcaoForm>
    </div>
  );
}
