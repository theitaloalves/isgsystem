'use client';

import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import {
  cnpjValido, cpfValido, dataDigitadaISO, formatarDinheiro, isoParaDigitada, mascaraCEP, mascaraCNPJ, mascaraCPF,
  mascaraData, mascaraDoc, mascaraTelefone, numeroBR, soDigitos, UFS
} from '@/lib/mascaras';

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type' | 'defaultValue'> & { name: string };

/** Troca o valor de um campo do formulário como se a pessoa tivesse digitado (os outros componentes percebem). */
export function definirValor(el: Element | null | undefined, valor: string, soSeVazio = false) {
  if (!el || !(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) return;
  if (soSeVazio && el.value) return;
  if (el instanceof HTMLInputElement && el.type === 'checkbox') { el.checked = valor === 'true'; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const proto = Object.getPrototypeOf(el);
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, valor);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
const campoDoForm = (form: HTMLFormElement | null, nome: string) => form?.querySelector(`[name="${CSS.escape(nome)}"]`) ?? null;

// ---------------------------------------------------------------- máscaras
const MASCARA = { cpf: mascaraCPF, cnpj: mascaraCNPJ, doc: mascaraDoc, telefone: mascaraTelefone, cep: mascaraCEP } as const;
const ATRIBUTOS: Record<keyof typeof MASCARA, Partial<InputHTMLAttributes<HTMLInputElement>>> = {
  cpf: { inputMode: 'numeric', placeholder: '000.000.000-00', maxLength: 14 },
  cnpj: { inputMode: 'numeric', placeholder: '00.000.000/0000-00', maxLength: 18 },
  doc: { inputMode: 'numeric', placeholder: 'CPF ou CNPJ', maxLength: 18 },
  telefone: { inputMode: 'tel', placeholder: '(21) 99999-0000', autoComplete: 'tel-national', maxLength: 15 },
  cep: { inputMode: 'numeric', placeholder: '00000-000', autoComplete: 'postal-code', maxLength: 9 }
};

function validar(tipo: keyof typeof MASCARA, v: string): string {
  const d = soDigitos(v);
  if (!d) return '';
  if (tipo === 'cpf' || (tipo === 'doc' && d.length <= 11)) return d.length < 11 ? '' : cpfValido(d) ? '' : 'CPF inválido: confira os números.';
  if (tipo === 'cnpj' || tipo === 'doc') return d.length < 14 ? '' : cnpjValido(d) ? '' : 'CNPJ inválido: confira os números.';
  if (tipo === 'telefone') return d.length >= 10 || d.length === 0 ? '' : 'Telefone com DDD: 10 ou 11 números.';
  if (tipo === 'cep') return d.length === 8 || d.length === 0 ? '' : 'CEP tem 8 números.';
  return '';
}

export function CampoMascara({ tipo, defaultValue, aoCompletar, dica, ...rest }: Base & {
  tipo: keyof typeof MASCARA; defaultValue?: string | null; aoCompletar?: (digitos: string, input: HTMLInputElement) => void; dica?: ReactNode;
}) {
  const [erro, setErro] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const completo = (d: string) => (tipo === 'cep' ? d.length === 8 : tipo === 'cnpj' ? d.length === 14 : tipo === 'cpf' ? d.length === 11 : false);
  function checar(el: HTMLInputElement, final: boolean) {
    const msg = validar(tipo, el.value);
    const incompleto = final && ['cpf', 'cnpj', 'cep'].includes(tipo) && soDigitos(el.value).length > 0 && !completo(soDigitos(el.value));
    const m = msg || (incompleto ? (tipo === 'cpf' ? 'CPF tem 11 números.' : tipo === 'cnpj' ? 'CNPJ tem 14 números.' : 'CEP tem 8 números.') : '');
    el.setCustomValidity(m);
    setErro(m);
    return !m;
  }
  useEffect(() => {
    const form = ref.current?.form;
    const limpar = () => { setErro(''); ref.current?.setCustomValidity(''); };
    form?.addEventListener('limpo', limpar);
    return () => form?.removeEventListener('limpo', limpar);
  }, []);
  return (
    <>
      <input ref={ref} type="text" {...ATRIBUTOS[tipo]} {...rest} defaultValue={defaultValue ? MASCARA[tipo](defaultValue) : undefined}
        aria-invalid={erro ? true : undefined}
        onInput={(e) => {
          const el = e.currentTarget; const antes = el.value; const novo = MASCARA[tipo](antes);
          if (novo !== antes) el.value = novo;
          const ok = checar(el, false);
          const d = soDigitos(novo);
          if (ok && completo(d)) aoCompletar?.(d, el);
        }}
        onBlur={(e) => checar(e.currentTarget, true)} />
      {erro ? <span className="dica bad" role="alert">{erro}</span> : dica}
    </>
  );
}

// ---------------------------------------------------------------- CNPJ com busca na Receita
export type CamposCNPJ = Partial<Record<'nome' | 'fantasia' | 'municipio' | 'uf' | 'cep' | 'endereco' | 'cnae' | 'segmento' | 'grau' | 'cnaeFonte' | 'cnaeOk' | 'grauFonte', string>>;

export function CampoCNPJ({ preencher, sobrescrever = false, ...rest }: Base & { defaultValue?: string | null; preencher: CamposCNPJ; sobrescrever?: boolean }) {
  const [estado, setEstado] = useState<'' | 'buscando' | string>('');
  async function buscar(d: string, el: HTMLInputElement) {
    setEstado('buscando');
    try {
      const r = await fetch(`/api/cnpj/${d}`);
      const j = await r.json();
      if (!r.ok) { setEstado(j.erro ?? 'Não achei esse CNPJ. Preencha os dados à mão.'); return; }
      const f = el.form; const p = preencher; const v = !sobrescrever;
      if (p.nome) definirValor(campoDoForm(f, p.nome), j.razao, v);
      if (p.fantasia) definirValor(campoDoForm(f, p.fantasia), j.fantasia ?? '', v);
      if (p.uf) definirValor(campoDoForm(f, p.uf), j.uf ?? '', v);
      if (p.municipio) setTimeout(() => definirValor(campoDoForm(f, p.municipio!), j.municipio ?? '', v), 50);
      if (p.cep) definirValor(campoDoForm(f, p.cep), j.cep ?? '', v);
      if (p.endereco) definirValor(campoDoForm(f, p.endereco), j.endereco ?? '', v);
      if (p.cnae && j.cnae) definirValor(campoDoForm(f, p.cnae), j.cnae, v);
      if (p.segmento && j.cnae_desc) definirValor(campoDoForm(f, p.segmento), j.cnae_desc, true);
      if (p.cnaeFonte && j.cnae) definirValor(campoDoForm(f, p.cnaeFonte), 'Receita Federal (busca pelo CNPJ)');
      if (p.cnaeOk && j.cnae) definirValor(campoDoForm(f, p.cnaeOk), 'true');
      if (p.grau && j.grau) definirValor(campoDoForm(f, p.grau), String(j.grau), v);
      if (p.grauFonte && j.grau) definirValor(campoDoForm(f, p.grauFonte), 'Tabela da NR-4 pelo CNAE (confirmar)');
      setEstado(`ok:${j.razao}${j.situacao && j.situacao !== 'ATIVA' ? ` · situação na Receita: ${j.situacao}` : ''}`);
    } catch {
      setEstado('A busca não respondeu. Preencha os dados à mão.');
    }
  }
  const dica = estado === 'buscando' ? <span className="dica">Buscando na Receita…</span>
    : estado.startsWith('ok:') ? <span className="dica ok">✓ Dados preenchidos: {estado.slice(3)}</span>
    : estado ? <span className="dica bad">{estado}</span>
    : <span className="dica">Digite o CNPJ e o resto se preenche sozinho.</span>;
  return <CampoMascara tipo="cnpj" {...rest} aoCompletar={buscar} dica={dica} />;
}

// ---------------------------------------------------------------- CEP com busca de endereço
export function CampoCEP({ preencher, ...rest }: Base & { defaultValue?: string | null; preencher: { endereco?: string; municipio?: string; uf?: string; numero?: string } }) {
  const [estado, setEstado] = useState('');
  async function buscar(d: string, el: HTMLInputElement) {
    setEstado('buscando');
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = await r.json();
      if (j.erro) { setEstado('CEP não encontrado. Escreva o endereço.'); return; }
      const f = el.form;
      const end = [j.logradouro, j.bairro].filter(Boolean).join(', ');
      if (preencher.endereco) definirValor(campoDoForm(f, preencher.endereco), preencher.numero ? end : `${j.logradouro}, nº , ${j.bairro}`.replace(/^, nº , /, ''));
      if (preencher.uf) definirValor(campoDoForm(f, preencher.uf), j.uf);
      if (preencher.municipio) setTimeout(() => definirValor(campoDoForm(f, preencher.municipio!), j.localidade), 50);
      setEstado(`ok:${j.localidade}/${j.uf}`);
      const alvo = preencher.numero ? campoDoForm(f, preencher.numero) : campoDoForm(f, preencher.endereco ?? '');
      if (alvo instanceof HTMLInputElement) {
        alvo.focus();
        if (!preencher.numero) { const i = alvo.value.indexOf('nº ') + 3; if (i > 2) alvo.setSelectionRange(i, i); }
      }
    } catch { setEstado('Não consegui buscar o CEP. Escreva o endereço.'); }
  }
  const dica = estado === 'buscando' ? <span className="dica">Buscando endereço…</span>
    : estado.startsWith('ok:') ? <span className="dica ok">✓ {estado.slice(3)}</span>
    : estado ? <span className="dica bad">{estado}</span> : null;
  return <CampoMascara tipo="cep" {...rest} aoCompletar={buscar} dica={dica} />;
}

// ---------------------------------------------------------------- dinheiro
export function CampoDinheiro({ defaultValue, ...rest }: Base & { defaultValue?: number | string | null }) {
  const inicial = defaultValue === null || defaultValue === undefined || defaultValue === '' ? '' : formatarDinheiro(Number(defaultValue));
  return (
    <span className="campo-rs" style={{ position: 'relative', display: 'block' }}>
      <span aria-hidden="true" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--fg-3)', fontSize: 13 }}>R$</span>
      <input type="text" inputMode="decimal" placeholder="0,00" {...rest} defaultValue={inicial} style={{ paddingLeft: 34, ...(rest.style ?? {}) }}
        onInput={(e) => { const el = e.currentTarget; el.value = el.value.replace(/[^\d.,]/g, ''); el.setCustomValidity(''); }}
        onBlur={(e) => {
          const el = e.currentTarget; if (!el.value) return;
          const n = numeroBR(el.value);
          if (Number.isFinite(n)) el.value = formatarDinheiro(n); else el.setCustomValidity('Valor inválido');
        }} />
    </span>
  );
}

// ---------------------------------------------------------------- data digitada (bom no celular)
export function CampoData({ name, defaultValue, required, min, max, ...rest }: Omit<Base, 'min' | 'max'> & { defaultValue?: string | null; min?: string; max?: string }) {
  const [iso, setIso] = useState(defaultValue ?? '');
  const [erro, setErro] = useState('');
  function checar(el: HTMLInputElement, final: boolean) {
    const v = el.value; const i = dataDigitadaISO(v);
    let m = '';
    if (v.length === 10 && !i) m = 'Data inválida.';
    else if (i && min && i < min) m = `A data não pode ser antes de ${isoParaDigitada(min)}.`;
    else if (i && max && i > max) m = `A data não pode ser depois de ${isoParaDigitada(max)}.`;
    else if (final && v && v.length < 10) m = 'Use dia/mês/ano: 05/03/1990.';
    el.setCustomValidity(m); setErro(m); setIso(m ? '' : i);
  }
  return (
    <>
      <input type="text" inputMode="numeric" placeholder="dd/mm/aaaa" maxLength={10} required={required} {...rest}
        defaultValue={isoParaDigitada(defaultValue)} data-campo={name} aria-invalid={erro ? true : undefined}
        onInput={(e) => { const el = e.currentTarget; el.value = mascaraData(el.value); checar(el, false); }}
        onBlur={(e) => checar(e.currentTarget, true)} />
      <input type="hidden" name={name} value={iso} />
      {erro && <span className="dica bad" role="alert">{erro}</span>}
    </>
  );
}

// ---------------------------------------------------------------- UF + município (lista do IBGE)
const cacheMunicipios = new Map<string, string[]>();
export function UFMunicipio({ nomeUF = 'uf', nomeMunicipio = 'municipio', uf: ufInicial, municipio, rotuloMunicipio = 'Cidade', disabled }: {
  nomeUF?: string; nomeMunicipio?: string; uf?: string | null; municipio?: string | null; rotuloMunicipio?: string; disabled?: boolean;
}) {
  const [uf, setUf] = useState(ufInicial || 'RJ');
  const [lista, setLista] = useState<string[]>([]);
  const id = useId();
  useEffect(() => {
    if (!uf) return;
    const c = cacheMunicipios.get(uf);
    if (c) { setLista(c); return; }
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios`)
      .then((r) => r.json()).then((j: { nome: string }[]) => { const n = j.map((m) => m.nome).sort((a, b) => a.localeCompare(b)); cacheMunicipios.set(uf, n); setLista(n); })
      .catch(() => setLista([]));
  }, [uf]);
  return (
    <>
      <label className="field"><span>{rotuloMunicipio}</span>
        <input name={nomeMunicipio} list={id} defaultValue={municipio ?? ''} autoComplete="address-level2" disabled={disabled} placeholder="Comece a digitar" />
        <datalist id={id}>{lista.map((m) => <option key={m} value={m} />)}</datalist>
      </label>
      <label className="field"><span>UF</span>
        <select name={nomeUF} defaultValue={ufInicial || 'RJ'} disabled={disabled} onChange={(e) => setUf(e.currentTarget.value)} autoComplete="address-level1">
          {UFS.map((u) => <option key={u}>{u}</option>)}
        </select>
      </label>
    </>
  );
}

// ---------------------------------------------------------------- lista com busca
export type Opcao = { valor: string; rotulo: string; grupo?: string };
export function SelectBusca({ name, opcoes, defaultValue, required, placeholder = 'Digite para buscar…', disabled, aoMudar }: {
  name: string; opcoes: Opcao[]; defaultValue?: string | null; required?: boolean; placeholder?: string; disabled?: boolean; aoMudar?: (valor: string) => void;
}) {
  const id = useId();
  const inicial = opcoes.find((o) => o.valor === defaultValue);
  const [valor, setValor] = useState(inicial?.valor ?? '');
  const [erro, setErro] = useState('');
  if (opcoes.length <= 12) {
    return (
      <select name={name} defaultValue={defaultValue ?? ''} required={required} disabled={disabled} onChange={(e) => aoMudar?.(e.currentTarget.value)}>
        <option value="" disabled={required}>Escolha…</option>
        {[...new Set(opcoes.map((o) => o.grupo ?? ''))].map((g) => {
          const os = opcoes.filter((o) => (o.grupo ?? '') === g).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>);
          return g ? <optgroup key={g} label={g}>{os}</optgroup> : os;
        })}
      </select>
    );
  }
  return (
    <>
      <input list={id} defaultValue={inicial?.rotulo ?? ''} placeholder={placeholder} required={required} disabled={disabled} data-campo={name}
        aria-invalid={erro ? true : undefined} autoComplete="off"
        onInput={(e) => {
          const el = e.currentTarget; const o = opcoes.find((x) => x.rotulo === el.value);
          setValor(o?.valor ?? ''); aoMudar?.(o?.valor ?? '');
          const m = el.value && !o ? 'Escolha um item da lista.' : ''; el.setCustomValidity(m); setErro('');
        }}
        onBlur={(e) => { const m = e.currentTarget.value && !valor ? 'Escolha um item da lista.' : ''; e.currentTarget.setCustomValidity(m); setErro(m); }} />
      <datalist id={id}>{opcoes.map((o) => <option key={o.valor} value={o.rotulo}>{o.grupo}</option>)}</datalist>
      <input type="hidden" name={name} value={valor} />
      {erro && <span className="dica bad">{erro}</span>}
    </>
  );
}

// ---------------------------------------------------------------- mostrar parte do formulário conforme outro campo
export function MostrarSe({ campo, igual, children }: { campo: string; igual: string[]; children: ReactNode }) {
  const ref = useRef<HTMLFieldSetElement>(null);
  const [ver, setVer] = useState(false);
  useEffect(() => {
    const form = ref.current?.closest('form');
    if (!form) return;
    const atual = () => {
      const els = form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[name="${CSS.escape(campo)}"]`);
      const vals = [...els].filter((e) => !(e instanceof HTMLInputElement) || !['radio', 'checkbox'].includes(e.type) || e.checked).map((e) => e.value);
      setVer(vals.some((v) => igual.includes(v)));
    };
    atual();
    form.addEventListener('change', atual); form.addEventListener('input', atual); form.addEventListener('limpo', atual);
    return () => { form.removeEventListener('change', atual); form.removeEventListener('input', atual); form.removeEventListener('limpo', atual); };
  }, [campo, igual]);
  // fieldset desligado: o que está escondido não vai junto no envio
  return <fieldset ref={ref} disabled={!ver} style={{ display: ver ? 'contents' : 'none', border: 0, margin: 0, padding: 0, minWidth: 0 }}>{children}</fieldset>;
}

/** Select que envia o formulário (GET) ao escolher, sem precisar de botão. */
export function SelectEnvia({ children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} onChange={(e) => e.currentTarget.form?.requestSubmit()}>{children}</select>;
}

/** CPF que avisa na hora se a pessoa já está cadastrada no cliente. */
export function CampoCPF({ cliente, ...rest }: Base & { defaultValue?: string | null; cliente?: string }) {
  const [aviso, setAviso] = useState('');
  async function checar(d: string, el: HTMLInputElement) {
    if (!cliente) return;
    try {
      const j = await (await fetch(`/api/cpf?cliente=${cliente}&cpf=${d}`)).json();
      if (j.existe) { const m = `Este CPF já está cadastrado: ${j.nome} (${j.status}).`; setAviso(m); el.setCustomValidity(m); }
      else setAviso('');
    } catch { setAviso(''); }
  }
  return <CampoMascara tipo="cpf" {...rest} aoCompletar={checar} dica={aviso ? <span className="dica bad" role="alert">{aviso}</span> : undefined} />;
}

/** Médico e CRM: escolhe um médico já usado e o CRM vem junto. */
export function MedicoCRM({ medicos, medico, crm }: { medicos: { nome: string; crm: string }[]; medico?: string; crm?: string }) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <label className="field"><span>Médico</span>
        <input name="medico" required list={id} defaultValue={medico ?? ''} autoComplete="off" placeholder="Como está no ASO"
          onInput={(e) => { const m = medicos.find((x) => x.nome === e.currentTarget.value); if (m && ref.current) definirValor(ref.current, m.crm); }} />
        <datalist id={id}>{medicos.map((m) => <option key={m.nome + m.crm} value={m.nome}>{m.crm}</option>)}</datalist>
        {medicos.length > 0 && <small>Comece a digitar: os médicos já usados aparecem com o CRM.</small>}</label>
      <label className="field"><span>CRM</span><input ref={ref} name="crm" required defaultValue={crm ?? ''} placeholder="CRM-RJ 000000" autoComplete="off"
        onBlur={(e) => { const v = e.currentTarget.value.trim(); const m = v.match(/^(?:CRM[-\s/]*)?([A-Za-z]{2})?[-\s/]*(\d{3,7})$/i); if (m) e.currentTarget.value = `CRM-${(m[1] ?? 'RJ').toUpperCase()} ${m[2]}`; }} /></label>
    </>
  );
}
