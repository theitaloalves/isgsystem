'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Menu({ itens }: { itens: [string, string][] }) {
  const path = usePathname();
  const ativo = itens.map(([h]) => h).filter((h) => path === h || path.startsWith(h + '/')).sort((a, b) => b.length - a.length)[0];
  return (
    <>
      {itens.map(([href, rotulo]) => (
        <Link key={href} href={href} className={`nav ${href === ativo ? 'on' : ''}`} aria-current={href === ativo ? 'page' : undefined}>
          <span>{rotulo}</span>
        </Link>
      ))}
    </>
  );
}
