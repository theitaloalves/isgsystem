'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { COMERCIAL, exigir, OPERACAO, type Papel } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { mensagemErro } from '@/lib/formato';
import { lerPlanilha } from '@/lib/planilha';
import { origem } from '@/lib/origem';
import type { EstadoAcao } from '@/components/AcaoForm';

const txt = (d: FormData, k: string) => String(d.get(k) ?? '').trim();
const nul = (v: string) => (v === '' ? null : v);
const FINANCEIRO: Papel[] = ['isg_admin', 'isg_financeiro'];
const MAX_PDF = 15 * 1024 * 1024;

// ---------------- Contrato e implantação ----------------
export async function criarContrato(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO, ...COMERCIAL);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc('isg_criar_contrato', {
    p_prop: txt(d, 'proposta'), p_inicio: txt(d, 'inicio'), p_dia: Number(txt(d, 'dia') || 10), p_vigencia: Number(txt(d, 'vigencia') || 12)
  });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg');
  redirect(`/implantacao/${data}`);
}

export async function atualizarContrato(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO, 'isg_financeiro');
  const supabase = await supabaseServidor();
  const dados: Record<string, unknown> = {};
  if (d.has('dia_vencimento')) dados.dia_vencimento = Number(txt(d, 'dia_vencimento'));
  if (d.has('assinado_em')) dados.assinado_em = txt(d, 'assinado_em');
  if (d.has('riscos')) dados.riscos_revisados = txt(d, 'riscos') === 'sim';
  if (d.has('observacoes')) dados.observacoes = txt(d, 'observacoes');
  const id = txt(d, 'contrato');
  const { error } = await supabase.rpc('isg_atualizar_contrato', { p_contrato: id, p_dados: dados });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/implantacao/${id}`);
  return { ok: 'Salvo.' };
}

export async function concluirImplantacao(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const id = txt(d, 'contrato');
  const { error } = await supabase.rpc('isg_concluir_implantacao', { p_contrato: id });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/implantacao');
  revalidatePath(`/implantacao/${id}`);
  return { ok: 'Implantação concluída. O cliente está ativo.' };
}

export async function adicionarFuncao(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const cliente = txt(d, 'cliente');
  const modelos = d.getAll('modelo').map(String).filter(Boolean);
  if (!modelos.length) return { erro: 'Marque ao menos uma função.' };
  for (const m of modelos) {
    const { error } = await supabase.rpc('copiar_funcao_modelo', { p_cliente: cliente, p_modelo: m });
    if (error) return { erro: mensagemErro(error) };
  }
  revalidatePath(`/implantacao`, 'layout');
  return { ok: `${modelos.length} função(ões) incluída(s), com riscos, exames, treinamentos e EPIs do modelo.` };
}

export async function salvarUnidadeRapida(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const nome = txt(d, 'nome');
  if (!nome) return { erro: 'Dê um nome à unidade.' };
  const doc = txt(d, 'cnpj').replace(/\D/g, '');
  if (doc && doc.length !== 14) return { erro: 'CNPJ da unidade precisa ter 14 números.' };
  const { error } = await supabase.from('unidades').insert({ cliente_id: txt(d, 'cliente'), nome, endereco: nul(txt(d, 'endereco')), cnpj: nul(doc), municipio: nul(txt(d, 'municipio')) });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/implantacao`, 'layout');
  return { ok: 'Unidade cadastrada.' };
}

export async function ligarClinica(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { error } = await supabase.from('atribuicoes').upsert({ fornecedor_id: txt(d, 'fornecedor'), cliente_id: txt(d, 'cliente'), ativo: true });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/implantacao`, 'layout');
  return { ok: 'Clínica ligada ao cliente.' };
}

export async function importarFuncionarios(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  let texto = txt(d, 'texto');
  const arq = d.get('arquivo');
  if (arq instanceof File && arq.size > 0) {
    if (arq.size > 2 * 1024 * 1024) return { erro: 'Arquivo grande demais (máximo 2 MB).' };
    if (/\.xlsx?$/i.test(arq.name)) return { erro: 'Salve a planilha como CSV (Arquivo → Salvar como → CSV) ou copie as células e cole no campo de texto.' };
    texto = await arq.text();
  }
  if (!texto) return { erro: 'Cole a lista ou escolha um arquivo CSV.' };
  const { linhas, erro } = lerPlanilha(texto);
  if (erro) return { erro };
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc('isg_importar_trabalhadores', { p_cliente: txt(d, 'cliente'), p_linhas: linhas });
  if (error) return { erro: mensagemErro(error) };
  const r = data as { criados: number; erros: { linha: number; nome: string; motivo: string }[] };
  revalidatePath(`/implantacao`, 'layout');
  if (!r.erros.length) return { ok: `${r.criados} funcionário(s) importado(s).` };
  const lista = r.erros.slice(0, 12).map((e) => `linha ${e.linha + 1}${e.nome ? ` (${e.nome})` : ''}: ${e.motivo}`).join('; ');
  return { erro: `${r.criados} importado(s). ${r.erros.length} não entraram — ${lista}${r.erros.length > 12 ? '…' : ''}. Corrija só essas linhas e importe de novo.` };
}

// ---------------- Admissão lançada pela ISG ----------------
export async function isgAdmitir(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.rpc('isg_admitir', {
    p_cliente: txt(d, 'cliente'), p_nome: txt(d, 'nome'), p_cpf: txt(d, 'cpf'), p_celular: txt(d, 'celular'),
    p_unidade: nul(txt(d, 'unidade')), p_funcao: txt(d, 'funcao'), p_inicio: txt(d, 'inicio'), p_canal: txt(d, 'canal')
  });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/isg');
  return { ok: 'Admissão lançada. Mande este link ao funcionário (ou ao RH) para o pré-cadastro.', link: `${await origem()}/f/${(data as { token: string }).token}` };
}

// ---------------- Periódicos e desligamentos ----------------
export async function pedirExame(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const ids = d.getAll('trabalhador').map(String).filter(Boolean);
  const tipo = txt(d, 'tipo') || 'periodico';
  if (!ids.length) return { erro: 'Nenhum funcionário escolhido.' };
  let ok = 0; const falhas: string[] = [];
  for (const id of ids) {
    const { error } = await supabase.rpc('isg_pedir_exame', { p_trab: id, p_tipo: tipo });
    if (error) falhas.push(mensagemErro(error)); else ok++;
  }
  revalidatePath('/trabalhadores');
  revalidatePath('/isg');
  if (!falhas.length) return { ok: `${ok} pedido(s) criado(s). Eles aparecem em "Gerar OS" na fila.` };
  return { erro: `${ok} criado(s). ${falhas.length} não: ${falhas.slice(0, 5).join('; ')}` };
}

export async function desligar(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  const s = await exigir(...OPERACAO, 'cliente_rh', 'cliente_dono');
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc('rh_pedir_desligamento', { p_trab: txt(d, 'trabalhador'), p_data: txt(d, 'data'), p_motivo: txt(d, 'motivo') });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(OPERACAO.includes(s.ativo.papel) ? '/trabalhadores' : '/cliente/funcionarios');
  return { ok: 'Desligamento pedido. A ISG agenda o exame demissional e cuida do eSocial.' };
}

// ---------------- Documentos ----------------
export async function salvarDocumento(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { data: isg } = await supabase.rpc('eh_isg');
  if (!isg) return { erro: 'Sem permissão.' };
  const cliente = txt(d, 'cliente');
  let caminho: string | null = null;
  const arq = d.get('arquivo');
  if (arq instanceof File && arq.size > 0) {
    if (arq.type !== 'application/pdf') return { erro: 'Envie o documento em PDF.' };
    if (arq.size > MAX_PDF) return { erro: 'O PDF passa de 15 MB.' };
    caminho = `${cliente}/${Date.now()}.pdf`;
    const { error: e1 } = await supabaseAdmin().storage.from('documentos').upload(caminho, arq, { contentType: 'application/pdf', upsert: false });
    if (e1) return { erro: 'Não foi possível guardar o PDF. Tente de novo.' };
  }
  const { error } = await supabase.rpc('isg_registrar_documento', {
    p_cliente: cliente, p_unidade: nul(txt(d, 'unidade')), p_tipo: txt(d, 'tipo'), p_titulo: txt(d, 'titulo'),
    p_emissao: nul(txt(d, 'emissao')), p_validade: nul(txt(d, 'validade')), p_responsavel: txt(d, 'responsavel'),
    p_arquivo: caminho, p_substitui: nul(txt(d, 'substitui'))
  });
  if (error) {
    if (caminho) await supabaseAdmin().storage.from('documentos').remove([caminho]);
    return { erro: mensagemErro(error) };
  }
  revalidatePath('/documentos');
  return { ok: 'Documento registrado.' };
}

// ---------------- Financeiro ----------------
export async function gerarFaturas(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...FINANCEIRO);
  const supabase = await supabaseServidor();
  const comp = txt(d, 'competencia');
  const { data, error } = await supabase.rpc('isg_gerar_faturas', { p_competencia: `${comp}-01` });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/financeiro');
  return data ? { ok: `${data} fatura(s) gerada(s).` } : { ok: 'Nenhuma fatura nova: todos os contratos já têm fatura neste mês.' };
}

export async function itemFatura(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...FINANCEIRO);
  const supabase = await supabaseServidor();
  const valor = Number(txt(d, 'valor').replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(valor)) return { erro: 'Valor inválido.' };
  const id = txt(d, 'fatura');
  const { error } = await supabase.rpc('isg_fatura_item', { p_fatura: id, p_descricao: txt(d, 'descricao'), p_valor: valor, p_quantidade: Number(txt(d, 'quantidade') || 1) });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/financeiro/${id}`);
  return { ok: 'Item incluído.' };
}

export async function statusFatura(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...FINANCEIRO);
  const supabase = await supabaseServidor();
  const id = txt(d, 'fatura');
  const { error } = await supabase.rpc('isg_fatura_status', { p_fatura: id, p_status: txt(d, 'status'), p_data: nul(txt(d, 'data')) });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/financeiro');
  revalidatePath(`/financeiro/${id}`);
  return { ok: 'Situação atualizada.' };
}
