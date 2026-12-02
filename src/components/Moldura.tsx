'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import type { Atalho, Grupo, Item } from '@/lib/navegacao';
import { BuscaPainel } from './BuscaPainel';
import { TITULOS_EXTRA } from '@/lib/navegacao';
import { Icone } from './Icone';

type Contagens = Record<string, { n: number; critico?: boolean }>;

function caminhoDe(href: string) { return href.split('?')[0]; }
function bate(path: string, href: string) { const h = caminhoDe(href); return path === h || path.startsWith(h + '/'); }

/** Item do menu cujo caminho mais se parece com a página atual. */
function itemAtivo(grupos: Grupo[], path: string): Item | undefined {
  return grupos.flatMap((g) => g.itens).filter((i) => bate(path, i.href) || i.subs?.some((s) => bate(path, s.href)))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

function Contador({ c }: { c?: { n: number; critico?: boolean } }) {
  if (!c?.n) return null;
  return <span className={`ct ${c.critico ? 'crit' : ''}`}>{c.n}</span>;
}

export function Moldura({ grupos, contagens, espaco, usuario, papel, iniciais, trocar, sair, children, inicio = '/', atalhos = [], buscarDados = false }: {
  inicio?: string; atalhos?: Atalho[]; buscarDados?: boolean; grupos: Grupo[]; contagens: Contagens; espaco: [string, string]; usuario: string; papel: string; iniciais: string;
  trocar?: ReactNode; sair: ReactNode; children: ReactNode;
}) {
  const path = usePathname();
  const busca = useSearchParams();
  const ativo = itemAtivo(grupos, path);
  const [menu, setMenu] = useState(false);
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const [fechados, setFechados] = useState<Record<string, boolean>>({});

  useEffect(() => { setMenu(false); }, [path, busca]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const extra = TITULOS_EXTRA.find(([p]) => path.startsWith(p) && !grupos.some((g) => g.itens.some((i) => i.href === path)));
  const titulo = ativo && (path === caminhoDe(ativo.href) || ativo.subs?.some((s) => caminhoDe(s.href) === path))
    ? (ativo.subs?.find((s) => caminhoDe(s.href) === path && s.href !== ativo.href)?.rotulo ?? ativo.rotulo)
    : extra?.[1] ?? ativo?.rotulo ?? 'Plataforma ISG';
  const atual = path + (busca.toString() ? `?${busca.toString()}` : '');

  return (
    <div className={`app ${menu ? 'menu-aberto' : ''}`}>
      <header className="mtop">
        <button className="iconbtn" type="button" onClick={() => setMenu(!menu)} aria-label={menu ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menu}>
          <Icone nome={menu ? 'x' : 'menu'} />
        </button>
        <Link href={inicio} aria-label="Página inicial"><img className="brandm" src="/logo-isg.svg" alt="" width={34} height={26} /></Link>
        <b className="mtitle">{titulo}</b>
        <span className="avatar sm" aria-hidden="true">{iniciais}</span>
      </header>
      <div className="side-ov" onClick={() => setMenu(false)} aria-hidden="true" />

      <aside className="side" aria-label="Menu principal">
        <Link href={inicio} className="brand brand-link" aria-label="ISG Gestão de SST: ir para a página inicial"><img src="/logo-isg.svg" alt="" width={64} height={49} /><span>Gestão de SST</span></Link>
        <div className="who"><span className="sq"><Icone nome="bld" pequeno /></span><div><b>{espaco[0]}</b><small>{espaco[1]}</small></div></div>
        <nav className="navs">
          {grupos.map((g) => {
            const fechado = fechados[g.titulo] && !g.itens.includes(ativo!);
            return (
              <div key={g.titulo}>
                {grupos.length > 1
                  ? <button type="button" className="grp" aria-expanded={!fechado} onClick={() => setFechados({ ...fechados, [g.titulo]: !fechado })}>
                      <span>{g.titulo}</span><Icone nome={fechado ? 'right' : 'down2'} pequeno /></button>
                  : <div className="grp">{g.titulo}</div>}
                {!fechado && g.itens.map((i) => {
                  const on = i === ativo;
                  const aberto = !!i.subs?.length && (abertos[i.href] ?? on);
                  return (
                    <div key={i.href} className={`navi ${i.subs?.length ? 'has-sub' : ''}`}>
                      <Link href={i.href} className={`nav ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
                        <Icone nome={i.icone} /><span>{i.rotulo}</span><Contador c={i.contagem ? contagens[i.contagem] : undefined} />
                      </Link>
                      {!!i.subs?.length && (
                        <button type="button" className={`chev ${aberto ? 'open' : ''}`} aria-expanded={aberto}
                          aria-label={`${aberto ? 'Recolher' : 'Expandir'} ${i.rotulo}`} onClick={() => setAbertos({ ...abertos, [i.href]: !aberto })}>
                          <Icone nome="right" pequeno /></button>
                      )}
                      {aberto && (
                        <div className="subnav">
                          {i.subs!.map((s, _, todas) => {
                            const exata = todas.find((x) => x.href === atual);
                            const on = exata ? s === exata : !s.href.includes('?') && (path === s.href || (s.href !== i.href && path.startsWith(s.href + '/')));
                            return (
                            <Link key={s.href} href={s.href} className={`sub ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
                              <span>{s.rotulo}</span><Contador c={s.contagem ? contagens[s.contagem] : undefined} />
                            </Link>);
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <div className="sidefoot">{sair}<span>ISG Platform</span></div>
      </aside>

      <div className="main">
        <header className="top">
          <p className="bread">Plataforma ISG <span aria-hidden="true">&nbsp;/&nbsp;</span> <b>{titulo}</b></p>
          <BuscaPainel grupos={grupos} atalhos={atalhos} buscarDados={buscarDados} />
          <div className="topright">
            {trocar}
            <div className="profile"><span className="avatar" aria-hidden="true">{iniciais}</span>
              <div><b>{usuario}</b><small>{papel}</small></div></div>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
