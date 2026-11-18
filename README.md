# layne_persnoalizados

Monorepo simples com:

- `frontend/` — React + Vite + TypeScript (porta 5173)
- `backend/` — NestJS (porta 3000, rotas sob `/api`)

## Rodando em desenvolvimento

```bash
# terminal 1
cd backend
npm run start:dev

# terminal 2
cd frontend
npm run dev
```

O Vite encaminha `/api/*` para `http://localhost:3000`, então no front basta chamar `api('/health')` (ver `frontend/src/services/api.ts`).

Health check: `GET http://localhost:3000/api/health`
