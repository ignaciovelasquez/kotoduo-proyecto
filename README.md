# Sistema Web PWA KOTODUO (`kotoduo.cl`)

Sistema de gestión operativa para taller textil y gráfico, dividido en:

- `back-kotoduo/`: API REST en **Django 5.2 + Django REST Framework + PostgreSQL 16** (JWT + cookie `HttpOnly; SameSite=Strict`, Argon2id, RBAC/BOLA, Quality Gate `HTTP 409`, carga segura a Sanity.io con fallback local, auditoría inmutable `HTTP 405` y OpenAPI/Swagger).
- `front-kotoduo/`: Aplicación **Next.js 14 (App Router) + TypeScript + Tailwind CSS + PWA** instalable (`manifest.json`, `sw.js`, íconos PNG 192x192 y 512x512) con proxy `rewrites` hacia el backend.

---

## 1. Requisitos previos

- **Python 3.12+** (verificado localmente con Python 3.14)
- **Node.js 20+** y `npm`
- **PostgreSQL 16** (opcional en local: si se omite `DATABASE_URL`, Django usa `db.sqlite3`)

---

## 2. Levantar en entorno local (`localhost`)

### A. Backend (`back-kotoduo`)

1. Crear/activar entorno virtual e instalar dependencias:

```bash
cd back-kotoduo
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

2. Configurar variables de entorno copiando `.env.example` a `.env`:

```bash
cp .env.example .env
```

Para entorno HTTP en `localhost` asegúrate de tener en `back-kotoduo/.env`:

```env
DJANGO_DEBUG=True
DJANGO_SECRET_KEY=dev-local-kotoduo-secret-key-no-usar-en-produccion-2026-9f3a8c
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
AUTH_COOKIE_SECURE=False
TRUST_X_FORWARDED_FOR=True
DJANGO_SECURE_SSL_REDIRECT=False
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
CSRF_TRUSTED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
SERVE_LOCAL_MEDIA=True
DOCS_PUBLIC=True
```

3. Ejecutar migraciones, cargar datos semilla (`seed`) y levantar el servidor:

```bash
python manage.py migrate --noinput
python manage.py seed
python manage.py runserver 127.0.0.1:8000
```

- API disponible en: `http://127.0.0.1:8000/api/`
- Documentación Swagger / OpenAPI: `http://127.0.0.1:8000/api/docs/`

Cuentas iniciales generadas por `seed` (contraseña común configurable con `SEED_PASSWORD`, por defecto `Kotoduo2026!`):
- **ADMIN:** `admin@kotoduo.test`
- **VENDEDOR:** `vendedor@kotoduo.test`
- **OPERARIO (CORTE):** `operario.corte@kotoduo.test`
- **OPERARIO (SUBLIMACIÓN):** `operario.sublimacion@kotoduo.test`
- **OPERARIO (BORDADO):** `operario.bordado@kotoduo.test`

---

### B. Frontend (`front-kotoduo`)

En otra terminal:

```bash
cd front-kotoduo
cp .env.example .env.local
npm install
npm run dev
```

Abre **`http://localhost:3000`** en tu navegador. El proxy `rewrites` en `next.config.mjs` redirige automáticamente `/api/*` y `/media/*` hacia `http://127.0.0.1:8000`, preservando las cookies `HttpOnly; SameSite=Strict`.

---

## 3. Pruebas automatizadas (`pytest`: CP-01 a CP-12)

Desde `back-kotoduo/`:

```bash
.\.venv\Scripts\python.exe -m pytest -v
```

---

## 4. Variables de entorno para despliegue en la nube

### Railway (`back-kotoduo` + PostgreSQL 16)
Configurar `Root Directory` en `back-kotoduo`. El `Procfile` ejecuta `migrate` en `release` y arranca `gunicorn`.

| Variable | Ejemplo / Descripción |
|---|---|
| `DJANGO_SECRET_KEY` | Clave aleatoria larga (>= 50 caracteres) |
| `DJANGO_DEBUG` | `False` |
| `DJANGO_ALLOWED_HOSTS` | `tu-backend.up.railway.app` |
| `DATABASE_URL` | Inyectada por el plugin PostgreSQL 16 de Railway |
| `AUTH_COOKIE_SECURE` | `True` |
| `TRUST_X_FORWARDED_FOR` | `True` |
| `DJANGO_SECURE_SSL_REDIRECT` | `True` |
| `CORS_ALLOWED_ORIGINS` | `https://tu-frontend.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | `https://tu-frontend.vercel.app` |
| `SANITY_PROJECT_ID` | ID del proyecto Sanity.io (opcional) |
| `SANITY_DATASET` | `production` |
| `SANITY_API_TOKEN` | Token con permiso de escritura de assets |

### Vercel (`front-kotoduo`)
Configurar `Root Directory` en `front-kotoduo`.

| Variable | Ejemplo / Descripción |
|---|---|
| `BACKEND_INTERNAL_URL` | `https://tu-backend.up.railway.app` |
| `NEXT_PUBLIC_API_URL` | `https://tu-backend.up.railway.app` |
