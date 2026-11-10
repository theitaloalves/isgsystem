import { sessao, NIVEL, NOME_PAPEL, type Papel } from '@/lib/sessao';
import { sair } from '@/app/login/actions';
import { trocarPapel } from './acoes-comuns';
import { Menu } from '@/components/Menu';

const OPERACAO_MENU: [string, string][] = [['/isg', 'Caixa de entrada'], ['/isg/esocial', 'eSocial']];
const COMERCIAL_MENU: [string, string][] = [['/comercial', 'Funil'], ['/cadastro/empresas', 'Empresas'], ['/parceiros', 'Parceiros']];
const MENU: Record<Papel, [string, string][]> = {
  isg_admin: [...OPERACAO_MENU, ...COMERCIAL_MENU, ['/cadastro/fornecedores', 'Fornecedores'], ['/config/catalogo', 'Catálogo e preços']],
  isg_comercial: COMERCIAL_MENU,
  isg_operacao: [...OPERACAO_MENU, ['/cadastro/empresas', 'Empresas'], ['/cadastro/fornecedores', 'Fornecedores']],
  isg_financeiro: [['/cadastro/empresas', 'Empresas']],
  fornecedor_gestor: [['/fornecedor', 'Distribuir e agendar']],
  medico: [['/medico', 'Minha lista']],
  tecnico: [['/tecnico', 'Minhas visitas']],
  cliente_rh: [['/cliente', 'Início'], ['/cliente/funcionarios', 'Funcionários'], ['/cliente/admitir', 'Admitir'], ['/cliente/pedidos', 'Acompanhamento']],
  cliente_dono: [['/cliente', 'Início'], ['/cliente/funcionarios', 'Funcionários'], ['/cliente/pedidos', 'Acompanhamento']],
  cliente_financeiro: [['/cliente/financeiro', 'Faturas']],
  parceiro_comercial: [['/parceiro', 'Minhas indicações']]
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await sessao();
  const chave = `${s.ativo.papel}:${s.ativo.organizacao_id}`;
  return (
    <>
      <header className="top">
        <div className="brand">
          <div className="mark" aria-hidden="true">ISG</div>
          <div><b>ISG</b> <span>Gestão de SST</span></div>
        </div>
        {s.vinculos.length > 1 && (
          <form action={trocarPapel} className="who">
            <label htmlFor="papel">Acessar como</label>
            <select id="papel" name="papel" defaultValue={chave}>
              {s.vinculos.map((v) => (
                <option key={`${v.papel}:${v.organizacao_id}`} value={`${v.papel}:${v.organizacao_id}`}>
                  {NOME_PAPEL[v.papel]} · {v.organizacao_nome}
                </option>
              ))}
            </select>
            <button className="btn sm" type="submit">Trocar</button>
          </form>
        )}
      </header>
      <div className="layout">
        <nav className="side" aria-label="Menu">
          <div className="lvl">{NIVEL[s.ativo.papel]}</div>
          <div className="user"><b>{s.nome}</b><span>{s.ativo.organizacao_nome}</span></div>
          <Menu itens={MENU[s.ativo.papel]} />
          <a className="nav" href="/conta/seguranca"><span>Segurança da conta</span></a>
          <form action={sair}><button className="btn ghost sm" type="submit">Sair</button></form>
        </nav>
        <main className="main">{children}</main>
      </div>
    </>
  );
}
