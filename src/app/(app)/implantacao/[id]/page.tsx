import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { exigir, INTERNO, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, dinheiro, hoje } from '@/lib/formato';
import { Aviso, Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { adicionarFuncao, atualizarContrato, concluirImplantacao, importarFuncionarios, ligarClinica, salvarUnidadeRapida } from '../../operacao-acoes';

export const metadata = { title: 'Implantação' };

function Passo({ n, titulo, feito, sub, children }: { n: number; titulo: string; feito: boolean; sub?: ReactNode; children?: ReactNode }) {
  return (
    <section className="card">
      <div className="card-h">
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <span className={`passo-n ${feito ? 'ok' : ''}`}>{feito ? '✓' : n}</span>
          <div><h2>{titulo}</h2>{sub && <p>{sub}</p>}</div>
        </div>
        {feito ? <Pill tom="ok">Feito</Pill> : <Pill tom="warn">Pendente</Pill>}
      </div>
      {children && <div className="pad sec">{children}</div>}
    </section>
  );
}

export default async function Implantacao({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir(...INTERNO);
  const opera = OPERACAO.includes(s.ativo.papel);
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: c } = await supabase.from('contratos')
    .select('id, numero, inicio, vigencia_meses, mensalidade, vidas, dia_vencimento, status, assinado_em, riscos_revisados, observacoes, cliente_id, cliente:organizacoes!contratos_cliente_id_fkey(nome, nome_fantasia, cnpj)')
    .eq('id', id).maybeSingle();
  if (!c) notFound();
  const cli = c.cliente_id;
  const [{ data: unidades }, { data: funcoes }, { data: modelos }, { data: trabs }, { data: atrib }, { data: forns }, { data: rh }, { data: docs }] = await Promise.all([
    supabase.from('unidades').select('id, nome, municipio').eq('cliente_id', cli).eq('ativo', true).order('nome'),
    supabase.from('funcoes').select('id, nome, setor, modelo_id, periodicidade_meses, funcao_riscos(id), funcao_exames(exame)').eq('cliente_id', cli).eq('ativo', true).order('nome'),
    supabase.from('funcoes_modelo').select('id, nome, setor').order('nome'),
    supabase.from('trabalhadores').select('status').eq('cliente_id', cli),
    supabase.from('atribuicoes').select('fornecedor_id, fornecedor:organizacoes!atribuicoes_fornecedor_id_fkey(nome)').eq('cliente_id', cli).eq('ativo', true),
    supabase.from('organizacoes').select('id, nome').eq('tipo', 'fornecedor').order('nome'),
    supabase.from('vinculos').select('id, papel').eq('organizacao_id', cli).eq('ativo', true).in('papel', ['cliente_rh', 'cliente_dono']),
    supabase.from('documentos').select('tipo, validade').eq('cliente_id', cli).eq('substituido', false)
  ]);
  const org = c.cliente as unknown as { nome: string; nome_fantasia: string | null };
  const usados = new Set((funcoes ?? []).map((f) => f.modelo_id));
  const livres = (modelos ?? []).filter((m) => !usados.has(m.id));
  const ligadas = new Set((atrib ?? []).map((a) => a.fornecedor_id));
  const ativos = (trabs ?? []).filter((t) => t.status === 'ativo').length;
  const docValido = (t: string) => (docs ?? []).some((d) => d.tipo === t && (!d.validade || d.validade >= hoje()));
  const passos = {
    assinatura: !!c.assinado_em, unidades: !!unidades?.length, funcoes: !!funcoes?.length && c.riscos_revisados,
    clinica: !!atrib?.length, funcionarios: (trabs?.length ?? 0) > 0, rh: !!rh?.length, docs: docValido('PGR') && docValido('PCMSO')
  };
  const feitos = Object.values(passos).filter(Boolean).length;
  const emImplantacao = c.status === 'implantacao';

  return (
    <div className="wrap">
      <div className="head">
        <div>
          <Link className="btn sm ghost" href="/implantacao">← Contratos</Link>
          <p className="eb" style={{ marginTop: 10 }}>Contrato {c.numero} · {emImplantacao ? 'implantação' : c.status === 'ativo' ? 'ativo' : 'encerrado'}</p>
          <h1>{org.nome_fantasia || org.nome}</h1>
          <p>{dinheiro(c.mensalidade)}/mês · início {br(c.inicio)} · {c.vigencia_meses} meses · vence dia {c.dia_vencimento} · {feitos} de 7 passos feitos</p>
        </div>
        <Link className="btn" href={`/cadastro/empresas/${cli}`}>Ficha da empresa</Link>
      </div>
      {!emImplantacao && <Aviso tom="ok">Implantação concluída. O cliente já opera pela plataforma. Você ainda pode completar os passos abaixo.</Aviso>}

      <Passo n={1} titulo="Contrato assinado" feito={passos.assinatura} sub={c.assinado_em ? `Assinado em ${br(c.assinado_em)}` : 'Registre a data quando o cliente devolver o contrato assinado.'}>
        <AcaoForm action={atualizarContrato} className="form">
          <input type="hidden" name="contrato" value={c.id} />
          <label className="field"><span>Data da assinatura</span><input type="date" name="assinado_em" defaultValue={c.assinado_em ?? ''} max={hoje()} /></label>
          <label className="field"><span>Dia de vencimento da fatura</span><input type="number" name="dia_vencimento" min={1} max={28} defaultValue={c.dia_vencimento} /></label>
          <label className="field full"><span>Observações do contrato</span><input name="observacoes" defaultValue={c.observacoes ?? ''} placeholder="Ex.: reajuste em janeiro, contato do financeiro…" /></label>
          <div className="actions full"><Enviar className="btn">Salvar</Enviar></div>
        </AcaoForm>
      </Passo>

      <Passo n={2} titulo="Unidades" feito={passos.unidades} sub={unidades?.length ? (unidades ?? []).map((u) => u.nome).join(' · ') : 'Cada endereço onde há funcionários.'}>
        {opera && (
          <AcaoForm action={salvarUnidadeRapida} className="form">
            <input type="hidden" name="cliente" value={cli} />
            <label className="field"><span>Nome da unidade</span><input name="nome" required placeholder="Loja Centro" /></label>
            <label className="field"><span>CNPJ da unidade</span><input name="cnpj" inputMode="numeric" placeholder="Opcional" /></label>
            <label className="field"><span>Endereço</span><input name="endereco" /></label>
            <label className="field"><span>Município</span><input name="municipio" /></label>
            <div className="actions full"><Enviar className="btn">Incluir unidade</Enviar></div>
          </AcaoForm>
        )}
      </Passo>

      <Passo n={3} titulo="Funções, riscos e exames" feito={passos.funcoes}
        sub={funcoes?.length ? `${funcoes.length} função(ões). ${c.riscos_revisados ? 'Riscos revisados com o cliente.' : 'Falta revisar os riscos com o cliente.'}` : 'Escolha os modelos de função. Cada um já vem com riscos, exames, treinamentos e EPIs.'}>
        {!!funcoes?.length && (
          <div className="tbl-wrap"><table>
            <thead><tr><th>Função</th><th>Setor</th><th>Riscos</th><th>Exames</th><th>Periódico</th></tr></thead>
            <tbody>{funcoes.map((f) => (
              <tr key={f.id}><td><b>{f.nome}</b></td><td className="small">{f.setor}</td><td className="num">{(f.funcao_riscos as unknown[]).length}</td>
                <td className="small">{(f.funcao_exames as { exame: string }[]).map((e) => e.exame).join(', ')}</td><td className="small">a cada {f.periodicidade_meses} meses</td></tr>
            ))}</tbody>
          </table></div>
        )}
        {opera && !!livres.length && (
          <AcaoForm action={adicionarFuncao} className="sec">
            <input type="hidden" name="cliente" value={cli} />
            <p className="small muted">Incluir funções do catálogo:</p>
            <div className="chips">{livres.map((m) => (
              <label key={m.id} className="chip"><input type="checkbox" name="modelo" value={m.id} style={{ width: 14, minHeight: 14 }} /> {m.nome} <span className="faint">· {m.setor}</span></label>
            ))}</div>
            <div className="actions"><Enviar className="btn">Incluir marcadas</Enviar></div>
          </AcaoForm>
        )}
        {opera && !!funcoes?.length && (
          <AcaoForm action={atualizarContrato} inline>
            <input type="hidden" name="contrato" value={c.id} /><input type="hidden" name="riscos" value={c.riscos_revisados ? 'nao' : 'sim'} />
            <Enviar className="btn sm">{c.riscos_revisados ? 'Desmarcar revisão dos riscos' : 'Marcar riscos como revisados com o cliente'}</Enviar>
          </AcaoForm>
        )}
      </Passo>

      <Passo n={4} titulo="Clínica que atende" feito={passos.clinica} sub={atrib?.length ? (atrib ?? []).map((a) => (a.fornecedor as unknown as { nome: string }).nome).join(' · ') : 'Quem faz os exames dos funcionários deste cliente.'}>
        {opera && (
          (forns ?? []).filter((f) => !ligadas.has(f.id)).length ? (
            <AcaoForm action={ligarClinica} inline>
              <input type="hidden" name="cliente" value={cli} />
              <select name="fornecedor" required aria-label="Clínica">{(forns ?? []).filter((f) => !ligadas.has(f.id)).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select>
              <Enviar className="btn">Ligar clínica</Enviar>
            </AcaoForm>
          ) : !forns?.length ? <p className="small">Nenhuma clínica cadastrada. <Link href="/cadastro/fornecedores">Cadastrar clínica</Link></p> : null
        )}
      </Passo>

      <Passo n={5} titulo="Funcionários" feito={passos.funcionarios} sub={trabs?.length ? `${trabs.length} cadastrado(s), ${ativos} ativo(s).` : 'Importe a lista atual. Com a data do último ASO, o sistema já calcula os periódicos.'}>
        {opera && (
          <AcaoForm action={importarFuncionarios} className="sec">
            <input type="hidden" name="cliente" value={cli} />
            <p className="small muted">Copie as colunas do Excel (com o cabeçalho) e cole abaixo, ou envie um CSV. Colunas: <b>nome, cpf, função</b> e, se tiver, unidade, admissão, último ASO e celular. <a href="/modelo-funcionarios.csv" download>Baixar modelo</a></p>
            <label className="field"><span>Lista colada do Excel</span><textarea name="texto" rows={6} placeholder={'nome\tcpf\tfunção\tunidade\tadmissão\túltimo aso\nMaria da Silva\t123.456.789-09\tAtendente\tLoja Centro\t15/03/2024\t10/03/2025'} /></label>
            <label className="field"><span>Ou arquivo CSV</span><input type="file" name="arquivo" accept=".csv,text/csv,text/plain" /></label>
            <div className="actions"><Enviar>Importar funcionários</Enviar></div>
          </AcaoForm>
        )}
      </Passo>

      <Passo n={6} titulo="Acesso do RH do cliente" feito={passos.rh} sub={rh?.length ? `${rh.length} pessoa(s) com acesso ao portal.` : 'Quem vai pedir admissões e acompanhar os funcionários.'}>
        {s.ativo.papel === 'isg_admin' && <Link className="btn" href="/config/acessos">Dar acesso ao RH</Link>}
      </Passo>

      <Passo n={7} titulo="PGR e PCMSO" feito={passos.docs} sub={`PGR ${docValido('PGR') ? 'em dia' : 'pendente'} · PCMSO ${docValido('PCMSO') ? 'em dia' : 'pendente'}`}>
        <Link className="btn" href={`/documentos?cliente=${cli}`}>Registrar documentos</Link>
      </Passo>

      {emImplantacao && opera && (
        <AcaoForm action={concluirImplantacao} className="card pad sec">
          <input type="hidden" name="contrato" value={c.id} />
          <h2>Concluir implantação</h2>
          <p className="small muted">Exige ao menos uma unidade, uma função e a clínica ligada. Os demais passos podem ser completados depois.</p>
          <div className="actions"><Enviar>Concluir e ativar o cliente</Enviar></div>
        </AcaoForm>
      )}
    </div>
  );
}
