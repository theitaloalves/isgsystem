'use client';

import { useState } from 'react';
import { SelectBusca } from './Campos';

type Org = { id: string; nome: string; tipo: string };
const TIPO_DO_PAPEL = (p: string) => (p.startsWith('isg_') ? 'isg' : p.startsWith('cliente_') ? 'cliente' : ['fornecedor_gestor', 'medico', 'tecnico'].includes(p) ? 'fornecedor' : p ? 'indicador' : '');

/** Ao escolher o tipo de acesso, a lista de empresas mostra só as que combinam. */
export function CamposAcesso({ grupos, nomes, orgs }: { grupos: [string, string[]][]; nomes: Record<string, string>; orgs: Org[] }) {
  const [papel, setPapel] = useState('');
  const tipo = TIPO_DO_PAPEL(papel);
  const lista = orgs.filter((o) => o.tipo === tipo);
  return (
    <>
      <label className="field"><span>Tipo de acesso</span>
        <select name="papel" required value={papel} onChange={(e) => setPapel(e.currentTarget.value)}>
          <option value="" disabled>Escolha…</option>
          {grupos.map(([g, ps]) => <optgroup key={g} label={g}>{ps.map((p) => <option key={p} value={p}>{nomes[p]}</option>)}</optgroup>)}
        </select></label>
      <label className="field"><span>{tipo === 'cliente' ? 'Empresa cliente' : tipo === 'fornecedor' ? 'Clínica' : tipo === 'indicador' ? 'Parceiro' : 'Empresa'}</span>
        {tipo === 'isg'
          ? <><input value={lista[0]?.nome ?? 'ISG'} readOnly /><input type="hidden" name="org" value={lista[0]?.id ?? ''} /></>
          : <SelectBusca key={tipo} name="org" required disabled={!tipo} opcoes={lista.map((o) => ({ valor: o.id, rotulo: o.nome }))} placeholder={tipo ? 'Digite para buscar…' : 'Escolha o tipo de acesso antes'} />}
      </label>
    </>
  );
}
