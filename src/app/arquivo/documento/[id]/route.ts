import { NextResponse } from 'next/server';
import { sessao } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Arquivo privado: o banco confirma quem pode baixar, e o link gerado vale 2 minutos.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await sessao();
  const { id } = await params;
  const supabase = await supabaseServidor();
  const { data: caminho } = await supabase.rpc('pode_baixar_documento', { p_doc: id });
  if (!caminho) return new NextResponse('Documento não encontrado', { status: 404 });
  await supabase.rpc('registrar_acesso', { p_tabela: 'documentos', p_id: id, p_detalhe: { tela: 'download' } });
  const { data } = await supabaseAdmin().storage.from('documentos').createSignedUrl(caminho as string, 120);
  if (!data?.signedUrl) return new NextResponse('Arquivo indisponível', { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
