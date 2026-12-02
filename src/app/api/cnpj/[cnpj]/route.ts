import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase/server';
import { cnpjValido, mascaraCEP } from '@/lib/mascaras';
import { grauPorCnae } from '@/lib/nr4';

type Dados = { razao: string; fantasia: string | null; cnae: string | null; cnae_desc: string | null; municipio: string | null; uf: string | null; cep: string | null; endereco: string | null; situacao: string | null };

const titulo = (s?: string | null) => (s ? s.toLowerCase().replace(/(^|\s|\/|-)(\p{L})/gu, (m) => m.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, (m) => m.toLowerCase()) : null);
const cnaeFmt = (c?: string | number | null) => { const d = String(c ?? '').replace(/\D/g, '').padStart(7, '0'); return d.length === 7 && d !== '0000000' ? `${d.slice(0, 4)}-${d[4]}/${d.slice(5)}` : null; };

async function comTempo(url: string) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
  try { return await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json' }, next: { revalidate: 86400 } }); } finally { clearTimeout(t); }
}

async function brasilApi(d: string): Promise<Dados | null> {
  const r = await comTempo(`https://brasilapi.com.br/api/cnpj/v1/${d}`);
  if (!r.ok) return null;
  const j = await r.json();
  return {
    razao: j.razao_social, fantasia: j.nome_fantasia || null, cnae: cnaeFmt(j.cnae_fiscal), cnae_desc: j.cnae_fiscal_descricao ?? null,
    municipio: titulo(j.municipio), uf: j.uf ?? null, cep: j.cep ? mascaraCEP(String(j.cep)) : null,
    endereco: [titulo([j.descricao_tipo_de_logradouro, j.logradouro].filter(Boolean).join(' ')), j.numero, titulo(j.complemento), titulo(j.bairro)].filter(Boolean).join(', ') || null,
    situacao: j.descricao_situacao_cadastral ?? null
  };
}
async function cnpjWs(d: string): Promise<Dados | null> {
  const r = await comTempo(`https://publica.cnpj.ws/cnpj/${d}`);
  if (!r.ok) return null;
  const j = await r.json(); const e = j.estabelecimento ?? {};
  return {
    razao: j.razao_social, fantasia: e.nome_fantasia || null, cnae: cnaeFmt(e.atividade_principal?.subclasse ?? e.atividade_principal?.id), cnae_desc: e.atividade_principal?.descricao ?? null,
    municipio: e.cidade?.nome ?? null, uf: e.estado?.sigla ?? null, cep: e.cep ? mascaraCEP(e.cep) : null,
    endereco: [titulo([e.tipo_logradouro, e.logradouro].filter(Boolean).join(' ')), e.numero, titulo(e.complemento), titulo(e.bairro)].filter(Boolean).join(', ') || null,
    situacao: e.situacao_cadastral ?? null
  };
}

// Consulta pública de CNPJ (dados abertos da Receita) para preencher cadastros. Só para quem está logado.
export async function GET(_: Request, { params }: { params: Promise<{ cnpj: string }> }) {
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erro: 'Entre no sistema para buscar.' }, { status: 401 });
  const d = (await params).cnpj.replace(/\D/g, '');
  if (!cnpjValido(d)) return NextResponse.json({ erro: 'CNPJ inválido.' }, { status: 400 });
  let dados: Dados | null = null;
  for (const fonte of [brasilApi, cnpjWs]) {
    try { dados = await fonte(d); } catch { dados = null; }
    if (dados?.razao) break;
  }
  if (!dados?.razao) return NextResponse.json({ erro: 'Não achei esse CNPJ na Receita agora. Preencha à mão.' }, { status: 404 });
  return NextResponse.json({ ...dados, grau: grauPorCnae(dados.cnae) });
}
