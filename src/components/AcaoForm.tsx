'use client';

import { useActionState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export type EstadoAcao = { erro?: string; ok?: string; link?: string } | undefined;
type Acao = (estado: EstadoAcao, dados: FormData) => Promise<EstadoAcao>;

/** Formulário ligado a uma Server Action: mostra erro, sucesso e estado de envio. */
export function AcaoForm({ action, children, className, inline }: { action: Acao; children: ReactNode; className?: string; inline?: boolean }) {
  const [estado, enviar] = useActionState(action, undefined);
  return (
    <form action={enviar} className={className} style={inline ? { display: 'inline-flex', gap: 8, alignItems: 'center' } : undefined}>
      {children}
      {estado?.erro && <p className="small c-bad" role="alert">{estado.erro}</p>}
      {estado?.ok && !estado.link && <p className="small c-ok" role="status">{estado.ok}</p>}
      {estado?.link && <LinkGerado link={estado.link} texto={estado.ok} />}
    </form>
  );
}

export function Enviar({ children, className = 'btn pri', ...rest }: { children: ReactNode; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending} {...rest}>
      {pending ? 'Enviando…' : children}
    </button>
  );
}

function LinkGerado({ link, texto }: { link: string; texto?: string }) {
  return (
    <div className="note ok" style={{ flexDirection: 'column', gap: 8 }}>
      <span>{texto ?? 'Link gerado.'} Envie pelo WhatsApp do funcionário:</span>
      <div style={{ display: 'flex', gap: 8, width: '100%', flexWrap: 'wrap' }}>
        <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} style={{ flex: '1 1 260px', fontFamily: 'var(--mono)', fontSize: 12.5 }} aria-label="Link do funcionário" />
        <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(link).catch(() => undefined)}>Copiar</button>
      </div>
    </div>
  );
}
