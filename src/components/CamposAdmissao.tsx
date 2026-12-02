'use client';

import { useState } from 'react';
import { hoje, somarDias } from '@/lib/formato';
import { CampoCPF, CampoData, CampoMascara } from './Campos';

type Funcao = { id: string; nome: string; exames?: string[] };

/** Campos da admissão, iguais para o RH e para a ISG. */
export function CamposAdmissao({ cliente, unidades, funcoes, celularObrigatorio = true }: {
  cliente: string; unidades: { id: string; nome: string }[]; funcoes: Funcao[]; celularObrigatorio?: boolean;
}) {
  const [funcao, setFuncao] = useState(funcoes.length === 1 ? funcoes[0].id : '');
  const exames = funcoes.find((f) => f.id === funcao)?.exames ?? [];
  return (
    <div className="form">
      <label className="field"><span>Nome completo</span><input name="nome" required autoComplete="off" autoCapitalize="words" /></label>
      <label className="field"><span>CPF</span><CampoCPF name="cpf" required cliente={cliente} autoComplete="off" /></label>
      <label className="field"><span>Celular com WhatsApp</span><CampoMascara tipo="telefone" name="celular" required={celularObrigatorio} autoComplete="off" />
        <small>O link do pré-cadastro vai para este número.</small></label>
      {unidades.length === 1
        ? <label className="field"><span>Unidade</span><input value={unidades[0].nome} readOnly /><input type="hidden" name="unidade" value={unidades[0].id} /></label>
        : <label className="field"><span>Unidade</span><select name="unidade" required defaultValue=""><option value="" disabled>Escolha…</option>{unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>}
      <label className="field"><span>Função</span>
        <select name="funcao" required value={funcao} onChange={(e) => setFuncao(e.currentTarget.value)}>
          <option value="" disabled>Escolha…</option>{funcoes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
        {exames.length > 0 && <small>Exames: {exames.join(', ')}</small>}</label>
      <label className="field"><span>Primeiro dia de trabalho</span><CampoData name="inicio" required defaultValue={somarDias(hoje(), 7)} min={hoje()} /></label>
    </div>
  );
}
