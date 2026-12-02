import Link from 'next/link';
import { exigir, OPERACAO } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cpf, diasEntre, hoje, somarDias } from '@/lib/formato';
import { Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { desligar, pedirExame } from '../operacao-acoes';

export const metadata = { title: 'Trabalhadores e exames' };

type T = {
  id: string; cliente_id: string; nome: string; cpf: string; status: string; funcao_nome: string | null; unidade_nome: string | null;
  ultimo_aso_data: string | null; ultimo_aso_tipo: string | null; proximo_aso: string | null; pedido_aberto?: boolean;
};
const STATUS: Record<string, [string, 'ok' | 'warn' | 'bad' | 'muted' | 'info']> = {
  ativo: ['Ativo', 'ok'], admissao: ['Em admissão', 'info'], afastado: ['Afastado', 'warn'], desligado: ['Desligado', 'muted']
};

export default async function Trabalhadores({ searchParams }: { searchParams: Promise<{ v?: string; cliente?: string; q?: string; ok?: string }> }) {
  await exigir(...OPERACAO);
  const { v = 'todos', cliente, q } = await searchParams;
  const d = hoje();
  const supabase = await supabaseServidor();
  const { data: clientes } = await supabase.from('organizacoes').select('id, nome, nome_fantasia').eq('tipo', 'cliente').eq('status_conta', 'cliente').order('nome');
  const nomeCli = new Map((clientes ?? []).map((c) => [c.id, c.nome_fantasia || c.nome]));

  const fonte = v === 'todos' ? 'vw_trabalhadores' : 'vw_vencimentos';
  let consulta = supabase.from(fonte).select(v === 'todos'
    ? 'id, cliente_id, nome, cpf, status, funcao_nome, unidade_nome, ultimo_aso_data, ultimo_aso_tipo, proximo_aso'
    : 'id, cliente_id, nome, cpf, status, funcao_nome, unidade_nome, ultimo_aso_data, ultimo_aso_tipo, proximo_aso, pedido_aberto');
  if (cliente) consulta = consulta.eq('cliente_id', cliente);
  if (q) consulta = /\d{3}/.test(q) ? consulta.like('cpf', `%${q.replace(/\D/g, '')}%`) : consulta.ilike('nome', `%${q}%`);
  if (v === 'vencendo') consulta = consulta.lte('proximo_aso', somarDias(d, 60)).order('proximo_aso');
  else if (v === 'sem_aso') consulta = consulta.is('proximo_aso', null).order('nome');
  else consulta = consulta.order('nome');
  const { data } = await consulta.limit(500);
  const lista = (data ?? []) as unknown as T[];
  const marcaveis = lista.filter((t) => !t.pedido_aberto);

  const aba = (chave: string, rotulo: string) => (
    <Link className={`chip ${v === chave ? 'on' : ''}`} href={`/trabalhadores?v=${chave}${cliente ? `&cliente=${cliente}` : ''}`}>{rotulo}</Link>
  );
  const prox = (t: T) => {
    if (!t.proximo_aso) return <span className="faint">Sem ASO registrado</span>;
    const dias = diasEntre(d, t.proximo_aso);
    return <span className={dias < 0 ? 'c-bad' : dias <= 30 ? 'c-warn' : undefined}>{br(t.proximo_aso)}{dias < 0 ? ` · vencido há ${-dias} dia(s)` : dias <= 60 ? ` · em ${dias} dia(s)` : ''}</span>;
  };

  const tabela = (marcar: boolean) => (
    <div className="tbl-wrap"><table>
      <thead><tr>{marcar && <th aria-label="Marcar"></th>}<th>Funcionário</th><th>Cliente</th><th>Função</th><th>Último ASO</th><th>Próximo periódico</th>{!marcar && <th></th>}</tr></thead>
      <tbody>
        {lista.map((t) => (
          <tr key={t.id}>
            {marcar && <td>{t.pedido_aberto ? <Pill tom="info">Pedido aberto</Pill> : <input type="checkbox" name="trabalhador" value={t.id} defaultChecked={!!t.proximo_aso && t.proximo_aso <= somarDias(d, 30)} aria-label={`Marcar ${t.nome}`} style={{ width: 16, minHeight: 16 }} />}</td>}
            <td><b>{t.nome}</b><br /><span className="mono faint">{cpf(t.cpf)}</span> {v === 'todos' && <Pill tom={STATUS[t.status]?.[1] ?? 'muted'}>{STATUS[t.status]?.[0] ?? t.status}</Pill>}</td>
            <td className="small">{nomeCli.get(t.cliente_id) ?? ''}{t.unidade_nome ? <><br /><span className="faint">{t.unidade_nome}</span></> : null}</td>
            <td className="small">{t.funcao_nome ?? '—'}</td>
            <td className="small">{t.ultimo_aso_data ? `${br(t.ultimo_aso_data)} · ${t.ultimo_aso_tipo}` : '—'}</td>
            <td className="small">{t.status === 'ativo' ? prox(t) : '—'}</td>
            {!marcar && (
              <td>{['ativo', 'afastado'].includes(t.status) && (
                <details><summary className="btn sm ghost">Desligar</summary>
                  <AcaoForm action={desligar} className="sec" >
                    <input type="hidden" name="trabalhador" value={t.id} />
                    <label className="field"><span>Último dia</span><input type="date" name="data" required defaultValue={d} /></label>
                    <label className="field"><span>Motivo</span><input name="motivo" placeholder="Opcional" /></label>
                    <Enviar className="btn sm danger">Pedir desligamento</Enviar>
                  </AcaoForm>
                </details>
              )}</td>
            )}
          </tr>
        ))}
        {!lista.length && <tr><td colSpan={7} className="empty">Ninguém aqui com esses filtros.</td></tr>}
      </tbody>
    </table></div>
  );

  return (
    <div className="wrap">
      <div className="head">
        <div><p className="eb">Operação</p><h1>Trabalhadores e exames</h1>
          <p>Todos os funcionários dos clientes. Em "Vencendo", marque quem precisa de periódico e gere os pedidos de uma vez.</p></div>
        <Link className="btn pri" href="/isg/admitir">Lançar admissão</Link>
      </div>
      <div className="filtros">
        <div className="chips">{aba('todos', 'Todos')}{aba('vencendo', 'Periódico vencendo (60 dias)')}{aba('sem_aso', 'Ativos sem ASO')}</div>
        <form method="get" className="filtros" style={{ marginLeft: 'auto' }}>
          <input type="hidden" name="v" value={v} />
          <select name="cliente" defaultValue={cliente ?? ''} aria-label="Cliente"><option value="">Todos os clientes</option>
            {(clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome_fantasia || c.nome}</option>)}</select>
          <input type="search" name="q" defaultValue={q ?? ''} placeholder="Nome ou CPF" aria-label="Buscar" />
          <button className="btn" type="submit">Filtrar</button>
        </form>
      </div>
      <section className="card">
        {v === 'todos' ? tabela(false) : (
          <AcaoForm action={pedirExame}>
            <input type="hidden" name="tipo" value="periodico" />
            {tabela(true)}
            {!!marcaveis.length && <div className="pad actions" style={{ justifyContent: 'space-between' }}>
              <span className="small muted">Já vêm marcados os que vencem em até 30 dias.</span>
              <Enviar>Pedir periódico dos marcados</Enviar></div>}
          </AcaoForm>
        )}
      </section>
      {lista.length === 500 && <p className="small muted">Mostrando os primeiros 500. Use o filtro de cliente ou a busca.</p>}
    </div>
  );
}
