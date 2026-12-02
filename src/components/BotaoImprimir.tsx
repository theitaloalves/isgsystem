'use client';
export function BotaoImprimir() {
  return <button type="button" className="btn" onClick={() => window.print()}>Imprimir ou salvar PDF</button>;
}
