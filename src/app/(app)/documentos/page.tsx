import { redirect } from 'next/navigation';

// Os documentos agora ficam dentro de cada empresa.
export default async function Documentos({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { cliente } = await searchParams;
  redirect(cliente ? `/empresas/${cliente}?aba=documentos` : '/empresas');
}
