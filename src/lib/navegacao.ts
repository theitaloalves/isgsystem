// Menu lateral por papel: grupos, itens e submenus. Só entra aqui o que já funciona de verdade.
import type { Papel } from './sessao';

export type Icone =
  | 'inbox' | 'folder' | 'flag' | 'link' | 'kanban' | 'plus' | 'users2' | 'bld' | 'truck' | 'wallet' | 'shield' | 'grid' | 'users' | 'userp' | 'list' | 'heart' | 'check' | 'file';
export type Sub = { href: string; rotulo: string; contagem?: string };
export type Item = { href: string; rotulo: string; icone: Icone; contagem?: string; subs?: Sub[] };
export type Grupo = { titulo: string; itens: Item[] };

const FILA: Item = {
  href: '/isg', rotulo: 'Fila de ações', icone: 'inbox', contagem: 'fila',
  subs: [
    { href: '/isg', rotulo: 'Todas', contagem: 'fila' },
    { href: '/isg?g=urgente', rotulo: 'Urgente', contagem: 'urgente' },
    { href: '/isg?g=conferir', rotulo: 'Conferir ASO', contagem: 'conferir' },
    { href: '/isg?g=atribuir', rotulo: 'Encaminhar', contagem: 'atribuir' },
    { href: '/isg?g=terceiros', rotulo: 'Com as clínicas', contagem: 'terceiros' }
  ]
};
const TRABALHADORES: Item = {
  href: '/trabalhadores', rotulo: 'Trabalhadores e exames', icone: 'users',
  subs: [{ href: '/trabalhadores', rotulo: 'Todos' }, { href: '/trabalhadores?v=vencendo', rotulo: 'Periódicos vencendo' }, { href: '/trabalhadores?v=sem_aso', rotulo: 'Ativos sem ASO' }, { href: '/isg/admitir', rotulo: 'Lançar admissão' }]
};
const DOCUMENTOS: Item = { href: '/documentos', rotulo: 'Documentos e laudos', icone: 'folder' };
const IMPLANTACAO: Item = { href: '/implantacao', rotulo: 'Contratos e implantação', icone: 'flag' };
const FATURAS: Item = { href: '/financeiro', rotulo: 'Faturas', icone: 'wallet', subs: [{ href: '/financeiro', rotulo: 'Faturas do mês' }, { href: '/financeiro/comissoes', rotulo: 'Comissões dos parceiros' }] };
const VISAO: Item = { href: '/inicio', rotulo: 'Visão geral', icone: 'grid' };
const ESOCIAL: Item = { href: '/isg/esocial', rotulo: 'eSocial', icone: 'link', contagem: 'esocial' };
const FUNIL: Item = { href: '/comercial', rotulo: 'Funil de vendas', icone: 'kanban', subs: [{ href: '/comercial', rotulo: 'Quadro' }, { href: '/comercial/novo', rotulo: 'Novo lead' }] };
const PARCEIROS: Item = { href: '/parceiros', rotulo: 'Parceiros comerciais', icone: 'users2' };
const EMPRESAS: Item = { href: '/cadastro/empresas', rotulo: 'Empresas clientes', icone: 'bld' };
const FORNECEDORES: Item = { href: '/cadastro/fornecedores', rotulo: 'Clínicas e fornecedores', icone: 'truck' };
const CATALOGO: Item = { href: '/config/catalogo', rotulo: 'Catálogo e preços', icone: 'wallet' };
const CONTA: Item = { href: '/conta/seguranca', rotulo: 'Senha e segurança', icone: 'shield' };
const ACESSOS: Item = { href: '/config/acessos', rotulo: 'Usuários e acessos', icone: 'users' };

export const NAV: Record<Papel, Grupo[]> = {
  isg_admin: [
    { titulo: 'Início', itens: [VISAO] },
    { titulo: 'Operação', itens: [FILA, TRABALHADORES, DOCUMENTOS, ESOCIAL] },
    { titulo: 'Clientes', itens: [IMPLANTACAO, EMPRESAS, FORNECEDORES] },
    { titulo: 'Comercial', itens: [FUNIL, PARCEIROS] },
    { titulo: 'Financeiro', itens: [FATURAS] },
    { titulo: 'Administração', itens: [ACESSOS, CATALOGO, CONTA] }
  ],
  isg_operacao: [
    { titulo: 'Início', itens: [VISAO] },
    { titulo: 'Operação', itens: [FILA, TRABALHADORES, DOCUMENTOS, ESOCIAL] },
    { titulo: 'Clientes', itens: [IMPLANTACAO, EMPRESAS, FORNECEDORES] },
    { titulo: 'Conta', itens: [CONTA] }
  ],
  isg_comercial: [
    { titulo: 'Início', itens: [VISAO] },
    { titulo: 'Comercial', itens: [FUNIL, PARCEIROS] },
    { titulo: 'Clientes', itens: [IMPLANTACAO, EMPRESAS] },
    { titulo: 'Conta', itens: [CONTA] }
  ],
  isg_financeiro: [{ titulo: 'Início', itens: [VISAO] }, { titulo: 'Financeiro', itens: [FATURAS, IMPLANTACAO, EMPRESAS] }, { titulo: 'Conta', itens: [CONTA] }],
  fornecedor_gestor: [{ titulo: 'Portal da clínica', itens: [{ href: '/fornecedor', rotulo: 'Distribuir e agendar', icone: 'list' }, CONTA] }],
  medico: [{ titulo: 'Portal da clínica', itens: [{ href: '/medico', rotulo: 'Minha lista', icone: 'heart' }, CONTA] }],
  tecnico: [{ titulo: 'Portal da clínica', itens: [{ href: '/tecnico', rotulo: 'Minhas visitas', icone: 'check' }, CONTA] }],
  cliente_rh: [{ titulo: 'Portal do cliente', itens: [
    { href: '/cliente', rotulo: 'Visão geral', icone: 'grid' }, { href: '/cliente/funcionarios', rotulo: 'Funcionários', icone: 'users' },
    { href: '/cliente/admitir', rotulo: 'Admitir funcionário', icone: 'userp' }, { href: '/cliente/pedidos', rotulo: 'Acompanhamento', icone: 'list' },
    { href: '/cliente/documentos', rotulo: 'Documentos', icone: 'folder' }, CONTA] }],
  cliente_dono: [{ titulo: 'Portal do cliente', itens: [
    { href: '/cliente', rotulo: 'Visão geral', icone: 'grid' }, { href: '/cliente/funcionarios', rotulo: 'Funcionários', icone: 'users' },
    { href: '/cliente/pedidos', rotulo: 'Acompanhamento', icone: 'list' }, { href: '/cliente/documentos', rotulo: 'Documentos', icone: 'folder' },
    { href: '/cliente/financeiro', rotulo: 'Faturas', icone: 'wallet' }, CONTA] }],
  cliente_financeiro: [{ titulo: 'Portal do cliente', itens: [{ href: '/cliente/financeiro', rotulo: 'Faturas', icone: 'file' }, CONTA] }],
  parceiro_comercial: [{ titulo: 'Portal do parceiro', itens: [{ href: '/parceiro', rotulo: 'Minhas indicações', icone: 'users2' }, CONTA] }]
};

/** Títulos das telas que não estão no menu (para o topo e o cabeçalho do celular). */
export const TITULOS_EXTRA: [string, string][] = [
  ['/isg/os/', 'Ordem de serviço'], ['/isg/pedidos/', 'Gerar ordem de serviço'], ['/comercial/propostas/', 'Proposta'],
  ['/comercial/', 'Oportunidade'], ['/implantacao/novo', 'Novo contrato'], ['/implantacao/', 'Implantação'], ['/financeiro/', 'Fatura'], ['/cadastro/empresas/', 'Ficha da empresa'], ['/medico/os/', 'Registrar resultado']
];
