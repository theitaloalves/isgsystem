import { INICIO, INTERNO, sessao, NOME_PAPEL, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { atalhosDo, NAV, type Grupo } from '@/lib/navegacao';
import { hoje } from '@/lib/formato';
import { sair } from '@/app/login/actions';
import { trocarPapel } from './acoes-comuns';
import { Moldura } from '@/components/Moldura';

type Contagens = Record<string, { n: number; critico?: boolean }>;

function iniciais(nome: string) {
  const partes = nome.replace(/@.*/, '').split(/[\s._-]+/).filter((p) => p.length > 2 || /^[A-ZÀ-Ú]/.test(p));
  const ii = partes.slice(0, 2).map((p) => p[0]).join('');
  return (ii.length > 1 ? ii : nome.replace(/[^A-Za-zÀ-ú]/g, '').slice(0, 2)).toUpperCase() || 'IS';
}

/** Números do menu da operação: o que está esperando a ISG. */
async function contagensOperacao(): Promise<Contagens> {
  const supabase = await supabaseServidor();
  const [{ data: tarefas }, { data: oss }, { count: esocial }, { count: rejeitados }] = await Promise.all([
    supabase.from('tarefas').select('grupo, cliente_id').eq('feito', false),
    supabase.from('ordens_servico').select('prazo').in('status', ['nova', 'agendada', 'devolvida']),
    supabase.from('eventos_esocial').select('id', { count: 'exact', head: true }).in('status', ['conferido', 'rejeitado']),
    supabase.from('eventos_esocial').select('id', { count: 'exact', head: true }).eq('status', 'rejeitado')
  ]);
  const por = (g: string) => (tarefas ?? []).filter((t) => t.grupo === g).length;
  const atrasadas = (oss ?? []).filter((o) => o.prazo < hoje()).length;
  const urgente = por('urgente');
  const porCliente: Contagens = {};
  for (const t of tarefas ?? []) {
    if (!t.cliente_id) continue;
    const k = `emp:${t.cliente_id}`;
    porCliente[k] = { n: (porCliente[k]?.n ?? 0) + 1, critico: porCliente[k]?.critico || t.grupo === 'urgente' };
  }
  return {
    ...porCliente,
    fila: { n: (tarefas?.length ?? 0) + atrasadas, critico: urgente + atrasadas > 0 },
    urgente: { n: urgente, critico: true }, conferir: { n: por('conferir') }, atribuir: { n: por('atribuir') },
    terceiros: { n: oss?.length ?? 0, critico: atrasadas > 0 },
    esocial: { n: esocial ?? 0, critico: (rejeitados ?? 0) > 0 }
  };
}

/** Coloca as empresas clientes como submenu de "Empresas". */
async function comEmpresas(grupos: Grupo[]): Promise<Grupo[]> {
  if (!grupos.some((g) => g.itens.some((i) => i.href === '/empresas'))) return grupos;
  const supabase = await supabaseServidor();
  const { data } = await supabase.from('organizacoes').select('id, nome, nome_fantasia').eq('tipo', 'cliente').eq('status_conta', 'cliente').order('nome').limit(40);
  const subs = [{ href: '/empresas', rotulo: 'Todas as empresas' }, ...(data ?? []).map((o) => ({ href: `/empresas/${o.id}`, rotulo: o.nome_fantasia || o.nome, contagem: `emp:${o.id}` }))];
  return grupos.map((g) => ({ ...g, itens: g.itens.map((i) => (i.href === '/empresas' ? { ...i, subs } : i)) }));
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await sessao();
  const chave = `${s.ativo.papel}:${s.ativo.organizacao_id}`;
  const contagens = OPERACAO.includes(s.ativo.papel) ? await contagensOperacao() : {};
  const espaco: [string, string] = s.ativo.organizacao_tipo === 'isg'
    ? ['Operação ISG', NOME_PAPEL[s.ativo.papel].replace('ISG · ', 'Acesso: ')]
    : [s.ativo.organizacao_nome, NOME_PAPEL[s.ativo.papel]];

  const trocar = s.vinculos.length > 1 ? (
    <form action={trocarPapel} className="role">
      <label className="sr" htmlFor="papel">Acessar como</label>
      <select id="papel" name="papel" defaultValue={chave}>
        {s.vinculos.map((v) => (
          <option key={`${v.papel}:${v.organizacao_id}`} value={`${v.papel}:${v.organizacao_id}`}>
            {NOME_PAPEL[v.papel]} · {v.organizacao_nome}
          </option>
        ))}
      </select>
      <button className="btn sm" type="submit">Trocar</button>
    </form>
  ) : undefined;

  return (
    <Moldura inicio={INICIO[s.ativo.papel]} atalhos={atalhosDo(s.ativo.papel)} buscarDados={INTERNO.includes(s.ativo.papel)} grupos={await comEmpresas(NAV[s.ativo.papel])} contagens={contagens} espaco={espaco} usuario={s.nome} papel={NOME_PAPEL[s.ativo.papel]}
      iniciais={iniciais(s.nome)} trocar={trocar}
      sair={<form action={sair}><button className="link" type="submit">Sair da conta</button></form>}>
      {children}
    </Moldura>
  );
}
