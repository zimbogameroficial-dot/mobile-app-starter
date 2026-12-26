# VEKI — Become Your Best Version

Plataforma mobile-first de evolução pessoal, autocuidado, fitness, hábitos e mentalidade.

## Stack
- React 18 + TypeScript + Vite
- Tailwind CSS
- Supabase Auth + Postgres + Row Level Security

## Configuração do Supabase
O cliente usa a URL e a chave pública Publishable fornecidas para este projeto como valores padrão. Se preferir configurar pelo ambiente, defina:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (aceita a chave pública `sb_publishable_...`)

Nunca use uma chave `service_role` ou secret no navegador.

### Preparar o banco
No Supabase, abra **SQL Editor** e execute, nesta ordem:
1. O conteúdo de `supabase/migrations/0001_initial_schema.sql`
2. O conteúdo de `supabase/migrations/0002_app_bootstrap.sql`

A segunda migração cria os registros iniciais de cada conta e a função segura que registra a conclusão de hábitos e concede XP. Sem executar as migrações, o login pode até funcionar, mas o painel não terá as tabelas e funções necessárias.

## Funcionalidades implementadas
- Landing page responsiva com identidade VEKI.
- Cadastro e login por e-mail e senha com Supabase Auth.
- Painel privado por usuário.
- Criação de hábitos nas áreas Appearance, Body e Mindset.
- Conclusão diária de hábitos com XP concedido no banco.
- Níveis e barra de progresso.
- Políticas RLS para separar os dados de cada conta.

## Ainda não ativado
- Checkout e cobrança Premium (aguarda escolha e credenciais do provedor de pagamento).
- Conteúdos premium, biblioteca completa de treinos e painel administrativo.
- Publicação e domínio de produção.

Os valores Premium exibidos são informativos; não há cobrança ativa. Não armazene dados de cartão no VEKI. A liberação de Premium deve ocorrer somente por webhook autenticado no servidor.

## Desenvolvimento local
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Scripts
- `npm run dev` — desenvolvimento
- `npm run typecheck` — verificação TypeScript
- `npm run build` — build de produção

O GitHub Actions executa a verificação de build a cada push na branch principal.
