// Cria os logins de demonstração e seus vínculos.
// Uso: npm run setup:demo   (lê .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEMO_SENHA)
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
const senha = process.env.DEMO_SENHA;
if (!url || !chave || !senha) {
  console.error('Configure NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e DEMO_SENHA no .env.local');
  process.exit(1);
}
if (senha.length < 8 || senha === 'troque-esta-senha') {
  console.error('Escolha uma DEMO_SENHA própria, com pelo menos 8 caracteres.');
  process.exit(1);
}

const sb = createClient(url, chave, { auth: { persistSession: false } });
const ISG = '00000000-0000-4000-8000-000000000001';
const CLINICA = '00000000-0000-4000-8000-000000000002';
const CLIENTE = '00000000-0000-4000-8000-000000000010';
const PARCEIRO = '00000000-0000-4000-8000-000000000030';

const USUARIOS = [
  { email: 'isg@demo.isg', nome: 'Gestão ISG', vinculos: [[ISG, 'isg_admin']] },
  { email: 'rh@demo.isg', nome: 'Cláudia Mendes', vinculos: [[CLIENTE, 'cliente_rh']] },
  { email: 'dono@demo.isg', nome: 'Roberto Araújo', vinculos: [[CLIENTE, 'cliente_dono']] },
  { email: 'clinica@demo.isg', nome: 'Renata Lima', vinculos: [[CLINICA, 'fornecedor_gestor']] },
  { email: 'medica@demo.isg', nome: 'Dra. Helena Prado', registro: 'CRM-RJ 520000000', vinculos: [[CLINICA, 'medico']] },
  { email: 'parceiro@demo.isg', nome: 'Paulo Contábil', vinculos: [[PARCEIRO, 'parceiro_comercial']] },
  { email: 'tecnico@demo.isg', nome: 'Marcos Teixeira', registro: 'MTE 00000/RJ', vinculos: [[CLINICA, 'tecnico']] }
];

const { data: lista, error: e0 } = await sb.auth.admin.listUsers({ perPage: 1000 });
if (e0) { console.error('Não consegui listar usuários:', e0.message); process.exit(1); }

for (const u of USUARIOS) {
  let user = lista.users.find((x) => x.email === u.email);
  if (!user) {
    const { data, error } = await sb.auth.admin.createUser({ email: u.email, password: senha, email_confirm: true });
    if (error) { console.error(u.email, error.message); continue; }
    user = data.user;
  }
  await sb.from('perfis').upsert({ id: user.id, nome: u.nome, email: u.email, registro_profissional: u.registro ?? null });
  for (const [org, papel] of u.vinculos) {
    await sb.from('vinculos').upsert({ usuario_id: user.id, organizacao_id: org, papel }, { onConflict: 'usuario_id,organizacao_id,papel' });
  }
  console.log('✓', u.email, '→', u.vinculos.map((v) => v[1]).join(', '));
}
console.log('\nPronto. Entre com qualquer um desses e-mails e a senha definida em DEMO_SENHA.');
