'use client';

export function Imprimir() {
  return <button type="button" className="btn nao-imprimir" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>;
}
