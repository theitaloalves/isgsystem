import Link from 'next/link';
import { redirect } from 'next/navigation';
import { supabaseServidor } from '@/lib/supabase/server';
import { sair } from '@/app/login/actions';
import { CadastroAutenticador } from './CadastroAutenticador';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { trocarSenha } from './actions';

export const metadata = { title: 'Segurança da conta' };

export default async function Seguranca({ searchParams }: { searchParams: Promise<{ obrigatorio?: string }> }) {
  const { obrigatorio } = await searchParams;
  const supabase = await supabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const ativo = aal?.nextLevel === 'aal2';
  if (ativo && aal?.currentLevel !== 'aal2') redirect('/login/2fa');

  return (
    <main className="login">
      <div className="card pad sec" style={{ width: 'min(460px, 100%)' }}>
        <div className="brand"><img src="/logo-isg.svg" alt="ISG" width={64} height={49} /><span>Gestão de SST</span></div>
        <h1 style={{ marginTop: 8 }}>Verificação em duas etapas</h1>
        {ativo ? (
          <>
            <p className="note ok"><span>Verificação em duas etapas ativa. A cada login, o sistema pede o código do aplicativo autenticador.</span></p>
            <AcaoForm action={trocarSenha} className="sec" >
              <h2>Trocar senha</h2>
              <label className="field"><span>Nova senha</span><input name="nova" type="password" autoComplete="new-password" minLength={10} required /><small>Pelo menos 10 caracteres. Uma frase curta é mais fácil de lembrar.</small></label>
              <label className="field"><span>Repita a nova senha</span><input name="confirmacao" type="password" autoComplete="new-password" minLength={10} required /></label>
              <Enviar className="btn block">Trocar senha</Enviar>
            </AcaoForm>
            <Link className="btn pri block" href="/">Voltar ao sistema</Link>
          </>
        ) : (
          <>
            {obrigatorio && <p className="note warn"><span>A plataforma guarda dados de saúde de trabalhadores. Por isso, todo acesso exige um segundo fator.</span></p>}
            <p className="muted small">Instale um aplicativo autenticador no celular (Google Authenticator, Microsoft Authenticator ou 1Password), escaneie o QR Code e digite o primeiro código.</p>
            <CadastroAutenticador />
          </>
        )}
        <form action={sair}><button className="btn ghost sm" type="submit">Sair</button></form>
      </div>
    </main>
  );
}
