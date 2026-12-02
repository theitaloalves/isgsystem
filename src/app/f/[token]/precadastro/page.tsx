import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoCEP, CampoData } from '@/components/Campos';
import { carregarResumo, TelaErro } from '../comum';
import { enviarPrecadastro } from '../actions';

export const metadata = { title: 'Pré-cadastro', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Precadastro({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { r, erro } = await carregarResumo(token);
  if (!r) return <TelaErro msg={erro ?? 'Link inválido.'} />;
  if (r.pedido?.etapa !== 'precadastro') redirect(`/f/${token}`);
  return (
    <main className="fphone">
      <div className="screen">
        <Link href={`/f/${token}`} className="btn sm ghost back">‹ Voltar</Link>
        <h2>Pré-cadastro</h2>
        <p className="small muted">{r.empresa} informou estes dados. Complete o resto.</p>
        <AcaoForm action={enviarPrecadastro} className="sec">
          <input type="hidden" name="token" value={token} />
          <label className="field"><span>Nome completo</span><input name="nome" defaultValue={r.nome} required autoComplete="name" autoCapitalize="words" /></label>
          <label className="field"><span>CPF</span><input value={`***.***.***-${r.cpf_final}`} readOnly /></label>
          <label className="field"><span>Data de nascimento</span><CampoData name="nascimento" required max={new Date().toISOString().slice(0, 10)} />
            <small>Só números: o sistema coloca as barras.</small></label>
          <label className="field"><span>CEP</span><CampoCEP name="cep" required preencher={{ endereco: 'endereco', municipio: 'cidade', numero: 'numero' }} /></label>
          <label className="field"><span>Rua e bairro</span><input name="endereco" required autoComplete="street-address" placeholder="Preenchido pelo CEP" /></label>
          <div className="form" style={{ gridTemplateColumns: '1fr 1.4fr' }}>
            <label className="field"><span>Número</span><input name="numero" required inputMode="numeric" placeholder="Ex.: 120" /></label>
            <label className="field"><span>Complemento</span><input name="complemento" placeholder="Apto, bloco… (se tiver)" /></label>
          </div>
          <input type="hidden" name="cidade" />
          <div className="card pad sec" style={{ padding: 12 }}>
            <span className="small muted">Sua função</span><b>{r.funcao}</b>
            <span className="small">Está correto?</span>
            <div className="escolha">
              <label><input type="radio" name="funcao_ok" value="sim" defaultChecked /> Sim, está certo</label>
              <label><input type="radio" name="funcao_ok" value="nao" /> Não, avisar o RH</label>
            </div>
          </div>
          <Enviar className="btn pri block">Enviar</Enviar>
        </AcaoForm>
        <p className="small faint">Usamos estes dados só para o seu exame e para as obrigações de saúde e segurança do trabalho.</p>
      </div>
    </main>
  );
}
