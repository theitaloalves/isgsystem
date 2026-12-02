import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase/server';
import { soDigitos } from '@/lib/mascaras';

// Avisa, enquanto a pessoa digita, se o CPF já está cadastrado naquele cliente. As regras de acesso do banco valem aqui.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const cliente = u.searchParams.get('cliente') ?? '';
  const cpf = soDigitos(u.searchParams.get('cpf') ?? '');
  if (cpf.length !== 11 || !cliente) return NextResponse.json({ existe: false });
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ existe: false }, { status: 401 });
  const { data } = await supabase.from('trabalhadores').select('nome, status').eq('cliente_id', cliente).eq('cpf', cpf).maybeSingle();
  return NextResponse.json(data ? { existe: true, nome: data.nome, status: data.status } : { existe: false });
}
