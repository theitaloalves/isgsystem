'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

/** campo: nome do input com problema, para destacar e levar o cursor até ele. */
export type EstadoAcao = { erro?: string; ok?: string; link?: string; campo?: string; previa?: unknown } | undefined;
type Acao = (estado: EstadoAcao, dados: FormData) => Promise<EstadoAcao>;
const Pendente = createContext<boolean | null>(null);

/**
 * Formulário ligado a uma Server Action.
 * O que foi digitado nunca se perde quando dá erro: o envio é feito sem o "reset" automático do React.
 * Só limpa depois de salvar, e só se `limpar` for verdadeiro (padrão).
 */
export function AcaoForm({ action, children, className, inline, limpar = true, onEstado }: {
  action: Acao; children: ReactNode; className?: string; inline?: boolean; limpar?: boolean; onEstado?: (e: EstadoAcao) => void;
}) {
  const [estado, enviar, pendente] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const dados = new FormData(form);
    const botao = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (botao?.name) dados.set(botao.name, botao.value);
    form.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
    startTransition(() => enviar(dados));
  }

  useEffect(() => {
    onEstado?.(estado);
    const form = ref.current;
    if (!form || !estado) return;
    if (estado.erro && estado.campo) {
      const el = form.querySelector<HTMLElement>(`[name="${CSS.escape(estado.campo)}"]:not([type="hidden"])`)
        ?? form.querySelector<HTMLElement>(`[data-campo="${CSS.escape(estado.campo)}"]`);
      if (el) {
        el.setAttribute('aria-invalid', 'true');
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    } else if (estado.ok && limpar && !estado.link && !estado.previa) {
      form.reset();
      form.dispatchEvent(new Event('limpo'));
    }
  }, [estado, limpar, onEstado]);

  return (
    <form ref={ref} onSubmit={aoEnviar} className={className} aria-busy={pendente}
      onInput={(e) => (e.target as HTMLElement).removeAttribute?.('aria-invalid')}
      style={inline ? { display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } : undefined}>
      <Pendente.Provider value={pendente}>{children}</Pendente.Provider>
      {estado?.erro && <p className="small c-bad msg-erro" role="alert">{estado.erro}</p>}
      {estado?.ok && !estado.link && <p className="small c-ok" role="status">{estado.ok}</p>}
      {estado?.link && <LinkGerado link={estado.link} texto={estado.ok} />}
    </form>
  );
}

export function Enviar({ children, className = 'btn pri', ...rest }: { children: ReactNode; className?: string; name?: string; value?: string }) {
  const doForm = useContext(Pendente);
  const { pending: nativo } = useFormStatus();
  const pending = doForm ?? nativo;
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
