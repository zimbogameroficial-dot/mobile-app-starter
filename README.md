# VEKI — Become Your Best Version

Plataforma mobile-first de evolução pessoal, autocuidado, fitness, hábitos e mentalidade.

## Stack
- React + TypeScript + Vite
- Tailwind CSS
- Supabase (autenticação e banco de dados, a configurar)

## Desenvolvimento local
```bash
npm install
cp .env.example .env.local
npm run dev
```

Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no ambiente local. Nunca publique chaves privadas ou service-role no frontend.

## Scripts
- `npm run dev` — desenvolvimento
- `npm run typecheck` — verificação TypeScript
- `npm run build` — build de produção

## Estado do projeto
Etapa inicial: identidade visual e landing page. Autenticação, persistência, checkout e assinaturas ainda serão implementados. A prévia do painel é demonstrativa e não representa dados reais nem pagamentos aprovados.

## Segurança
Ative RLS nas tabelas Supabase. Valide pagamentos exclusivamente no servidor por webhook autenticado. Não armazene dados de cartão.
