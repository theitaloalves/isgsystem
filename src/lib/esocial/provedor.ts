import 'server-only';

/**
 * Transmissão ao eSocial.
 * A ISG começa com uma API intermediária (ela valida, assina com o certificado
 * do cliente, transmite e devolve o recibo). Este arquivo isola essa escolha:
 * trocar de fornecedor, ou passar a transmitir direto, mexe só aqui.
 */
export type EventoParaEnvio = {
  id: string;
  tipo: 'S-2210' | 'S-2220' | 'S-2221' | 'S-2240';
  payload: Record<string, unknown>;
  cnpjEmpregador: string;
};
export type ResultadoEnvio = { aceito: true; recibo: string } | { aceito: false; erro: string };

export interface ProvedorESocial {
  nome: string;
  transmitir(evento: EventoParaEnvio): Promise<ResultadoEnvio>;
}

// Códigos da Tabela 24 aceitos pelo simulador (amostra; a lista oficial é maior)
const TABELA_24 = new Set(['09.01.001', '01.01.001', '02.01.001', '02.01.002', '02.01.003', '02.01.004', '02.01.005', '03.01.001']);

/** Simula a API: confere o essencial e devolve um recibo. Não envia nada ao governo. */
const simulado: ProvedorESocial = {
  nome: 'simulado',
  async transmitir(ev) {
    await new Promise((r) => setTimeout(r, 300));
    const p = ev.payload as Record<string, any>;
    if (!p?.ideVinculo?.cpfTrab || String(p.ideVinculo.cpfTrab).length !== 11) return { aceito: false, erro: 'CPF do trabalhador inválido' };
    if (ev.tipo === 'S-2220') {
      const aso = p?.exMedOcup?.aso;
      if (!aso?.dtAso) return { aceito: false, erro: 'Data do ASO ausente' };
      if (!aso?.medico?.nrCRM) return { aceito: false, erro: 'CRM do médico ausente' };
      if (!aso?.exame?.length) return { aceito: false, erro: 'Nenhum exame informado' };
    }
    if (ev.tipo === 'S-2240') {
      const ag = p?.infoExpRisco?.agNoc ?? [];
      const ruim = ag.find((a: any) => !TABELA_24.has(a.codAgNoc));
      if (!ag.length) return { aceito: false, erro: 'Nenhum agente nocivo informado (use 09.01.001 para ausência)' };
      if (ruim) return { aceito: false, erro: `Código de agente nocivo inexistente na Tabela 24 (informado: ${ruim.codAgNoc})` };
    }
    const recibo = '1.1.' + Array.from({ length: 19 }, () => Math.floor(Math.random() * 10)).join('');
    return { aceito: true, recibo };
  }
};

export function provedorESocial(): ProvedorESocial {
  const nome = process.env.ESOCIAL_PROVEDOR ?? 'simulado';
  if (nome === 'simulado') return simulado;
  // Ao contratar a API intermediária, implemente-a aqui com a mesma interface.
  throw new Error(`Provedor de eSocial "${nome}" ainda não implementado`);
}
