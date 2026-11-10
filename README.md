# ISG · Plataforma de Gestão de SST

Sistema da ISG Gestão de SST com três níveis de acesso:

| Nível | Quem | O que faz nesta versão |
|---|---|---|
| 1 · ISG | Gestão da ISG | Caixa de entrada, gerar ordem de serviço, conferir ASO, devolver à clínica, transmitir ao eSocial |
| 2 · Fornecedor | Gestão da clínica, médico, técnico | Agendar exames, registrar o resultado do ASO com o PDF |
| 3 · Cliente | Dono, RH, funcionário | Admitir, acompanhar pedidos, ver funcionários; o funcionário faz o pré-cadastro e assina a ficha de EPI por um link, sem senha |

Esta é a **primeira fatia**: a base completa (banco, permissões, login) e o fluxo de admissão funcionando de ponta a ponta. As próximas fatias usam a mesma base.

## Tecnologia

- **Next.js 15** (App Router, Server Actions) e **TypeScript**
- **Supabase**: Postgres, autenticação e armazenamento de arquivos
- Hospedagem sugerida: **Vercel**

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

Tudo isso é verificado por `npm run test:db` (veja abaixo).

## Colocar no ar

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) (região São Paulo).
2. Aplique o banco. Duas opções:
   - **Pelo painel:** em *SQL Editor*, rode na ordem os três arquivos de `supabase/migrations/` e depois `supabase/seed.sql`.
   - **Pelo terminal:** `npx supabase link --project-ref SEU_REF`, depois `npx supabase db push`, e rode `supabase/seed.sql` no SQL Editor.
3. Em *Authentication → Providers*, deixe **Email** ativo. Em *Authentication → URL Configuration*, coloque o endereço do sistema em *Site URL*.

O `seed.sql` cria o catálogo de funções-modelo da ISG (riscos, exames, treinamentos e EPIs), a ISG, a Clínica Parceira Centro e a Empresa Exemplo Ltda com 10 funcionários fictícios.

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

## eSocial

A transmissão passa por `src/lib/esocial/provedor.ts`. Hoje roda em **modo simulado** (`ESOCIAL_PROVEDOR=simulado`): valida o essencial e devolve um recibo de teste, sem enviar nada ao governo. Ao contratar a API intermediária, implemente a interface `ProvedorESocial` nesse arquivo; nada mais precisa mudar. Os eventos já são gerados com os campos do leiaute (`exMedOcup`, `infoExpRisco`, código da Tabela 24 etc.) a partir dos fatos do sistema.

## Testes

```bash
npm run test:db     # banco, permissões e fluxo completo num Postgres local
npm run typecheck   # tipos do TypeScript
npm run build       # build de produção
```

`test:db` sobe um Postgres em memória (PGlite), aplica as migrações e o seed e percorre a admissão inteira como cada perfil, conferindo também o que cada um **não** pode ver nem fazer.

## Estrutura

```
supabase/
  migrations/   esquema, permissões (RLS) e funções do fluxo
  seed.sql      catálogo da ISG e dados de exemplo
  tests/        teste do banco
src/
  app/(app)/isg         nível 1 · ISG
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

1. Mudança de função, desligamento (regra do demissional da NR-7), afastamento e retorno, acidente com CAT
2. Envio automático do link e lembretes pelo WhatsApp
3. Leitura do PDF do ASO por IA para pré-preencher os campos, sempre com conferência humana
4. Painel do dono, pasta da fiscalização, documentos (PGR, PCMSO, laudos) e técnico com visitas e checklist
5. Questionário psicossocial anônimo
6. Implantação de cliente, contratos, fatura única e comissões dos indicadores
7. API intermediária do eSocial em produção
