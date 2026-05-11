# Cabaz Admin Web

Frontend web em React + Tailwind para operação e monitorização do projeto.

## Comandos

```bash
cd apps/admin
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

## Notas

- O frontend legado está em `apps/admin/public-legacy`.
- O servidor `apps/api` tenta servir primeiro `apps/admin/dist` (novo frontend).
- Se `dist` não existir, faz fallback para `apps/admin/public`.
