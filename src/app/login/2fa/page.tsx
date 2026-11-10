import { redirect } from 'next/navigation';
import { supabaseServidor } from '@/lib/supabase/server';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { verificarCodigo } from '../mfa-actions';
import { sair } from '../actions';

export const metadata = { title: 'Confirmar acesso' };

export default async function DoisFatores() {
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === 'aal2') redirect('/');
  if (aal?.nextLevel !== 'aal2') redirect('/conta/seguranca');
  return (
    <main className="login">
      <div className="card pad sec">
        <div className="brand" style={{ marginRight: 0 }}><div className="mark" aria-hidden="true">ISG</div><div><b>ISG</b> <span>Gestão de SST</span></div></div>
        <h1 style={{ marginTop: 8 }}>Confirmar acesso</h1>
        <p className="muted">Digite o código de 6 números do seu aplicativo autenticador.</p>
        <AcaoForm action={verificarCodigo} className="sec">
          <label className="field"><span>Código</span>
            <input name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus style={{ fontFamily: 'var(--mono)', fontSize: 18, letterSpacing: '.3em' }} /></label>
          <Enviar className="btn pri block">Confirmar</Enviar>
        </AcaoForm>
        <form action={sair}><button className="btn ghost sm" type="submit">Entrar com outra conta</button></form>
      </div>
    </main>
  );
}
