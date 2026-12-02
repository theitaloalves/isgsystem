'use client';

import { useRef, useState } from 'react';
import { TIPOS_DOC } from '@/lib/documentos';
import { hoje } from '@/lib/formato';
import { SelectBusca, type Opcao } from './Campos';

const MESES_VALIDADE: Record<string, number> = { PGR: 24, PCMSO: 12, 'Relatório anual do PCMSO': 12, LTCAT: 24, AET: 24 };
const somarMeses = (iso: string, m: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + m); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };

/** Tipo, título e validade se sugerem sozinhos; a pessoa pode mudar qualquer um. */
export function CamposDocumento({ clientes, cliente }: { clientes: Opcao[]; cliente?: string }) {
  const [cli, setCli] = useState(cliente ?? '');
  const [tipo, setTipo] = useState('PGR');
  const [emissao, setEmissao] = useState(hoje());
  const titulo = useRef<HTMLInputElement>(null);
  const validade = useRef<HTMLInputElement>(null);
  const mexeu = useRef({ titulo: false, validade: false });

  function sugerir(t = tipo, e = emissao, c = cli) {
    const nome = clientes.find((x) => x.valor === c)?.rotulo ?? '';
    if (!mexeu.current.titulo && titulo.current) titulo.current.value = [t === 'Outro' ? '' : t, e ? e.slice(0, 4) : '', nome].filter(Boolean).join(' · ').replace(/^(\w+) · (\d{4})/, '$1 $2');
    const m = MESES_VALIDADE[t];
    if (!mexeu.current.validade && validade.current) validade.current.value = m && e ? somarMeses(e, m) : '';
  }

  return (
    <>
      <label className="field"><span>Cliente</span><SelectBusca name="cliente" required opcoes={clientes} defaultValue={cliente} aoMudar={(v) => { setCli(v); sugerir(tipo, emissao, v); }} /></label>
      <label className="field"><span>Tipo</span>
        <select name="tipo" required value={tipo} onChange={(e) => { setTipo(e.currentTarget.value); sugerir(e.currentTarget.value); }}>
          {TIPOS_DOC.map((t) => <option key={t}>{t}</option>)}</select></label>
      <label className="field"><span>Emissão</span><input type="date" name="emissao" max={hoje()} defaultValue={emissao}
        onChange={(e) => { setEmissao(e.currentTarget.value); sugerir(tipo, e.currentTarget.value); }} /></label>
      <label className="field"><span>Validade</span><input ref={validade} type="date" name="validade" defaultValue={somarMeses(hoje(), 24)} onInput={() => { mexeu.current.validade = true; }} />
        <small>Sugerida pelo tipo: PGR 2 anos, PCMSO 1 ano. Ajuste se o documento disser outra data.</small></label>
      <label className="field full"><span>Título</span><input ref={titulo} name="titulo" required defaultValue={`PGR ${hoje().slice(0, 4)}`} onInput={() => { mexeu.current.titulo = true; }} /></label>
    </>
  );
}
