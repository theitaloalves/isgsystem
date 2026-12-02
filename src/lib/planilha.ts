// Lê a lista de funcionários colada do Excel (tabulação) ou de um CSV (; ou ,).
export type LinhaFuncionario = { nome: string; cpf: string; funcao: string; unidade?: string; admissao?: string; ultimo_aso?: string; celular?: string };

const CAMPOS: Record<string, keyof LinhaFuncionario> = {
  nome: 'nome', 'nome completo': 'nome', funcionario: 'nome', 'funcionário': 'nome',
  cpf: 'cpf', funcao: 'funcao', 'função': 'funcao', cargo: 'funcao',
  unidade: 'unidade', loja: 'unidade', filial: 'unidade',
  admissao: 'admissao', 'admissão': 'admissao', 'data de admissão': 'admissao', 'data de admissao': 'admissao',
  'ultimo aso': 'ultimo_aso', 'último aso': 'ultimo_aso', ultimo_aso: 'ultimo_aso', 'data do último aso': 'ultimo_aso', 'data do ultimo aso': 'ultimo_aso',
  celular: 'celular', telefone: 'celular', whatsapp: 'celular'
};

/** dd/mm/aaaa ou aaaa-mm-dd → aaaa-mm-dd; vazio fica vazio; outro formato volta como veio (o banco recusa e aponta a linha). */
export function dataISO(v: string): string {
  const t = v.trim();
  if (!t) return '';
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) { const a = m[3].length === 2 ? `20${m[3]}` : m[3]; return `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : t;
}

function separar(linha: string, sep: string): string[] {
  const out: string[] = []; let atual = ''; let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') { if (aspas && linha[i + 1] === '"') { atual += '"'; i++; } else aspas = !aspas; }
    else if (c === sep && !aspas) { out.push(atual); atual = ''; }
    else atual += c;
  }
  out.push(atual);
  return out.map((x) => x.trim());
}

export function lerPlanilha(texto: string): { linhas: LinhaFuncionario[]; erro?: string } {
  const brutas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (brutas.length < 2) return { linhas: [], erro: 'A lista precisa ter o cabeçalho e ao menos um funcionário.' };
  const cab = brutas[0];
  const sep = cab.includes('\t') ? '\t' : cab.split(';').length > cab.split(',').length ? ';' : ',';
  const colunas = separar(cab, sep).map((c) => CAMPOS[c.toLowerCase().trim()]);
  for (const obrig of ['nome', 'cpf', 'funcao'] as const) {
    if (!colunas.includes(obrig)) return { linhas: [], erro: `Falta a coluna "${obrig === 'funcao' ? 'função' : obrig}" no cabeçalho.` };
  }
  const linhas = brutas.slice(1).map((l) => {
    const vals = separar(l, sep);
    const r: Partial<LinhaFuncionario> = {};
    colunas.forEach((campo, i) => { if (campo && vals[i] !== undefined) r[campo] = vals[i]; });
    return { ...r, admissao: dataISO(r.admissao ?? ''), ultimo_aso: dataISO(r.ultimo_aso ?? '') } as LinhaFuncionario;
  }).filter((r) => r.nome || r.cpf);
  if (linhas.length > 2000) return { linhas: [], erro: 'Mande no máximo 2.000 funcionários por vez.' };
  return { linhas };
}
