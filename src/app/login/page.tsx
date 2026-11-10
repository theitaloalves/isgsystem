import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { entrar } from './actions';

export const metadata = { title: 'Entrar' };

export default async function Login({ searchParams }: { searchParams: Promise<{ volta?: string; erro?: string }> }) {
  const { volta, erro } = await searchParams;
  return (
    <main className="login">
      <div className="card pad sec">
        <div className="brand" style={{ marginRight: 0 }}>
          <div className="mark" aria-hidden="true">ISG</div>
          <div><b>ISG</b> <span>Gestão de SST</span></div>
        </div>
        <h1 style={{ marginTop: 8 }}>Entrar</h1>
        {erro === 'sem-vinculo' && <p className="note warn"><span>Seu acesso ainda não foi liberado. Fale com a ISG.</span></p>}
        <AcaoForm action={entrar} className="sec">
          <input type="hidden" name="volta" value={volta ?? ''} />
          <label className="field"><span>E-mail</span><input name="email" type="email" autoComplete="email" required /></label>
          <label className="field"><span>Senha</span><input name="senha" type="password" autoComplete="current-password" required /></label>
          <Enviar className="btn pri block">Entrar</Enviar>
        </AcaoForm>
        <p className="small faint">Funcionários não precisam de senha: o acesso é pelo link enviado no WhatsApp.</p>
      </div>
    </main>
  );
}
