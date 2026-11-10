import Link from 'next/link';
import { redirect } from 'next/navigation';
import { supabaseServidor } from '@/lib/supabase/server';
import { sair } from '@/app/login/actions';
import { CadastroAutenticador } from './CadastroAutenticador';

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
        <div className="brand" style={{ marginRight: 0 }}><div className="mark" aria-hidden="true">ISG</div><div><b>ISG</b> <span>Gestão de SST</span></div></div>
        <h1 style={{ marginTop: 8 }}>Verificação em duas etapas</h1>
        {ativo ? (
          <>
            <p className="note ok"><span>Ativa nesta conta. A cada login, o sistema pede o código do aplicativo autenticador.</span></p>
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
