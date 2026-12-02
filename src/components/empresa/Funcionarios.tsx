import Link from 'next/link';
import { supabaseServidor } from '@/lib/supabase/server';
import { br, cpf, diasEntre, hoje, somarDias } from '@/lib/formato';
import { Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { desligar, pedirExame } from '@/app/(app)/operacao-acoes';

type T = {
  id: string; nome: string; cpf: string; status: string; funcao_nome: string | null; unidade_nome: string | null;
  ultimo_aso_data: string | null; ultimo_aso_tipo: string | null; proximo_aso: string | null; pedido_aberto?: boolean;
};
const STATUS: Record<string, [string, 'ok' | 'warn' | 'bad' | 'muted' | 'info']> = {
  ativo: ['Ativo', 'ok'], admissao: ['Em admissão', 'info'], afastado: ['Afastado', 'warn'], desligado: ['Desligado', 'muted']
};

/** Funcionários de UMA empresa, com vencimentos e ações. `base` é a URL da aba (para os filtros). */
export async function FuncionariosEmpresa({ cliente, v = 'todos', q, base, acoes = true, soPeriodicos = false }: { cliente: string; v?: string; q?: string; base: string; acoes?: boolean; soPeriodicos?: boolean }) {
  const d = hoje();
  const supabase = await supabaseServidor();
  const fonte = v === 'todos' || v === 'desligados' ? 'vw_trabalhadores' : 'vw_vencimentos';
  let consulta = supabase.from(fonte).select(fonte === 'vw_trabalhadores'
    ? 'id, nome, cpf, status, funcao_nome, unidade_nome, ultimo_aso_data, ultimo_aso_tipo, proximo_aso'
    : 'id, nome, cpf, status, funcao_nome, unidade_nome, ultimo_aso_data, ultimo_aso_tipo, proximo_aso, pedido_aberto').eq('cliente_id', cliente);
  if (q) consulta = /\d{3}/.test(q) ? consulta.like('cpf', `%${q.replace(/\D/g, '')}%`) : consulta.ilike('nome', `%${q}%`);
  if (v === 'vencendo') consulta = consulta.lte('proximo_aso', somarDias(d, 60)).order('proximo_aso');
  else if (v === 'sem_aso') consulta = consulta.is('proximo_aso', null).order('nome');
  else if (v === 'desligados') consulta = consulta.eq('status', 'desligado').order('nome');
  else consulta = consulta.neq('status', 'desligado').order('nome');
  const { data } = await consulta.limit(1000);
  const lista = (data ?? []) as unknown as T[];
  const marcar = v === 'vencendo' || v === 'sem_aso';
  const marcaveis = lista.filter((t) => !t.pedido_aberto);
  const sep = base.includes('?') ? '&' : '?';

  const prox = (t: T) => {
    if (!t.proximo_aso) return <span className="faint">Sem ASO registrado</span>;
    const dias = diasEntre(d, t.proximo_aso);
    return <span className={dias < 0 ? 'c-bad' : dias <= 30 ? 'c-warn' : undefined}>{br(t.proximo_aso)}{dias < 0 ? ` · vencido há ${-dias} dia(s)` : dias <= 60 ? ` · em ${dias} dia(s)` : ''}</span>;
  };
  const aba = (chave: string, rotulo: string) => <Link className={`chip ${v === chave ? 'on' : ''}`} href={`${base}${sep}v=${chave}`}>{rotulo}</Link>;

  const tabela = (
    <div className="tbl-wrap"><table>
      <thead><tr>{marcar && <th aria-label="Marcar"></th>}<th>Funcionário</th><th>Função e unidade</th><th>Último ASO</th><th>Próximo periódico</th>{!marcar && acoes && <th></th>}</tr></thead>
      <tbody>
        {lista.map((t) => (
          <tr key={t.id}>
            {marcar && <td>{t.pedido_aberto ? <Pill tom="info">Pedido aberto</Pill> : <input type="checkbox" name="trabalhador" value={t.id} defaultChecked={!t.proximo_aso || t.proximo_aso <= somarDias(d, 30)} aria-label={`Marcar ${t.nome}`} style={{ width: 16, minHeight: 16 }} />}</td>}
            <td><b>{t.nome}</b><br /><span className="mono faint">{cpf(t.cpf)}</span> {!marcar && <Pill tom={STATUS[t.status]?.[1] ?? 'muted'}>{STATUS[t.status]?.[0] ?? t.status}</Pill>}</td>
            <td className="small">{t.funcao_nome ?? '—'}{t.unidade_nome ? <><br /><span className="faint">{t.unidade_nome}</span></> : null}</td>
            <td className="small">{t.ultimo_aso_data ? `${br(t.ultimo_aso_data)} · ${t.ultimo_aso_tipo}` : '—'}</td>
            <td className="small">{t.status === 'ativo' ? prox(t) : '—'}</td>
            {!marcar && acoes && (
              <td>{['ativo', 'afastado'].includes(t.status) && (
                <details><summary className="btn sm ghost">Desligar</summary>
                  <AcaoForm action={desligar} className="sec">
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
        {!lista.length && <tr><td colSpan={6} className="empty">{v === 'vencendo' ? 'Nenhum periódico vencendo nos próximos 60 dias.' : v === 'sem_aso' ? 'Todos os ativos têm ASO registrado.' : 'Nenhum funcionário aqui.'}</td></tr>}
      </tbody>
    </table></div>
  );

  return (
    <div className="sec">
      <div className="filtros">
        <div className="chips">{!soPeriodicos && aba('todos', 'Ativos')}{aba('vencendo', 'Periódico vencendo')}{aba('sem_aso', 'Sem ASO')}{!soPeriodicos && aba('desligados', 'Desligados')}</div>
        <form method="get" action={base.split('?')[0]} className="filtros" style={{ marginLeft: 'auto' }}>
          {base.includes('aba=') && <input type="hidden" name="aba" value={new URLSearchParams(base.split('?')[1]).get('aba') ?? ''} />}
          <input type="hidden" name="v" value={v} />
          <input type="search" name="q" defaultValue={q ?? ''} placeholder="Nome ou CPF" aria-label="Buscar funcionário" />
          <button className="btn" type="submit">Buscar</button>
        </form>
      </div>
      <section className="card">
        {marcar && acoes ? (
          <AcaoForm action={pedirExame}>
            <input type="hidden" name="tipo" value="periodico" />
            {tabela}
            {!!marcaveis.length && <div className="pad actions" style={{ justifyContent: 'space-between' }}>
              <span className="small muted">Já vêm marcados os vencidos e os que vencem em até 30 dias.</span>
              <Enviar>Pedir periódico dos marcados</Enviar></div>}
          </AcaoForm>
        ) : tabela}
      </section>
    </div>
  );
}
