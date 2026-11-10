'use client';

import { useActionState } from 'react';
import { Enviar } from '@/components/AcaoForm';
import { concluirCadastro, iniciarCadastro, type EstadoCadastro } from '@/app/login/mfa-actions';

export function CadastroAutenticador() {
  const [inicio, comecar] = useActionState<EstadoCadastro, FormData>(iniciarCadastro, {});
  const [fim, concluir] = useActionState<EstadoCadastro, FormData>(concluirCadastro, {});

  if (!inicio.fatorId) {
    return (
      <form action={comecar} className="sec">
        {inicio.erro && <p className="small c-bad" role="alert">{inicio.erro}</p>}
        <Enviar className="btn pri block">Começar</Enviar>
      </form>
    );
  }
  return (
    <form action={concluir} className="sec">
      <input type="hidden" name="fator" value={inicio.fatorId} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={inicio.qr} alt="QR Code para o aplicativo autenticador" width={200} height={200} style={{ alignSelf: 'center', background: '#fff', padding: 8, borderRadius: 8 }} />
      <p className="small muted">Sem câmera? Digite este código no aplicativo:</p>
      <code className="mono" style={{ wordBreak: 'break-all', padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 6 }}>{inicio.segredo}</code>
      <label className="field"><span>Primeiro código do aplicativo</span>
        <input name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required style={{ fontFamily: 'var(--mono)', fontSize: 18, letterSpacing: '.3em' }} /></label>
      {fim.erro && <p className="small c-bad" role="alert">{fim.erro}</p>}
      <Enviar className="btn pri block">Ativar</Enviar>
    </form>
  );
}
