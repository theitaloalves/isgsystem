import { exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { dinheiro } from '@/lib/formato';
import { CATEGORIA, QUEM } from '@/lib/comercial';
import { Aviso, Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { novoServico, salvarFaixas, salvarServico } from './actions';

export const metadata = { title: 'Catálogo e preços' };

export default async function Catalogo() {
  await exigir('isg_admin');
  const supabase = await supabaseServidor();
  const [{ data: servicos }, { data: tabela }] = await Promise.all([
    supabase.from('servicos').select('*').order('categoria').order('nome'),
    supabase.from('tabelas_mensalidade').select('id, nome, faixas_mensalidade(vidas_min, vidas_max, valor, valor_vida_adicional)').eq('vigente', true).maybeSingle()
  ]);
  const faixas = ((tabela?.faixas_mensalidade ?? []) as { vidas_min: number; vidas_max: number | null; valor: number; valor_vida_adicional: number }[]).sort((a, b) => a.vidas_min - b.vidas_min);
  const linhas = [...faixas, { vidas_min: '', vidas_max: '', valor: '', valor_vida_adicional: '' }, { vidas_min: '', vidas_max: '', valor: '', valor_vida_adicional: '' }];

  return (
    <div className="wrap">
      <Cabecalho titulo="Catálogo e preços" sub="Tudo configurável sem reprogramar. Só o administrador altera preços." />
      {tabela?.nome.includes('exemplo') && <Aviso tom="warn">A tabela vigente tem valores de exemplo. Cadastre a Tabela 2.0 real antes de enviar propostas.</Aviso>}

      <section className="sec">
        <h2>Mensalidade por faixa de vidas</h2>
        <AcaoForm action={salvarFaixas} className="card pad sec">
          <label className="field" style={{ maxWidth: 360 }}><span>Nome da tabela</span><input name="nome" defaultValue={tabela?.nome.replace(' (valores de exemplo)', '') ?? 'Tabela 2.0'} /></label>
          <div className="tbl-wrap"><table>
            <thead><tr><th>De (vidas)</th><th>Até (vidas)</th><th>Valor da faixa</th><th>Por vida acima do início</th></tr></thead>
            <tbody>
              {linhas.map((f, i) => (
                <tr key={i}>
                  <td><input name="min" type="number" min={1} defaultValue={f.vidas_min ?? ''} aria-label="De" /></td>
                  <td><input name="max" type="number" min={1} defaultValue={f.vidas_max ?? ''} placeholder="sem teto" aria-label="Até" /></td>
                  <td><input name="valor" inputMode="decimal" defaultValue={f.valor === '' ? '' : String(f.valor)} aria-label="Valor da faixa" /></td>
                  <td><input name="adicional" inputMode="decimal" defaultValue={f.valor_vida_adicional === '' ? '' : String(f.valor_vida_adicional)} aria-label="Valor por vida adicional" /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
          <p className="small faint">Faixas fixas usam 0 no valor por vida. A última faixa, sem teto, cobra o valor base mais o valor por vida acima do início. Salvar cria uma nova tabela vigente; as propostas já criadas mantêm os valores delas.</p>
          <div className="actions"><Enviar>Salvar como tabela vigente</Enviar></div>
        </AcaoForm>
      </section>

      <section className="sec">
        <h2>Serviços</h2>
        <div className="card tbl-wrap"><table>
          <thead><tr><th>Serviço</th><th>Tipo</th><th>Executa · fatura</th><th>Preço</th><th>Custo</th><th>Prazo (dias)</th><th>Ativo</th><th></th></tr></thead>
          <tbody>
            {(servicos ?? []).map((s) => (
              <tr key={s.id}>
                <td><b>{s.nome}</b><br /><span className="small faint">{s.codigo} · por {s.unidade_cobranca}</span></td>
                <td className="small">{CATEGORIA[s.categoria]}</td>
                <td className="small">{QUEM[s.executor]} · {QUEM[s.emissor_fiscal]}</td>
                <td colSpan={5}>
                  <AcaoForm action={salvarServico} inline>
                    <input type="hidden" name="id" value={s.id} />
                    <input name="preco" inputMode="decimal" defaultValue={String(s.preco)} aria-label="Preço" style={{ width: 100 }} title={dinheiro(s.preco)} />
                    <input name="custo" inputMode="decimal" defaultValue={String(s.custo)} aria-label="Custo" style={{ width: 100 }} />
                    <input name="prazo" type="number" defaultValue={s.prazo_dias ?? ''} aria-label="Prazo em dias" style={{ width: 80 }} />
                    <input name="ativo" type="checkbox" defaultChecked={s.ativo} aria-label="Ativo" style={{ width: 18, minHeight: 18 }} />
                    <Enviar className="btn sm">Salvar</Enviar>
                  </AcaoForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <AcaoForm action={novoServico} className="card pad sec">
          <p className="eyebrow">Novo serviço</p>
          <div className="form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            <label className="field"><span>Código</span><input name="codigo" required placeholder="EX: ACUIDADE" /></label>
            <label className="field"><span>Nome</span><input name="nome" required /></label>
            <label className="field"><span>Tipo</span><select name="categoria">{['avulso', 'adicional', 'incluido'].map((c) => <option key={c} value={c}>{CATEGORIA[c]}</option>)}</select></label>
            <label className="field"><span>Unidade de cobrança</span><input name="unidade" required placeholder="exame, visita, laudo" /></label>
            <label className="field"><span>Preço</span><input name="preco" inputMode="decimal" required /></label>
            <label className="field"><span>Custo</span><input name="custo" inputMode="decimal" /></label>
            <label className="field"><span>Quem executa</span><select name="executor"><option value="fornecedor">Fornecedor</option><option value="isg">ISG</option></select></label>
            <label className="field"><span>Quem emite a nota</span><select name="emissor"><option value="fornecedor">Fornecedor</option><option value="isg">ISG</option></select></label>
            <label className="field"><span>Prazo (dias)</span><input name="prazo" type="number" /></label>
            <label className="field"><span>Cobertura</span><input name="cobertura" /></label>
          </div>
          <div className="actions"><Enviar className="btn">Criar serviço</Enviar></div>
        </AcaoForm>
      </section>
    </div>
  );
}
