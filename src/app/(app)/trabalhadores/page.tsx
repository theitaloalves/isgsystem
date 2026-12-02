import { redirect } from 'next/navigation';

// Os funcionários agora ficam dentro de cada empresa.
export default async function Trabalhadores({ searchParams }: { searchParams: Promise<{ cliente?: string; v?: string }> }) {
  const { cliente, v } = await searchParams;
  redirect(cliente ? `/empresas/${cliente}?aba=funcionarios${v ? `&v=${v}` : ''}` : '/empresas');
}
