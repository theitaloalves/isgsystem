'use client';

import { useState } from 'react';
import { AcaoForm, Enviar, type EstadoAcao } from './AcaoForm';
import { isoParaDigitada } from '@/lib/mascaras';

type Previa = { criados: number; erros: { linha: number; nome: string; motivo: string }[]; ok: { linha: number; nome: string; funcao: string; ultimo_aso: string | null }[] };

/** Cola do Excel → confere (prévia, sem gravar) → importa. */
export function ImportarFuncionarios({ cliente, action }: { cliente: string; action: (e: EstadoAcao, d: FormData) => Promise<EstadoAcao> }) {
  const [previa, setPrevia] = useState<Previa | null>(null);
  return (
    <AcaoForm action={action} className="sec" onEstado={(e) => setPrevia((e?.previa as Previa) ?? null)}>
      <input type="hidden" name="cliente" value={cliente} />
      <p className="small muted">Copie as colunas do Excel (com o cabeçalho) e cole abaixo, ou envie um CSV. Colunas: <b>nome, cpf, função</b> e, se tiver, unidade, admissão, último ASO e celular. <a href="/modelo-funcionarios.csv" download>Baixar modelo</a></p>
      <label className="field"><span>Lista colada do Excel</span>
        <textarea name="texto" rows={6} onInput={() => setPrevia(null)}
          placeholder={'nome\tcpf\tfunção\tunidade\tadmissão\túltimo aso\nMaria da Silva\t123.456.789-09\tAtendente\tLoja Centro\t15/03/2024\t10/03/2025'} /></label>
      <label className="field"><span>Ou arquivo CSV</span><input type="file" name="arquivo" accept=".csv,text/csv,text/plain" onChange={() => setPrevia(null)} /></label>
      {previa && (
        <div className="card" style={{ boxShadow: 'none' }}>
          <div className="card-h"><div><h3>Conferência antes de gravar</h3>
            <p>{previa.criados} pronto(s) para entrar{previa.erros.length ? ` · ${previa.erros.length} com problema (ficam de fora)` : ''}</p></div></div>
          <div className="tbl-wrap"><table>
            <thead><tr><th>Linha</th><th>Funcionário</th><th>Situação</th></tr></thead>
            <tbody>
              {previa.erros.map((e) => <tr key={`e${e.linha}`}><td className="num">{e.linha + 1}</td><td>{e.nome || '—'}</td><td className="c-bad small">{e.motivo}</td></tr>)}
              {previa.ok.map((o) => <tr key={`o${o.linha}`}><td className="num">{o.linha + 1}</td><td>{o.nome}</td><td className="c-ok small">✓ {o.funcao}{o.ultimo_aso ? ` · último ASO ${isoParaDigitada(o.ultimo_aso)}` : ' · sem ASO informado'}</td></tr>)}
            </tbody>
          </table></div>
        </div>
      )}
      <div className="actions">
        {previa && previa.criados > 0
          ? <><Enviar className="btn" name="modo" value="previa">Conferir de novo</Enviar><Enviar name="modo" value="importar">Importar {previa.criados} funcionário(s)</Enviar></>
          : <Enviar name="modo" value="previa">Conferir lista</Enviar>}
      </div>
    </AcaoForm>
  );
}
