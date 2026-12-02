import { exigir, NOME_PAPEL, type Papel } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { br } from '@/lib/formato';
import { Pill } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { criarAcesso, novaSenha, revogarAcesso, zerarDoisFatores } from './actions';

export const metadata = { title: 'Usuários e acessos' };

type Linha = {
  vinculo: string; usuario: string; nome: string; email: string; papel: Papel; organizacao_id: string; organizacao: string;
  org_tipo: string; ativo: boolean; ultimo_login: string | null; dois_fatores: boolean;
};
const GRUPOS_PAPEL: [string, Papel[]][] = [
  ['Equipe ISG', ['isg_admin', 'isg_operacao', 'isg_comercial', 'isg_financeiro']],
  ['Cliente', ['cliente_rh', 'cliente_dono', 'cliente_financeiro']],
  ['Clínica / fornecedor', ['fornecedor_gestor', 'medico', 'tecnico']],
  ['Parceiro que indica', ['parceiro_comercial']]
];
const TIPO: Record<string, string> = { isg: 'ISG', cliente: 'Clientes', fornecedor: 'Clínicas e fornecedores', indicador: 'Parceiros' };

export default async function Acessos({ searchParams }: { searchParams: Promise<{ todos?: string }> }) {
  const s = await exigir('isg_admin');
  const { todos } = await searchParams;
  const supabase = await supabaseServidor();
  const [{ data: lista, error }, { data: orgs }] = await Promise.all([
    supabase.rpc('admin_lista_acessos'),
    supabase.from('organizacoes').select('id, nome, tipo, status_conta').order('nome')
  ]);
  const linhas = ((lista ?? []) as Linha[]).filter((l) => todos || l.ativo);
  const empresas = (orgs ?? []).filter((o) => o.tipo !== 'cliente' || o.status_conta === 'cliente');
  const porTipo = Object.keys(TIPO).map((t) => [t, linhas.filter((l) => l.org_tipo === t)] as const).filter(([, l]) => l.length);

  return (
    <div className="wrap">
      <div className="head">
        <div><p className="eb">Administração</p><h1>Usuários e acessos</h1>
          <p>Quem entra na plataforma e o que cada um vê. Funcionários não aparecem aqui: eles entram pelo link do WhatsApp.</p></div>
      </div>
      {error && <p className="note bad"><span>{error.message}</span></p>}

      <AcaoForm action={criarAcesso} className="card pad sec">
        <h2>Dar acesso a alguém</h2>
        <div className="form">
          <label className="field"><span>Nome</span><input name="nome" required autoComplete="off" /></label>
          <label className="field"><span>E-mail</span><input name="email" type="email" required autoComplete="off" /></label>
          <label className="field"><span>Tipo de acesso</span>
            <select name="papel" required defaultValue="">
              <option value="" disabled>Escolha…</option>
              {GRUPOS_PAPEL.map(([g, ps]) => <optgroup key={g} label={g}>{ps.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}</optgroup>)}
            </select></label>
          <label className="field"><span>Empresa</span>
            <select name="org" required defaultValue="">
              <option value="" disabled>Escolha…</option>
              {Object.entries(TIPO).map(([t, rot]) => {
                const os = empresas.filter((o) => o.tipo === t);
                return os.length ? <optgroup key={t} label={rot}>{os.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</optgroup> : null;
              })}
            </select><small>O tipo de acesso precisa combinar com a empresa: RH com cliente, médico com clínica.</small></label>
        </div>
        <div className="actions"><Enviar>Criar acesso</Enviar></div>
      </AcaoForm>

      {porTipo.map(([t, ls]) => (
        <section className="card" key={t}>
          <div className="card-h"><div><h2>{TIPO[t]}</h2><p>{ls.length} acesso(s)</p></div></div>
          <div className="tbl-wrap"><table>
            <thead><tr><th>Pessoa</th><th>Acesso</th><th>Último login</th><th>Duas etapas</th><th></th></tr></thead>
            <tbody>
              {ls.map((l) => (
                <tr key={l.vinculo}>
                  <td><b>{l.nome}</b><br /><span className="small muted">{l.email}</span></td>
                  <td className="small">{NOME_PAPEL[l.papel]}<br /><span className="faint">{l.organizacao}</span>{!l.ativo && <> <Pill tom="muted">Retirado</Pill></>}</td>
                  <td className="small">{l.ultimo_login ? br(l.ultimo_login) : <span className="faint">Nunca entrou</span>}</td>
                  <td>{l.dois_fatores ? <Pill tom="ok">Ativa</Pill> : <Pill tom="warn">Pendente</Pill>}</td>
                  <td>
                    {l.ativo && (
                      <div className="actions" style={{ justifyContent: 'flex-start' }}>
                        <AcaoForm action={novaSenha} inline><input type="hidden" name="usuario" value={l.usuario} /><Enviar className="btn sm">Nova senha</Enviar></AcaoForm>
                        {l.dois_fatores && l.usuario !== s.userId && (
                          <AcaoForm action={zerarDoisFatores} inline><input type="hidden" name="usuario" value={l.usuario} /><Enviar className="btn sm ghost">Trocou de celular</Enviar></AcaoForm>
                        )}
                        {!(l.usuario === s.userId && l.papel === 'isg_admin') && (
                          <AcaoForm action={revogarAcesso} inline><input type="hidden" name="vinculo" value={l.vinculo} /><Enviar className="btn sm danger">Retirar</Enviar></AcaoForm>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      ))}
      <p className="small muted"><a href={todos ? '/config/acessos' : '/config/acessos?todos=1'}>{todos ? 'Esconder acessos retirados' : 'Mostrar também os acessos retirados'}</a></p>
    </div>
  );
}
