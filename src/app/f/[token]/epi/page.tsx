import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { carregarResumo, TelaErro } from '../comum';
import { assinarEpi } from '../actions';

export const metadata = { title: 'Ficha de EPI', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Epi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { r, erro } = await carregarResumo(token);
  if (!r) return <TelaErro msg={erro ?? 'Link inválido.'} />;
  if (r.epi_assinado || !r.epis.length) redirect(`/f/${token}`);
  return (
    <main className="fphone">
      <div className="screen">
        <Link href={`/f/${token}`} className="btn sm ghost back">‹ Voltar</Link>
        <h2>Ficha de EPI</h2>
        <p className="small muted">Equipamentos para {r.funcao.toLowerCase()}</p>
        <div className="sec">{r.epis.map((e) => <div key={e} className="list-btn" style={{ cursor: 'default' }}><span>{e}</span></div>)}</div>
        <AcaoForm action={assinarEpi} className="sec">
          <input type="hidden" name="token" value={token} />
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <input type="checkbox" name="ciente" required style={{ width: 18, minHeight: 18, marginTop: 2 }} />
            <span className="small">Recebi os equipamentos e fui orientado sobre o uso, a guarda e a troca.</span>
          </label>
          <Enviar className="btn pri block">Assinar</Enviar>
        </AcaoForm>
      </div>
    </main>
  );
}
