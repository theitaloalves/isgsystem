import Link from 'next/link';
import { carregarResumo, TelaErro } from './comum';
import { br, brCurta, diaSemana, primeiroNome } from '@/lib/formato';
import { Pill } from '@/components/ui';

export const metadata = { title: 'Seu acesso', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Funcionario({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { r, erro } = await carregarResumo(token);
  if (!r) return <TelaErro msg={erro ?? 'Link inválido.'} />;
  const fazer: [string, string, string][] = [];
  if (r.pedido?.etapa === 'precadastro') fazer.push([`/f/${token}/precadastro`, 'Completar pré-cadastro', 'Cerca de 3 minutos']);
  if (r.status === 'ativo' && r.epis.length && !r.epi_assinado) fazer.push([`/f/${token}/epi`, 'Assinar ficha de EPI', `${r.epis.length} itens`]);
  const etapaPedido = r.pedido?.etapa;

  return (
    <main className="fphone">
      <div className="screen">
        <div><p className="small muted">{r.empresa}</p><h2>Olá, {primeiroNome(r.nome)}</h2><p className="small faint">{r.funcao}</p></div>

        {r.exame ? (
          <div className="big-card">
            <span className="small">Seu exame {r.exame.tipo?.toLowerCase()}</span>
            <b>{diaSemana(r.exame.data)}, {brCurta(r.exame.data)} às {r.exame.hora}</b>
            <span className="small">{r.exame.local}</span>
            <span className="small">{r.exame.jejum ? 'Jejum de 8 horas. ' : ''}Leve documento com foto.</span>
          </div>
        ) : etapaPedido === 'validacao' || etapaPedido === 'agendamento' ? (
          <div className="big-card"><span className="small">Pré-cadastro recebido</span><b>Aguardando o agendamento do exame</b><span className="small">Você recebe a data por aqui e pelo WhatsApp.</span></div>
        ) : etapaPedido === 'resultado' || etapaPedido === 'transmissao' ? (
          <div className="big-card"><span className="small">Exame feito</span><b>Resultado em conferência</b><span className="small">A empresa recebe a liberação em breve.</span></div>
        ) : null}

        {fazer.length > 0 && (
          <div className="sec">
            <p className="small muted">Para fazer</p>
            {fazer.map(([href, t, d]) => (
              <Link key={href} href={href} className="list-btn"><span>{t}<small>{d}</small></span><span className="faint">›</span></Link>
            ))}
          </div>
        )}

        <div className="sec">
          <p className="small muted">Meus ASOs</p>
          {r.asos.length ? r.asos.map((a, i) => (
            <div key={i} className="list-btn" style={{ cursor: 'default' }}><span>ASO {a.tipo.toLowerCase()}<small>{br(a.data)}</small></span><Pill tom="ok">Apto</Pill></div>
          )) : <p className="small faint">Nenhum ainda</p>}
        </div>
        <p className="small faint">Este link é pessoal. Não compartilhe.</p>
      </div>
    </main>
  );
}
