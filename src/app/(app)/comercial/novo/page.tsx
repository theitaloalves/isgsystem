import Link from 'next/link';
import { COMERCIAL, exigir } from '@/lib/sessao';
import { supabaseServidor } from '@/lib/supabase/server';
import { hoje, somarDias } from '@/lib/formato';
import { PAPEIS_CONTATO } from '@/lib/comercial';
import { Cabecalho } from '@/components/ui';
import { AcaoForm, Enviar } from '@/components/AcaoForm';
import { novoLead } from '../actions';

export const metadata = { title: 'Novo lead' };

export default async function NovoLead() {
  await exigir(...COMERCIAL);
  const supabase = await supabaseServidor();
  const { data: parceiros } = await supabase.from('organizacoes').select('id, nome').eq('tipo', 'indicador').order('nome');
  return (
    <div className="wrap" style={{ maxWidth: 820 }}>
      <Cabecalho titulo="Novo lead" sub="Só o essencial agora. A proposta detalha unidades e escopo; a implantação coleta o resto."
        voltar={<Link className="btn sm ghost" href="/comercial">← Funil</Link>} />
      <AcaoForm action={novoLead} className="card pad sec">
        <p className="eyebrow">Empresa</p>
        <div className="form">
          <label className="field"><span>Nome da empresa</span><input name="empresa" required /></label>
          <label className="field"><span>CNPJ</span><input name="cnpj" inputMode="numeric" placeholder="Opcional neste momento" /></label>
          <label className="field"><span>Cidade</span><input name="municipio" /></label>
          <label className="field"><span>UF</span><input name="uf" maxLength={2} defaultValue="RJ" /></label>
          <label className="field"><span>Faixa de trabalhadores</span>
            <select name="faixa_trabalhadores" defaultValue=""><option value="">A confirmar</option>{['1 a 5', '6 a 10', '11 a 20', '21 a 50', '51 a 100', '101 a 200', '201 a 500', 'Mais de 500'].map((f) => <option key={f}>{f}</option>)}</select></label>
          <label className="field"><span>Necessidade</span><input name="necessidade" placeholder="Ex.: trocar de fornecedor, regularizar eSocial" /></label>
        </div>
        <p className="eyebrow">Contato</p>
        <div className="form">
          <label className="field"><span>Nome</span><input name="contato_nome" /></label>
          <label className="field"><span>Cargo</span><input name="contato_cargo" /></label>
          <label className="field"><span>Telefone</span><input name="contato_telefone" inputMode="tel" /></label>
          <label className="field"><span>E-mail</span><input name="contato_email" type="email" /></label>
          <label className="field"><span>Canal preferido</span><select name="canal_preferido"><option value="whatsapp">WhatsApp</option><option value="email">E-mail</option><option value="telefone">Telefone</option></select></label>
          <label className="field"><span>Papel</span><select name="contato_papel" defaultValue="decisor">{Object.entries(PAPEIS_CONTATO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
        <p className="eyebrow">Origem e próxima ação</p>
        <div className="form">
          <label className="field"><span>Origem</span><select name="origem"><option>Indicação</option><option>Site</option><option>Instagram</option><option>Contabilidade parceira</option><option>Prospecção ativa</option><option>Outra</option></select></label>
          <label className="field"><span>Parceiro que indicou</span><select name="parceiro"><option value="">Nenhum</option>{(parceiros ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
          <label className="field"><span>Próxima ação</span><input name="proxima_acao" defaultValue="Primeiro contato" required /></label>
          <label className="field"><span>Data</span><input name="proxima_data" type="date" required defaultValue={somarDias(hoje(), 1)} /></label>
        </div>
        <div className="actions"><Enviar>Registrar lead</Enviar></div>
      </AcaoForm>
    </div>
  );
}
