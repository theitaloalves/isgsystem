# ISG · Plataforma de Gestão de SST

Sistema da ISG Gestão de SST com três níveis de acesso e o portal do parceiro comercial:

| Nível | Quem | O que faz nesta versão |
|---|---|---|
| 1 · ISG | Gestão, comercial, operação e financeiro | Funil de vendas, cadastro de empresas, propostas versionadas, parceiros, catálogo e preços; caixa de entrada da operação, ordens de serviço, conferência de ASO e eSocial |
| 2 · Fornecedor | Gestão da clínica, médico, técnico | Agendar exames, registrar o resultado do ASO com o PDF |
| 3 · Cliente | Dono, RH, financeiro, funcionário | Admitir, acompanhar pedidos, ver funcionários; o funcionário faz o pré-cadastro e assina a ficha de EPI por um link, sem senha |
| Parceiro comercial | Contabilidades, RHs, vendedores | Registrar indicações e acompanhar o extrato de comissões |

O que já está pronto, pelos blocos da fase 1 do escopo de sistemas:

| Bloco | Situação |
|---|---|
| A · Base | Contas individuais, verificação em duas etapas, permissões por linha (RLS), trilha de auditoria e log de acesso a dados sensíveis. Falta: contratar e-CNPJ, Workspace, assinatura eletrônica e gateway; testar restauração de backup |
| B · Cadastro e vendas | Pronto: grupo econômico, empresas, unidades, contatos e papéis, fornecedores por CNPJ, dado estimado com fonte e confirmação; funil de seis etapas com regras por etapa; roteiro de diagnóstico; catálogo e faixas configuráveis; proposta versionada e travada; parceiros com indicação, regra do primeiro registro e extrato |
| C · Contrato e implantação | A fazer (a proposta aceita já cria a tarefa de contrato e implantação) |
| D · Operação | Parcial: admissão de ponta a ponta, OS, ASO com PDF, eventos S-2220 e S-2240 (envio simulado), portais do RH, do funcionário e do fornecedor |
| E · Financeiro e carteira | A fazer |

## Tecnologia

- **Next.js 15** (App Router, Server Actions) e **TypeScript**
- **Supabase**: Postgres, autenticação e armazenamento de arquivos
- Hospedagem sugerida: **Vercel**

## Regras comerciais que o sistema garante

- **Funil:** cada etapa exige o mínimo dela. Qualificar pede necessidade, faixa de trabalhadores, cidade e um contato com papel de decisor; diagnóstico pede o roteiro; ganho pede proposta aceita; perda pede o motivo (preço, concorrente, timing ou escopo); adiar pede a data de retomada. Toda oportunidade aberta tem próxima ação e data.
- **Proposta:** guarda a tabela de preços e o catálogo da data em que foi criada. Depois de enviada, nada nela muda, nem com acesso direto ao banco; negociar cria uma nova versão. A versão aceita vira a referência do contrato.
- **Mensalidade:** calculada pela faixa de vidas da tabela vigente. Faixas fixas e, na última faixa, base mais valor por vida. Só o administrador altera preços; salvar faixas cria uma nova tabela e preserva as propostas já feitas.
- **Parceiros:** quem registra primeiro leva a comissão; indicação de empresa que já é cliente ou já está em negociação é recusada; sem avanço no funil, a indicação expira em 90 dias; comissão de 5% só sobre a mensalidade de gestão. O parceiro vê só as próprias indicações e nunca a proposta.

## Como a segurança funciona

As permissões estão **no banco**, não nas telas. Mesmo que uma tela tenha um erro, o Postgres não entrega dados que o usuário não pode ver:

- Cada empresa cliente só enxerga a si mesma.
- O fornecedor só enxerga clientes atribuídos a ele, e de cada funcionário apenas quem tem uma OS com ele.
- O médico só vê as OS dele. A observação que ele escreve para a ISG fica numa tabela que nem o cliente nem a gestão da clínica leem.
- O cliente nunca vê resultado de exame: só apto ou inapto.
- Eventos do eSocial, tarefas e auditoria são exclusivos da ISG.
- Cada passo do fluxo é uma função do banco (`rh_admitir`, `isg_gerar_os`, `fornecedor_agendar`, `medico_registrar_aso`, `isg_confirmar_aso`, `isg_registrar_transmissao`…) que confere quem está chamando e grava pedido, OS, tarefas, histórico e auditoria de uma vez.
- O link do funcionário é um token aleatório de 64 caracteres; o banco guarda só o hash, e o link expira em 30 dias.
- A chave de serviço do Supabase é usada só no servidor, e só para guardar e abrir PDFs depois que o banco confirmou a permissão.
- **Verificação em duas etapas:** todo login pede o código de um aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 1Password). No primeiro acesso o sistema pede o cadastro. A variável `MFA_OBRIGATORIO=false` desliga a exigência só para demonstração local.
- **Equipe interna separada por papel:** comercial vê vendas e cadastro; operação vê a caixa de entrada, eSocial e ordens de serviço; o perfil financeiro já existe para quando houver equipe.
- **Log de acesso:** abrir um ASO na conferência fica registrado com quem, quando e de qual tela.

Tudo isso é verificado por `npm run test:db` (veja abaixo).

## Colocar no ar

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) (região São Paulo).
2. Aplique o banco. Duas opções:
   - **Pelo painel:** em *SQL Editor*, rode na ordem os cinco arquivos de `supabase/migrations/` e depois `supabase/seed.sql`.
   - **Pelo terminal:** `npx supabase link --project-ref SEU_REF`, depois `npx supabase db push`, e rode `supabase/seed.sql` no SQL Editor.
3. Em *Authentication → Providers*, deixe **Email** ativo. Em *Authentication → URL Configuration*, coloque o endereço do sistema em *Site URL*. Em *Authentication → Multi-Factor*, confirme que **TOTP** está habilitado.

O `seed.sql` cria o catálogo de funções-modelo da ISG (riscos, exames, treinamentos e EPIs), a ISG, a Clínica Parceira Centro, a Empresa Exemplo Ltda com 10 funcionários fictícios, o catálogo de serviços, uma tabela de mensalidade **com valores de exemplo**, a Contábil Rio como parceira e dois leads no funil. Troque a tabela pela Tabela 2.0 real em *Catálogo e preços* antes de enviar propostas.

### 2. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha com os dados de *Project Settings → API*:

```bash
cp .env.example .env.local
```

### 3. Usuários de demonstração

```bash
npm install
npm run setup:demo
```

Cria os logins abaixo, todos com a senha definida em `DEMO_SENHA`:

| E-mail | Papel |
|---|---|
| `isg@demo.isg` | ISG · gestão geral |
| `rh@demo.isg` | Cliente · RH da Empresa Exemplo |
| `dono@demo.isg` | Cliente · dono da Empresa Exemplo |
| `clinica@demo.isg` | Fornecedor · gestão da clínica |
| `medica@demo.isg` | Fornecedor · médica |
| `tecnico@demo.isg` | Fornecedor · técnico |
| `parceiro@demo.isg` | Parceiro comercial · Contábil Rio |

No primeiro login, cada usuário cadastra o aplicativo autenticador (ou use `MFA_OBRIGATORIO=false` no `.env.local` para testar sem isso).

Para os usuários reais (você e a Sara), crie o login em *Authentication → Users* e adicione o vínculo na tabela `vinculos`. Uma pessoa pode ter mais de um vínculo; o sistema mostra o seletor "Acessar como".

### 4. Rodar

```bash
npm run dev        # http://localhost:3000
```

### 5. Publicar na Vercel

1. Importe o repositório em [vercel.com/new](https://vercel.com/new).
2. Cadastre as mesmas variáveis do `.env.local` (troque `NEXT_PUBLIC_SITE_URL` pelo endereço final).
3. Publique. Atualize a *Site URL* do Supabase com o mesmo endereço.

## Roteiro de teste da admissão

1. Entre como **RH** → *Admitir*. Preencha e copie o link gerado.
2. Abra o link numa janela anônima (é o que o funcionário vê) → *Completar pré-cadastro*.
3. Entre como **ISG** → *Caixa de entrada* → *Gerar OS*. Os exames saem do protocolo da função.
4. Entre como **clínica** → escolha a médica, a data e o horário → *Agendar*. O link do funcionário passa a mostrar o exame.
5. Entre como **médica** → *Registrar resultado*: anexe um PDF, marque apto e envie.
6. Entre como **ISG** → *Conferir*. Teste também *Devolver com o motivo* e reenviar como médica.
7. Confirme: o sistema gera o S-2220 e o S-2240. Em *eSocial*, transmita.
8. Entre como **RH**: o pedido aparece como *Apto · informado ao governo* e a funcionária fica ativa, com o próximo exame calculado.

## Roteiro de teste de vendas

1. Entre como **ISG** → *Funil* → *Novo lead*. Tente qualificar sem decisor: o sistema explica o que falta.
2. Abra a *Rede Sorriso* (já em diagnóstico) → *Nova proposta*. Marque as duas unidades, adicione exames avulsos e veja a margem interna.
3. *Marcar como enviada*. Tente mudar algo: a proposta está travada. Crie uma nova versão, envie e registre o aceite.
4. A empresa vira cliente e a caixa de entrada recebe a tarefa de contrato e implantação.
5. Abra *Versão para o cliente*: sem custo nem margem, pronta para salvar em PDF.
6. Entre como **parceiro** → registre uma indicação. Tente indicar o mesmo CNPJ de novo: o sistema recusa. Como ISG, a indicação aparece no funil; ao ganhar, a comissão aparece no extrato do parceiro.

## eSocial

A transmissão passa por `src/lib/esocial/provedor.ts`. Hoje roda em **modo simulado** (`ESOCIAL_PROVEDOR=simulado`): valida o essencial e devolve um recibo de teste, sem enviar nada ao governo. Ao contratar a API intermediária, implemente a interface `ProvedorESocial` nesse arquivo; nada mais precisa mudar. Os eventos já são gerados com os campos do leiaute (`exMedOcup`, `infoExpRisco`, código da Tabela 24 etc.) a partir dos fatos do sistema.

## Testes

```bash
npm run test:db     # banco, permissões e fluxo completo num Postgres local
npm run typecheck   # tipos do TypeScript
npm run build       # build de produção
```

`test:db` sobe um Postgres em memória (PGlite), aplica as migrações e o seed e percorre, como cada perfil, a admissão inteira e o ciclo de vendas (lead, regras do funil, proposta, versões, aceite, indicação e extrato), conferindo também o que cada um **não** pode ver nem fazer.

## Estrutura

```
supabase/
  migrations/   esquema, permissões (RLS) e funções do fluxo
  seed.sql      catálogo da ISG e dados de exemplo
  tests/        teste do banco
src/
  app/(app)/comercial   nível 1 · funil, oportunidades e propostas
  app/(app)/cadastro    nível 1 · empresas, unidades, contatos, fornecedores
  app/(app)/parceiros   nível 1 · parceiros comissionados
  app/(app)/config      nível 1 · catálogo e faixas de preço
  app/(app)/parceiro    portal do parceiro comercial
  app/proposta/[id]     versão da proposta para o cliente
  app/conta/seguranca   cadastro da verificação em duas etapas
  app/(app)/isg         nível 1 · operação
  app/(app)/fornecedor  nível 2 · gestão da clínica
  app/(app)/medico      nível 2 · médico
  app/(app)/tecnico     nível 2 · técnico
  app/(app)/cliente     nível 3 · dono e RH
  app/f/[token]         nível 3 · funcionário (link sem senha)
  lib/esocial           transmissão ao eSocial (troca de provedor isolada)
  lib/sessao.ts         usuário, vínculos e papel em uso
scripts/setup-demo.mjs  cria os usuários de demonstração
```

## Próximas fatias

1. **Bloco C:** contrato a partir da proposta aceita, estados do cliente, implantação única com checklist, revisão comercial por mudança de vidas
2. **Bloco D (restante):** documentos com vencimento, treinamentos e EPI, central de solicitações com SLA, mudança de função, desligamento, afastamento e acidente com CAT, procurações do eSocial
3. **Bloco E:** motor de faturamento, fatura única com as quatro visões, relatório mensal, saúde da conta, retenção, automações e painéis
4. Integrações contratadas: gateway de cobrança com NFS-e, assinatura eletrônica, mensageria do eSocial
