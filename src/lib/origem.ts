import 'server-only';
import { headers } from 'next/headers';

/** Endereço público do sistema, para montar links enviados por WhatsApp. */
export async function origem() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const h = await headers();
  return `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
}
