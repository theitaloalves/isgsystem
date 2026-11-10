'use server';

import { revalidatePath } from 'next/cache';
import { COMERCIAL, exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { mensagemErro } from '@/lib/formato';
import type { EstadoAcao } from '@/components/AcaoForm';

const txt = (d: FormData, k: string) => String(d.get(k) ?? '').trim();
const nul = (v: string) => (v === '' ? null : v);
const digitos = (v: string) => v.replace(/\D/g, '');

export async function salvarEmpresa(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...COMERCIAL);
  const supabase = await supabaseServidor();
  const id = txt(d, 'id');
  const doc = digitos(txt(d, 'cnpj'));
  if (doc && doc.length !== 14) return { erro: 'CNPJ precisa ter 14 números.' };
  let grupo = nul(txt(d, 'grupo'));
  const novoGrupo = txt(d, 'novo_grupo');
  if (novoGrupo) {
    const { data, error } = await supabase.from('grupos_economicos').insert({ nome: novoGrupo, decisao: txt(d, 'decisao') || 'centralizada' }).select('id').single();
    if (error) return { erro: mensagemErro(error) };
    grupo = data.id;
  }
  const grau = txt(d, 'grau_risco');
  const { error } = await supabase.from('organizacoes').update({
    nome: txt(d, 'nome'), nome_fantasia: nul(txt(d, 'nome_fantasia')), cnpj: nul(doc), segmento: nul(txt(d, 'segmento')),
    municipio: nul(txt(d, 'municipio')), uf: nul(txt(d, 'uf').toUpperCase()), origem: nul(txt(d, 'origem')),
    cnae: nul(txt(d, 'cnae')), cnae_fonte: nul(txt(d, 'cnae_fonte')), cnae_confirmado: d.get('cnae_confirmado') === 'on',
    grau_risco: grau ? Number(grau) : null, grau_fonte: nul(txt(d, 'grau_fonte')), grau_confirmado: d.get('grau_confirmado') === 'on',
    grupo_id: grupo, atualizado_em: new Date().toISOString()
  }).eq('id', id);
  if (error) return { erro: error.code === '23505' ? 'Já existe outra empresa com este CNPJ.' : mensagemErro(error) };
  revalidatePath(`/cadastro/empresas/${id}`);
  return { ok: 'Cadastro salvo.' };
}

export async function salvarUnidade(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...COMERCIAL);
  const supabase = await supabaseServidor();
  const empresa = txt(d, 'empresa');
  const id = txt(d, 'id');
  const trab = txt(d, 'trabalhadores');
  const doc = digitos(txt(d, 'cnpj'));
  if (doc && doc.length !== 14) return { erro: 'CNPJ da unidade precisa ter 14 números.' };
  const reg = {
    cliente_id: empresa, nome: txt(d, 'nome'), endereco: nul(txt(d, 'endereco')), cnpj: nul(doc), municipio: nul(txt(d, 'municipio')),
    trabalhadores: trab ? Number(trab) : null, trabalhadores_data_ref: trab ? (nul(txt(d, 'data_ref')) ?? new Date().toISOString().slice(0, 10)) : null,
    trabalhadores_fonte: nul(txt(d, 'fonte')), trabalhadores_confirmado: d.get('confirmado') === 'on',
    setores: nul(txt(d, 'setores')), turnos: nul(txt(d, 'turnos')), condicoes_acesso: nul(txt(d, 'acesso'))
  };
  if (!reg.nome) return { erro: 'Dê um nome à unidade.' };
  const { error } = id ? await supabase.from('unidades').update(reg).eq('id', id) : await supabase.from('unidades').insert(reg);
  if (error) return { erro: mensagemErro(error) };
  revalidatePath(`/cadastro/empresas/${empresa}`);
  return { ok: id ? 'Unidade atualizada.' : 'Unidade cadastrada.' };
}

export async function salvarContato(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...COMERCIAL);
  const supabase = await supabaseServidor();
  const empresa = txt(d, 'empresa');
  const papeis = d.getAll('papeis').map(String);
  if (!txt(d, 'nome')) return { erro: 'Informe o nome do contato.' };
  if (!papeis.length) return { erro: 'Marque ao menos um papel.' };
  const lgpd = d.get('lgpd') === 'on';
  const { data: c, error } = await supabase.from('contatos').insert({
    nome: txt(d, 'nome'), cargo: nul(txt(d, 'cargo')), email: nul(txt(d, 'email')), telefone: nul(txt(d, 'telefone')),
    canal_preferido: nul(txt(d, 'canal')), consentimento_lgpd: lgpd, consentimento_em: lgpd ? new Date().toISOString() : null
  }).select('id').single();
  if (error) return { erro: mensagemErro(error) };
  const unidade = nul(txt(d, 'unidade'));
  const { error: e2 } = await supabase.from('contato_vinculos').insert(papeis.map((p) => ({ contato_id: c.id, organizacao_id: empresa, unidade_id: unidade, papel: p })));
  if (e2) return { erro: mensagemErro(e2) };
  revalidatePath(`/cadastro/empresas/${empresa}`);
  return { ok: 'Contato cadastrado.' };
}

export async function salvarFornecedor(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...COMERCIAL, ...OPERACAO);
  const supabase = await supabaseServidor();
  const doc = digitos(txt(d, 'cnpj'));
  if (doc.length !== 14) return { erro: 'Cada CNPJ do fornecedor tem registro próprio: informe os 14 números.' };
  const lista = (k: string) => txt(d, k).split(',').map((x) => x.trim()).filter(Boolean);
  const { error } = await supabase.from('organizacoes').insert({
    tipo: 'fornecedor', nome: txt(d, 'nome'), cnpj: doc, municipio: nul(txt(d, 'municipio')), uf: nul(txt(d, 'uf').toUpperCase()),
    servicos: lista('servicos'), regioes: lista('regioes'), prazos_acordados: nul(txt(d, 'prazos')), contrato_situacao: nul(txt(d, 'situacao'))
  });
  if (error) return { erro: error.code === '23505' ? 'Este CNPJ já está cadastrado.' : mensagemErro(error) };
  revalidatePath('/cadastro/fornecedores');
  return { ok: 'Fornecedor cadastrado.' };
}

export async function atribuirCliente(_: EstadoAcao, d: FormData): Promise<EstadoAcao> {
  await exigir(...OPERACAO);
  const supabase = await supabaseServidor();
  const { error } = await supabase.from('atribuicoes').upsert({ fornecedor_id: txt(d, 'fornecedor'), cliente_id: txt(d, 'cliente'), ativo: true });
  if (error) return { erro: mensagemErro(error) };
  revalidatePath('/cadastro/fornecedores');
  return { ok: 'Cliente atribuído ao fornecedor.' };
}
