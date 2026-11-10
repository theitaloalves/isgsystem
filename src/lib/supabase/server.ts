import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient as createBareClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Cliente com a sessão do usuário: todas as consultas passam pelas regras (RLS) do banco. */
export async function supabaseServidor() {
  const store = await cookies();
  return createServerClient(URL, ANON, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // chamado de um Server Component: o middleware renova a sessão
        }
      }
    }
  });
}

/** Cliente anônimo, sem cookies: usado só pelo link do funcionário. */
export function supabaseAnonimo() {
  return createBareClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
}
