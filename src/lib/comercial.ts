export const ETAPAS_FUNIL: { id: string; nome: string; numero: number }[] = [
  { id: 'novo_lead', nome: 'Novo lead', numero: 1 },
  { id: 'qualificado', nome: 'Qualificado', numero: 2 },
  { id: 'diagnostico', nome: 'Diagnóstico comercial', numero: 3 },
  { id: 'proposta_enviada', nome: 'Proposta enviada', numero: 4 },
  { id: 'negociacao', nome: 'Negociação e assinatura', numero: 5 },
  { id: 'ganho', nome: 'Ganho', numero: 6 },
  { id: 'perdido', nome: 'Perdido', numero: 6 },
  { id: 'adiado', nome: 'Adiado', numero: 6 }
];
export const NOME_ETAPA: Record<string, string> = Object.fromEntries(ETAPAS_FUNIL.map((e) => [e.id, e.nome]));
export const ABERTAS = ['novo_lead', 'qualificado', 'diagnostico', 'proposta_enviada', 'negociacao'];

export const MOTIVOS_PERDA: Record<string, string> = { preco: 'Preço', concorrente: 'Concorrente', timing: 'Momento (timing)', escopo: 'Escopo' };

export const PAPEIS_CONTATO: Record<string, string> = {
  decisor: 'Decisor', signatario: 'Signatário', rh_dp: 'RH ou DP', financeiro: 'Financeiro',
  responsavel_local: 'Responsável local', contador: 'Contador externo', escalonamento: 'Escalonamento'
};

export const STATUS_CONTA: Record<string, string> = { lead: 'Lead', negociacao: 'Em negociação', cliente: 'Cliente', encerrado: 'Encerrado' };

export const CATEGORIA: Record<string, string> = {
  gestao: 'Gestão recorrente', implantacao: 'Diagnóstico e Implantação', incluido: 'Incluído na mensalidade', avulso: 'Avulso', adicional: 'Adicional'
};
export const QUEM: Record<string, string> = { isg: 'ISG', fornecedor: 'Fornecedor' };

export const STATUS_PROPOSTA: Record<string, [string, 'muted' | 'info' | 'ok' | 'bad' | 'warn']> = {
  rascunho: ['Rascunho', 'muted'], enviada: ['Enviada', 'info'], aceita: ['Aceita', 'ok'], recusada: ['Recusada', 'bad'], substituida: ['Substituída', 'warn']
};

/** Roteiro do diagnóstico comercial (campos do formulário) */
export const ROTEIRO: { id: string; rotulo: string; tipo?: 'numero' | 'texto' | 'opcoes'; opcoes?: string[] }[] = [
  { id: 'unidades', rotulo: 'Quantas unidades entram', tipo: 'numero' },
  { id: 'trabalhadores', rotulo: 'Quantos trabalhadores no total', tipo: 'numero' },
  { id: 'atividades', rotulo: 'Atividades, funções e turnos' },
  { id: 'hoje', rotulo: 'Quem cuida hoje de exames, documentos e eSocial' },
  { id: 'dor', rotulo: 'Dor principal', tipo: 'opcoes', opcoes: ['Prazo', 'Atendimento', 'Custo', 'Controle', 'Troca de fornecedor'] },
  { id: 'exames_local', rotulo: 'Exames em clínica ou no local', tipo: 'opcoes', opcoes: ['Clínica', 'No local', 'Os dois'] },
  { id: 'urgencias', rotulo: 'Entregas urgentes' },
  { id: 'decisao', rotulo: 'Quem decide e em quanto tempo' },
  { id: 'pendencias', rotulo: 'Pendências técnicas para validar' }
];
