import Link from 'next/link';
import { COMERCIAL, exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { hoje, somarDias } from '@/lib/formato';
import { PAPEIS_CONTATO } from '@/lib/comercial';
import { Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { CampoCNPJ, CampoData, CampoMascara, MostrarSe, UFMunicipio } from '@/components/Campos';
import { FAIXAS_TRABALHADORES } from '@/lib/mascaras';
import { novoLead } from '../actions';

export const metadata = { title: 'Novo lead' };

export default async function NovoLead() {
  await exigir(...COMERCIAL);
  const supabase = await supabaseServidor();
  const { data: parceiros } = await supabase.from('organizacoes').select('id, nome').eq('tipo', 'indicador').order('nome');
  return (
    <div className="wrap" style={{ maxWidth: 820 }}>
      <Cabecalho titulo="Novo lead" sub="Com o CNPJ, o nome e a cidade se preenchem sozinhos. O resto pode ficar para depois."
        voltar={<Link className="btn sm ghost" href="/comercial">← Funil</Link>} />
      <AcaoForm action={novoLead} className="card pad sec">
        <div className="form">
          <label className="field"><span>CNPJ</span><CampoCNPJ name="cnpj" preencher={{ nome: 'empresa', municipio: 'municipio', uf: 'uf' }} /></label>
          <label className="field"><span>Nome da empresa</span><input name="empresa" required autoComplete="organization" /></label>
          <label className="field"><span>Quem é o contato</span><input name="contato_nome" autoComplete="off" placeholder="Nome" /></label>
          <label className="field"><span>WhatsApp do contato</span><CampoMascara tipo="telefone" name="contato_telefone" autoComplete="off" /></label>
          <label className="field"><span>Como chegou</span>
            <select name="origem" defaultValue="Contabilidade parceira">
              {['Contabilidade parceira', 'Indicação', 'Site', 'Instagram', 'Prospecção ativa', 'Outra'].map((o) => <option key={o}>{o}</option>)}
            </select></label>
          <MostrarSe campo="origem" igual={['Contabilidade parceira', 'Indicação']}>
            <label className="field"><span>Quem indicou</span><select name="parceiro" defaultValue=""><option value="">Ninguém cadastrado</option>{(parceiros ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
              <small>Garante a comissão do parceiro.</small></label>
          </MostrarSe>
        </div>
        <details className="mais">
          <summary>Mais detalhes (opcional)</summary>
          <div className="form sec">
            <UFMunicipio />
            <label className="field"><span>Faixa de trabalhadores</span>
              <select name="faixa_trabalhadores" defaultValue=""><option value="">A confirmar</option>{FAIXAS_TRABALHADORES.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label className="field"><span>Necessidade</span><input name="necessidade" placeholder="Ex.: trocar de fornecedor, regularizar eSocial" /></label>
            <label className="field"><span>Cargo do contato</span><input name="contato_cargo" /></label>
            <label className="field"><span>E-mail do contato</span><input name="contato_email" type="email" autoComplete="off" /></label>
            <label className="field"><span>Canal preferido</span><select name="canal_preferido"><option value="whatsapp">WhatsApp</option><option value="email">E-mail</option><option value="telefone">Telefone</option></select></label>
            <label className="field"><span>Papel do contato</span><select name="contato_papel" defaultValue="decisor">{Object.entries(PAPEIS_CONTATO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          </div>
        </details>
        <div className="form">
          <label className="field"><span>Próxima ação</span><input name="proxima_acao" defaultValue="Primeiro contato" required list="acoes-lead" />
            <datalist id="acoes-lead">{['Primeiro contato', 'Enviar apresentação', 'Agendar reunião', 'Diagnóstico', 'Enviar proposta', 'Cobrar retorno'].map((a) => <option key={a} value={a} />)}</datalist></label>
          <label className="field"><span>Quando</span><CampoData name="proxima_data" required defaultValue={somarDias(hoje(), 1)} min={hoje()} /></label>
        </div>
        <div className="actions"><Enviar>Registrar lead</Enviar></div>
      </AcaoForm>
    </div>
  );
}
