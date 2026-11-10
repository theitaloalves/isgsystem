import 'server-only';
import { createClient } from '@supabase/supabase-js';

/**
 * Cliente com a chave de serviço (ignora as regras do banco).
 * Use apenas para armazenamento de arquivos, depois de conferir a permissão
 * do usuário com uma função do banco. Nunca para ler ou gravar dados de negócio.
 */
export function supabaseAdmin() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chave, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
