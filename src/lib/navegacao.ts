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
/** Empresas clientes: os submenus (uma linha por empresa) são montados no layout. */
export const EMPRESAS_HUB: Item = { href: '/empresas', rotulo: 'Empresas', icone: 'bld', contagem: 'empresas' };
const ADMITIR: Item = { href: '/isg/admitir', rotulo: 'Lançar admissão', icone: 'userp' };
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
    { titulo: 'Operação', itens: [FILA, ADMITIR, ESOCIAL] },
    { titulo: 'Clientes', itens: [EMPRESAS_HUB, IMPLANTACAO, FORNECEDORES] },
    { titulo: 'Comercial', itens: [FUNIL, PARCEIROS] },
    { titulo: 'Financeiro', itens: [FATURAS] },
    { titulo: 'Administração', itens: [ACESSOS, CATALOGO, CONTA] }
  ],
  isg_operacao: [
    { titulo: 'Início', itens: [VISAO] },
    { titulo: 'Operação', itens: [FILA, ADMITIR, ESOCIAL] },
    { titulo: 'Clientes', itens: [EMPRESAS_HUB, IMPLANTACAO, FORNECEDORES] },
    { titulo: 'Conta', itens: [CONTA] }
  ],
  isg_comercial: [
    { titulo: 'Início', itens: [VISAO] },
    { titulo: 'Comercial', itens: [FUNIL, PARCEIROS] },
    { titulo: 'Clientes', itens: [EMPRESAS_HUB, IMPLANTACAO, { ...EMPRESAS, rotulo: 'Cadastros e leads' }] },
    { titulo: 'Conta', itens: [CONTA] }
  ],
  isg_financeiro: [{ titulo: 'Início', itens: [VISAO] }, { titulo: 'Financeiro', itens: [FATURAS] }, { titulo: 'Clientes', itens: [EMPRESAS_HUB, IMPLANTACAO] }, { titulo: 'Conta', itens: [CONTA] }],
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
  ['/comercial/', 'Oportunidade'], ['/implantacao/novo', 'Novo contrato'], ['/implantacao/', 'Implantação'], ['/financeiro/', 'Fatura'], ['/cadastro/empresas/', 'Cadastro da empresa'], ['/empresas/', 'Empresa'], ['/medico/os/', 'Registrar resultado']
];

/** Atalhos que a busca do painel encontra além dos itens do menu (palavras = como as pessoas costumam procurar). */
export type Atalho = { rotulo: string; href: string; palavras: string; grupo: string };
const A = (grupo: string, rotulo: string, href: string, palavras: string): Atalho => ({ grupo, rotulo, href, palavras });
const ATALHOS_ISG: Atalho[] = [
  A('Ações', 'Lançar admissão de funcionário', '/isg/admitir', 'admitir contratar novo funcionario admissional cadastro empregado'),
  A('Ações', 'Pedir exames periódicos', '/empresas', 'periodico vencendo vencimento aso exame renovar'),
  A('Ações', 'Registrar documento (PGR, PCMSO, laudo)', '/empresas', 'pgr pcmso ltcat laudo documento upload pdf validade'),
  A('Ações', 'Conferir ASOs recebidos', '/isg?g=conferir', 'conferir aso resultado clinica apto inapto'),
  A('Ações', 'Gerar ordem de serviço', '/isg?g=atribuir', 'os ordem servico encaminhar clinica gerar'),
  A('Ações', 'OS atrasadas com as clínicas', '/isg?g=terceiros', 'atraso atrasada clinica cobrar agendamento'),
  A('Ações', 'Transmitir eventos do eSocial', '/isg/esocial', 'esocial s-2220 s-2240 s2220 s2240 transmitir evento governo'),
  A('Ações', 'Novo contrato a partir de proposta aceita', '/implantacao', 'contrato implantacao proposta aceita novo cliente'),
  A('Ações', 'Cadastrar clínica ou fornecedor', '/cadastro/fornecedores', 'clinica fornecedor glm laboratorio parceiro executor cadastrar'),
  A('Comercial', 'Registrar novo lead', '/comercial/novo', 'lead prospect novo cliente indicacao contador vender'),
  A('Comercial', 'Funil de vendas', '/comercial', 'funil oportunidade proposta venda negociacao'),
  A('Comercial', 'Parceiros que indicam (contadores)', '/parceiros', 'parceiro contador contabilidade indicacao comissao'),
  A('Financeiro', 'Gerar faturas do mês', '/financeiro', 'fatura faturar cobrar boleto mensalidade gerar'),
  A('Financeiro', 'Faturas vencidas', '/financeiro', 'inadimplencia vencida atraso pagamento receber'),
  A('Financeiro', 'Comissões dos parceiros', '/financeiro/comissoes', 'comissao parceiro contador pagar'),
  A('Administração', 'Criar login / dar acesso', '/config/acessos', 'usuario acesso login senha convidar rh clinica permissao'),
  A('Administração', 'Catálogo e tabela de preços', '/config/catalogo', 'preco tabela valor servico catalogo faixa'),
  A('Conta', 'Trocar minha senha', '/conta/seguranca', 'senha trocar seguranca autenticador 2fa celular')
];
const ATALHOS_CLIENTE: Atalho[] = [
  A('Ações', 'Admitir funcionário', '/cliente/admitir', 'admitir contratar novo funcionario'),
  A('Ações', 'Ver funcionários e exames', '/cliente/funcionarios', 'funcionario exame aso vencimento desligar'),
  A('Ações', 'Acompanhar pedidos', '/cliente/pedidos', 'pedido acompanhamento status'),
  A('Ações', 'Documentos da empresa', '/cliente/documentos', 'pgr pcmso laudo documento baixar'),
  A('Conta', 'Trocar minha senha', '/conta/seguranca', 'senha trocar seguranca')
];
export function atalhosDo(papel: Papel): Atalho[] {
  if (papel.startsWith('isg_')) {
    const fin = papel === 'isg_admin' || papel === 'isg_financeiro';
    const op = papel === 'isg_admin' || papel === 'isg_operacao';
    const com = papel === 'isg_admin' || papel === 'isg_comercial';
    return ATALHOS_ISG.filter((a) => (a.grupo !== 'Financeiro' || fin) && (a.grupo !== 'Comercial' || com) && (a.grupo !== 'Ações' || op || a.href === '/implantacao')
      && (a.grupo !== 'Administração' || papel === 'isg_admin'));
  }
  if (papel.startsWith('cliente_')) return ATALHOS_CLIENTE.filter((a) => papel === 'cliente_rh' || a.href !== '/cliente/admitir');
  return [A('Conta', 'Trocar minha senha', '/conta/seguranca', 'senha trocar seguranca')];
}
