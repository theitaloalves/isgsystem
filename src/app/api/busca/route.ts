import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase/server';
import { soDigitos } from '@/lib/mascaras';

type Resultado = { grupo: string; rotulo: string; detalhe?: string; href: string };

// Busca de empresas, funcionários e OS para a barra de pesquisa. As regras de acesso do banco valem aqui.
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json([]);
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json([], { status: 401 });
  const dig = soDigitos(q);
  const termo = `%${q.replace(/[%_,()]/g, ' ')}%`;
  const numOS = /^(os\s*)?(\d{1,7})$/i.exec(q)?.[2];
  const [emp, trab, os] = await Promise.all([
    supabase.from('organizacoes').select('id, nome, nome_fantasia, status_conta').eq('tipo', 'cliente')
      .or(dig.length >= 4 ? `cnpj.like.%${dig}%` : `nome.ilike.${termo},nome_fantasia.ilike.${termo}`).limit(6),
    supabase.from('trabalhadores').select('id, nome, cliente_id, status, cliente:organizacoes!trabalhadores_cliente_id_fkey(nome, nome_fantasia)')
      .or(dig.length >= 4 ? `cpf.like.%${dig}%` : `nome.ilike.${termo}`).limit(8),
    numOS ? supabase.from('ordens_servico').select('id, numero, aso_tipo, titulo, cliente:organizacoes!ordens_servico_cliente_id_fkey(nome, nome_fantasia), trabalhador:trabalhadores(nome)').eq('numero', Number(numOS)).limit(1)
      : Promise.resolve({ data: [] })
  ]);
  const r: Resultado[] = [];
  for (const o of (os.data ?? []) as unknown as { id: string; numero: number; aso_tipo: string | null; titulo: string | null; cliente: { nome: string; nome_fantasia: string | null } | null; trabalhador: { nome: string } | null }[]) {
    r.push({ grupo: 'Ordens de serviço', rotulo: `OS ${o.numero} · ${o.titulo ?? `ASO ${o.aso_tipo?.toLowerCase() ?? ''}`}`, detalhe: [o.trabalhador?.nome, o.cliente?.nome_fantasia || o.cliente?.nome].filter(Boolean).join(' · '), href: `/isg/os/${o.id}` });
  }
  for (const e of emp.data ?? []) {
    r.push({ grupo: 'Empresas', rotulo: e.nome_fantasia || e.nome, detalhe: e.status_conta === 'cliente' ? 'Cliente' : 'Lead ou cadastro', href: e.status_conta === 'cliente' ? `/empresas/${e.id}` : `/cadastro/empresas/${e.id}` });
  }
  for (const t of (trab.data ?? []) as unknown as { id: string; nome: string; cliente_id: string; status: string; cliente: { nome: string; nome_fantasia: string | null } | null }[]) {
    r.push({ grupo: 'Funcionários', rotulo: t.nome, detalhe: `${t.cliente?.nome_fantasia || t.cliente?.nome || ''}${t.status === 'desligado' ? ' · desligado' : ''}`,
      href: `/empresas/${t.cliente_id}?aba=funcionarios&q=${encodeURIComponent(t.nome)}${t.status === 'desligado' ? '&v=desligados' : ''}` });
  }
  return NextResponse.json(r);
}
