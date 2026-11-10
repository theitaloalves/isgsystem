import { sessao, NIVEL, NOME_PAPEL, type Papel } from '@/lib/sessao';
import { sair } from '@/app/login/actions';
import { trocarPapel } from './acoes-comuns';
import { Menu } from '@/components/Menu';

const MENU: Record<Papel, [string, string][]> = {
  isg_admin: [['/isg', 'Caixa de entrada'], ['/isg/esocial', 'eSocial']],
  fornecedor_gestor: [['/fornecedor', 'Distribuir e agendar']],
  medico: [['/medico', 'Minha lista']],
  tecnico: [['/tecnico', 'Minhas visitas']],
  cliente_rh: [['/cliente', 'Início'], ['/cliente/funcionarios', 'Funcionários'], ['/cliente/admitir', 'Admitir'], ['/cliente/pedidos', 'Acompanhamento']],
  cliente_dono: [['/cliente', 'Início'], ['/cliente/funcionarios', 'Funcionários'], ['/cliente/pedidos', 'Acompanhamento']]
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
          <form action={sair}><button className="btn ghost sm" type="submit">Sair</button></form>
        </nav>
        <main className="main">{children}</main>
      </div>
    </>
  );
}
