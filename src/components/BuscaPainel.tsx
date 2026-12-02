'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Atalho, Grupo } from '@/lib/navegacao';
import { Icone } from './Icone';

type Item = { grupo: string; rotulo: string; detalhe?: string; href: string; palavras?: string };
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function pontuar(i: Item, termos: string[]) {
  const alvo = norm(`${i.rotulo} ${i.detalhe ?? ''} ${i.palavras ?? ''}`);
  const rot = norm(i.rotulo);
  if (!termos.every((t) => alvo.includes(t))) return -1;
  return termos.reduce((p, t) => p + (rot.startsWith(t) ? 6 : rot.includes(t) ? 3 : 1), 0);
}

/** Barra de pesquisa do painel: telas, ações, empresas, funcionários e OS. Atalho: Ctrl+K ou "/". */
export function BuscaPainel({ grupos, atalhos, buscarDados }: { grupos: Grupo[]; atalhos: Atalho[]; buscarDados: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [aberto, setAberto] = useState(false);
  const [sel, setSel] = useState(0);
  const [remotos, setRemotos] = useState<Item[]>([]);
  const [buscando, setBuscando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const caixa = useRef<HTMLDivElement>(null);

  const locais = useMemo<Item[]>(() => {
    const vistos = new Set<string>();
    const out: Item[] = [];
    const add = (i: Item) => { const k = `${i.href}|${i.rotulo}`; if (!vistos.has(k)) { vistos.add(k); out.push(i); } };
    for (const g of grupos) for (const it of g.itens) {
      add({ grupo: 'Telas', rotulo: it.rotulo, detalhe: g.titulo, href: it.href });
      for (const s of it.subs ?? []) if (s.href !== it.href) add({ grupo: it.href === '/empresas' ? 'Empresas' : 'Telas', rotulo: it.href === '/empresas' ? s.rotulo : `${it.rotulo} › ${s.rotulo}`, detalhe: it.href === '/empresas' ? 'Cliente' : g.titulo, href: s.href });
    }
    for (const a of atalhos) add({ grupo: a.grupo, rotulo: a.rotulo, href: a.href, palavras: a.palavras });
    return out;
  }, [grupos, atalhos]);

  const termos = norm(q).split(/\s+/).filter(Boolean);
  const achados = termos.length
    ? locais.map((i) => ({ i, p: pontuar(i, termos) })).filter((x) => x.p >= 0).sort((a, b) => b.p - a.p).map((x) => x.i).slice(0, 8)
    : locais.filter((i) => i.grupo === 'Ações').slice(0, 6);
  const lista = [...achados, ...remotos.filter((r) => !achados.some((a) => a.href === r.href))];

  useEffect(() => {
    if (!buscarDados || q.trim().length < 2) { setRemotos([]); return; }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setBuscando(true);
      try { setRemotos(await (await fetch(`/api/busca?q=${encodeURIComponent(q.trim())}`, { signal: ctl.signal })).json()); } catch { /* digitando */ }
      setBuscando(false);
    }, 220);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, buscarDados]);

  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const digitando = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? '');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !digitando)) { e.preventDefault(); input.current?.focus(); setAberto(true); }
    };
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    window.addEventListener('keydown', tecla); document.addEventListener('mousedown', fora);
    return () => { window.removeEventListener('keydown', tecla); document.removeEventListener('mousedown', fora); };
  }, []);

  function ir(i: Item) { setAberto(false); setQ(''); input.current?.blur(); router.push(i.href); }

  let ultimoGrupo = '';
  return (
    <div className="busca" ref={caixa}>
      <Icone nome="search" pequeno />
      <input ref={input} type="search" value={q} placeholder="Buscar telas, ações, empresas, funcionários ou OS…" aria-label="Buscar no painel"
        role="combobox" aria-expanded={aberto} aria-controls="busca-res" aria-autocomplete="list" autoComplete="off"
        onFocus={() => setAberto(true)} onChange={(e) => { setQ(e.currentTarget.value); setAberto(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, lista.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
          else if (e.key === 'Enter' && lista[sel]) { e.preventDefault(); ir(lista[sel]); }
          else if (e.key === 'Escape') { setAberto(false); e.currentTarget.blur(); }
        }} />
      <kbd className="atalho" aria-hidden="true">Ctrl K</kbd>
      {aberto && (
        <div className="busca-res" id="busca-res" role="listbox">
          {!termos.length && <p className="busca-dica">Digite o que você quer fazer: &quot;admitir&quot;, &quot;fatura&quot;, &quot;PGR&quot;, o nome de uma empresa, de um funcionário ou o número de uma OS.</p>}
          {lista.map((i, n) => {
            const cab = i.grupo !== ultimoGrupo ? (ultimoGrupo = i.grupo) : null;
            return (
              <div key={`${i.href}|${i.rotulo}`}>
                {cab && <p className="busca-grupo">{cab}</p>}
                <button type="button" role="option" aria-selected={n === sel} className={`busca-item ${n === sel ? 'on' : ''}`}
                  onMouseEnter={() => setSel(n)} onMouseDown={(e) => e.preventDefault()} onClick={() => ir(i)}>
                  <span>{i.rotulo}</span>{i.detalhe && <small>{i.detalhe}</small>}
                </button>
              </div>
            );
          })}
          {termos.length > 0 && !lista.length && <p className="busca-dica">{buscando ? 'Buscando…' : 'Nada encontrado. Tente outra palavra.'}</p>}
        </div>
      )}
    </div>
  );
}
