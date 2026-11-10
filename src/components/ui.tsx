import type { ReactNode } from 'react';

export type Tom = 'ok' | 'warn' | 'bad' | 'info' | 'muted' | 'acc';

export function Pill({ tom, children }: { tom: Tom; children: ReactNode }) {
  return <span className={`pill p-${tom}`}>{children}</span>;
}

export function Passos({ passo, concluido }: { passo: number; concluido?: boolean }) {
  return (
    <div className="steps" aria-hidden="true">
      {[1, 2, 3, 4].map((i) => (
        <i key={i} className={concluido ? 'done' : i <= passo ? 'on' : ''} />
      ))}
    </div>
  );
}

export function Stat({ rotulo, valor, tom }: { rotulo: string; valor: ReactNode; tom?: 'ok' | 'warn' | 'bad' | 'info' }) {
  return (
    <div className="stat">
      <p>{rotulo}</p>
      <b className={tom ? `c-${tom}` : undefined}>{valor}</b>
    </div>
  );
}

export function Cabecalho({ titulo, sub, acao, voltar }: { titulo: ReactNode; sub?: ReactNode; acao?: ReactNode; voltar?: ReactNode }) {
  return (
    <div className="head">
      <div>
        {voltar}
        <h1 style={voltar ? { marginTop: 6 } : undefined}>{titulo}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {acao}
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Aviso({ tom = 'info', children }: { tom?: 'info' | 'warn' | 'ok' | 'bad'; children: ReactNode }) {
  return <div className={`note ${tom === 'info' ? '' : tom}`}><span>{children}</span></div>;
}
