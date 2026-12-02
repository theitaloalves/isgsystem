import { exigir, INTERNO, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { cnpj } from '@/lib/formato';
import { Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoCNPJ, SelectBusca, UFMunicipio } from '@/components/Campos';

const SERVICOS = ['ASO e exame clínico', 'Exames laboratoriais', 'Audiometria', 'Raio-X', 'Espirometria', 'Eletrocardiograma', 'Acuidade visual', 'PGR', 'PCMSO', 'LTCAT', 'Laudos', 'Treinamentos', 'Visita técnica'];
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
      <Cabecalho titulo="Clínicas e fornecedores" sub="Quem executa exames, laudos e visitas. Cada CNPJ tem cadastro próprio." />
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
            <label className="field"><span>Clínica</span><SelectBusca name="fornecedor" required opcoes={(forns ?? []).map((f) => ({ valor: f.id, rotulo: f.nome }))} /></label>
            <label className="field"><span>Cliente</span><SelectBusca name="cliente" required opcoes={(clientes ?? []).map((c) => ({ valor: c.id, rotulo: c.nome }))} /></label>
            <div className="field" style={{ justifyContent: 'flex-end' }}><Enviar className="btn">Atribuir</Enviar></div>
          </div>
        </AcaoForm>
      )}
      <AcaoForm action={salvarFornecedor} className="card pad sec">
        <p className="eyebrow">Nova clínica ou fornecedor</p>
        <div className="form">
          <label className="field"><span>CNPJ</span><CampoCNPJ name="cnpj" required preencher={{ nome: 'nome', municipio: 'municipio', uf: 'uf' }} /></label>
          <label className="field"><span>Nome</span><input name="nome" required /></label>
          <UFMunicipio />
          <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}><span>O que faz</span>
            <div className="chips">{SERVICOS.map((x) => <label key={x} className="chip"><input type="checkbox" name="servicos" value={x} style={{ width: 14, minHeight: 14 }} /> {x}</label>)}</div></fieldset>
          <label className="field"><span>Cidades que atende</span><input name="regioes" placeholder="Rio de Janeiro, Niterói, São Gonçalo" /><small>Separe por vírgula.</small></label>
          <label className="field"><span>Prazos combinados</span><input name="prazos" list="prazos-forn" placeholder="ASO em 3 dias úteis; laudos em 30 dias" />
            <datalist id="prazos-forn"><option value="ASO em 2 dias úteis" /><option value="ASO em 3 dias úteis; laudos em 30 dias" /></datalist></label>
          <label className="field"><span>Situação do contrato</span><select name="situacao" defaultValue="Em negociação">
            {['Em negociação', 'Contrato assinado', 'Acordo verbal', 'Sem contrato'].map((o) => <option key={o}>{o}</option>)}</select></label>
        </div>
        <div className="actions"><Enviar className="btn">Cadastrar</Enviar></div>
      </AcaoForm>
    </div>
  );
}
