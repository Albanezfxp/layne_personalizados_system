# Layne Personalizados

E-commerce de personalizados com painel administrativo.

- `frontend/` — React + Vite + TypeScript
- `backend/` — NestJS + Prisma (rotas sob `/api`)
- PostgreSQL 16

## Rodando com Docker (qualquer máquina)

Só precisa do Docker com o Compose.

```bash
cp .env.example .env      # preencha R2, ADMIN_EMAIL, ADMIN_PASSWORD e JWT_SECRET
docker compose up --build
```

Site e painel: <http://localhost:8080> (porta em `WEB_PORT`).

Ao subir, o serviço `init` aplica as migrations. Em banco vazio, também carrega o
catálogo e o frete iniciais; dados já existentes não são sobrescritos.

O envio de artes vai direto para o Cloudflare R2: o CORS do bucket precisa liberar o
endereço do site.

Para acessar por outro endereço que não seja `localhost`, defina `PUBLIC_URL` no `.env`.
Este compose é para uso local: publicar na internet exige HTTPS e HTTP/2 na frente.

## Desenvolvimento

```bash
docker compose up -d db   # só o banco, em localhost:5433

# terminal 1
cd backend
cp .env.example .env      # use DATABASE_URL=postgresql://layne:layne_dev@localhost:5433/layne
npm install
npx prisma migrate deploy
npm run start:dev

# terminal 2
cd frontend
npm install
npm run dev
```

O Vite (porta 5173) encaminha `/api/*` para `http://localhost:3000`.

Health check: `GET /api/health`
