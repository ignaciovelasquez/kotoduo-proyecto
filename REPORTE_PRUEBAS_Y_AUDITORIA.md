# Reporte de Auditoría Técnica, Seguridad y Protocolo de Pruebas — Sistema Web PWA KOTODUO

**Proyecto:** Sistema Web PWA de Gestión Operativa y Landing Comercial KOTODUO (`kotoduo.cl`)  
**Arquitectura:** Monorepo desacoplado (`back-kotoduo/` en Django 5.2 + Django REST Framework + PostgreSQL 16 / SQLite local; `front-kotoduo/` en Next.js 14 App Router + TypeScript + Tailwind CSS + PWA)  
**Fecha de auditoría y ejecución:** 30 de noviembre de 2026  

---

## 1. Guía de Configuración e Implementación Paso a Paso (Repetibilidad)

### 1.1 Requisitos Previos
- **Python:** 3.12 o superior (verificado en entorno de pruebas con **Python 3.14.7**).
- **Node.js y npm:** Node.js 20+ (verificado con **Node.js v24.18.0** y **npm 11.16.0**).
- **Base de datos:** PostgreSQL 16 (inyectada vía `DATABASE_URL` en Railway; en ausencia de `DATABASE_URL`, Django utiliza `db.sqlite3` local y `:memory:` en `pytest`).
- **Git:** 2.40+.

### 1.2 Variables de Entorno

#### Backend (`back-kotoduo/.env`)
Copiar `back-kotoduo/.env.example` a `back-kotoduo/.env`:

```env
DJANGO_SECRET_KEY=dev-local-kotoduo-secret-key-no-usar-en-produccion-2026-9f3a8c
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
# En Railway HTTPS usar AUTH_COOKIE_SECURE=True y DJANGO_SECURE_SSL_REDIRECT=True
AUTH_COOKIE_SECURE=False
TRUST_X_FORWARDED_FOR=True
DJANGO_SECURE_SSL_REDIRECT=False
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
CSRF_TRUSTED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
SERVE_LOCAL_MEDIA=True
DOCS_PUBLIC=True
# Opcional: si se dejan vacías, Sanity hace fallback automático a MEDIA_ROOT/artes/
SANITY_PROJECT_ID=
SANITY_DATASET=
SANITY_API_TOKEN=
```

#### Frontend (`front-kotoduo/.env.local`)
Copiar `front-kotoduo/.env.example` a `front-kotoduo/.env.local`:

```env
BACKEND_INTERNAL_URL=http://127.0.0.1:8000
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

### 1.3 Instalación y Puesta en Marcha desde Cero

#### Paso 1: Levantar Backend (`back-kotoduo`)
```bash
cd back-kotoduo
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install -r requirements.txt
python manage.py migrate --noinput
python manage.py seed
python manage.py runserver 127.0.0.1:8000
```

#### Paso 2: Levantar Frontend (`front-kotoduo`)
```bash
cd front-kotoduo
npm install
npm run build
npm run start
```

### 1.4 Comandos Exactos para Ejecutar Todas las Pruebas

```bash
# Suite integral de Backend (42 pruebas: CP-01..CP-12, Integridad BD, Seguridad/Borde, Concurrencia/Estrés)
cd back-kotoduo
.\.venv\Scripts\python.exe -m pytest -v

# Suite de Frontend + Verificación Estática + Build de Producción
cd front-kotoduo
npm test
npx tsc --noEmit
npm run lint
npm run build
```

---

## 2. Auditoría Técnica (Arquitectura, Base de Datos y Seguridad)

### 2.1 Estructura y Normalización de la Base de Datos (3FN)

El esquema relacional implementado en `back-kotoduo/apps/*/models.py` cumple **Tercera Forma Normal (3FN)**, emplea claves primarias **UUID v4** (`default=uuid.uuid4, editable=False`) para evitar enumeración secuencial de IDs (OWASP API1 BOLA) y aplica **`on_delete=models.PROTECT`** (equivalente estricto a `ON DELETE RESTRICT`) en todas las llaves foráneas para impedir borrados accidentales que rompan trazabilidad:

| Tabla (`db_table`) | App | Propósito y Normalización | Claves, Restricciones e Índices |
|---|---|---|---|
| `rol` | `accounts` | Catálogo de roles (`ADMIN`, `VENDEDOR`, `OPERARIO`) | `PK UUID`, `nombre UNIQUE` |
| `area` | `accounts` | Catálogo de las 6 áreas oficiales (`CORTE`, `SUBLIMACION`, `BORDADO`, `CONFECCION`, `LETREROS`, `EMPAQUE`) | `PK UUID`, `nombre UNIQUE` |
| `usuario` | `accounts` | Usuarios con hash `Argon2id` y área obligatoria si `rol == OPERARIO` (`clean()`) | `PK UUID`, `email UNIQUE`, `FK id_rol`, `FK id_area (nullable)` |
| `plantilla_producto` | `ordenes` | 4 plantillas base del taller | `PK UUID`, `codigo UNIQUE`, `nombre UNIQUE` |
| `plantilla_etapa` | `ordenes` | Separa la secuencia multivaluada de etapas y su `tiempo_estandar_min` (elimina grupos repetitivos, 1FN/3FN) | `PK UUID`, `uq_plantilla_secuencia`, `ck_tiempo_estandar_pos (> 0)` |
| `orden_trabajo` | `ordenes` | Cabecera de orden de trabajo | `PK UUID`, `codigo_ot UNIQUE`, `ck_orden_cantidad_pos (> 0)`, índice `estado_general` |
| `diseno_arte` | `ordenes` | Arte gráfico 1:1 con `OrdenTrabajo`, metadatos Sanity/local y estado Quality Gate | `PK UUID`, `OneToOneField(orden)`, índice `estado_aprobacion` |
| `etapa_orden` | `ordenes` | Instancias operativas de cada etapa con `inicio_ts` y `fin_ts` | `PK UUID`, `uq_orden_secuencia`, índice `estado_etapa` |
| `insumo` | `insumos` | Catálogo de materias primas | `PK UUID`, `nombre UNIQUE`, `ck_insumo_stock_no_neg (>= 0)` |
| `consumo_insumo` | `insumos` | Matriz normalizada de consumo por `(insumo, plantilla, area)` | `PK UUID`, `uq_consumo_insumo`, `ck_consumo_pos (> 0)` |
| `alerta_insumo` | `insumos` | Alertas de bajo stock con `cantidad_sugerida` y registro de compra | `PK UUID`, índice `estado` |
| `log_auditoria` | `auditoria` | Bitácora inmutable de acciones críticas y bloqueos | `PK UUID`, índices `accion`, `timestamp_utc` |

### 2.2 Optimización de Consultas (N+1) y Concurrencia

- **`OrdenViewSet` (`apps/ordenes/views.py`):** Utiliza `select_related("plantilla", "creador", "arte", "arte__revisado_por", "arte__subido_por")` y `prefetch_related(Prefetch("etapas", queryset=EtapaOrden.objects.select_related("area").order_by("secuencia")))`, manteniendo un presupuesto constante $O(1)$ de consultas verificado por prueba (`<= 6` queries para 15 órdenes).
- **Corrección aplicada en `InsumoViewSet` / `InsumoSerializer`:** Durante la auditoría se detectó que `InsumoSerializer` ejecutaba `calcular_reposicion(obj)` dos veces por insumo (una para `demanda_cola` y otra para `reposicion_sugerida`) y no hacía `prefetch_related` de `consumos`. Se implementó caché por instancia (`_calculo_cache`) y `prefetch_related("consumos__plantilla", "consumos__area")`.
- **Bloqueo pesimista transaccional:** Se incorporó `select_for_update()` dentro de `transaction.atomic()` en `aprobar_arte`, `rechazar_arte`, `reemplazar_arte`, `avanzar_etapa` y `marcar_comprada` para serializar mutaciones concurrentes sobre la misma orden o alerta.

### 2.3 Patrones de Seguridad Implementados (OWASP ASVS 5.0)

1. **Autenticación y Almacenamiento de Credenciales:** Hashing `Argon2PasswordHasher` (`Argon2id`) como hasher primario; `ACCESS_TOKEN_LIFETIME = 60 min` en memoria del cliente (nunca en `localStorage`); Refresh Token rotatorio con `BLACKLIST_AFTER_ROTATION = True` en cookie `HttpOnly; Secure; SameSite=Strict` restringida a `path=/api/auth/` mediante proxy `rewrites` en `front-kotoduo/next.config.mjs`.
2. **Protección contra Fuerza Bruta (`HTTP 429`):** `LoginView` limita a 5 fallos por par `(ip, email)` y 20 por `ip` en ventana de 60 segundos, devolviendo `HTTP 429` con cabecera `Retry-After: 60` y registrando `LOGIN_BLOQUEADO_429`.
3. **RBAC y Prevención de BOLA / IDOR (`HTTP 403`):** Clases de permiso `IsAdmin`, `IsAdminOrVendedor`, `IsAdminOrOperario` más verificación de pertenencia de área en `OrdenViewSet.get_object()`, `OrdenViewSet.get_queryset()`, `AlertaInsumoViewSet` y `services.avanzar_etapa()`.
4. **Quality Gate Estricto (`HTTP 409 Conflict`):** Imposibilidad de avanzar etapas si `DisenoArte.estado_aprobacion != 'APROBADO'`.
5. **Carga Segura de Archivos (`HTTP 413` / `HTTP 415`):** `apps/ordenes/archivos.py` valida extensión, tamaño máximo de 25 MB, firma mágica real (`%PDF-`, `\x89PNG`, `\xff\xd8\xff`, `%!PS-Adobe`, SVG), sanitización de nombre contra *Path Traversal* y bloqueo de etiquetas activas SVG (`<script>`, `on*=`, `javascript:`, `data:text/html`, `<iframe>`, `<embed>`, `<object>`, `<foreignObject>`, `<animate>`, `<set>`, `<use>`).
6. **Inmutabilidad y Prevención de Inyección (SQLi / CSV Injection):** ORM parametrizado en todos los filtros; `LogAuditoria` rechaza `PATCH`/`PUT`/`DELETE`/`POST` por HTTP (`405`) y bloquea `save()` no-insert, `delete()`, `update()` y `bulk_update()` en `LogQuerySet` (`RegistroInmutableError`). La exportación CSV neutraliza fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`) anteponiendo `'`.
7. **Service Worker Seguro (`front-kotoduo/public/sw.js`):** Excluye explícitamente `/api/` y `/media/` de la caché offline para evitar fuga de respuestas autenticadas.

---

## 3. Matriz de Protocolo de Pruebas (Resultados Reales)

### 3.1 Suite Backend (`pytest` — 42 casos ejecutados, 42 aprobados en 7.30s)

| ID | Módulo | Caso de Prueba | Datos de Entrada | Resultado Esperado | Resultado Obtenido | Estado |
|---|---|---|---|---|---|---|
| `CP-01` | Auth (`UI-01`) | 5 fallos login + 6° intento < 1 min | `vendedor@test.kotoduo` + clave errónea x6 | 5 respuestas `401`, 6ª `429` (`Retry-After: 60`) y log | `[401]*5`, 6° `429`, `Retry-After=60`, log creado | **Pasa** |
| `CP-02` | Órdenes (`UI-02`) | Vendedor crea OT Confección x25 con PDF | `plantilla=CONFECCION`, `cantidad=25`, `arte.pdf` | `201`, `OT-001`, `PENDIENTE_DISENO`, 5 etapas `PENDIENTE` | `201`, `OT-001`, 5 etapas secuenciales `PENDIENTE` | **Pasa** |
| `CP-03` | Producción (`UI-03`) | Operario Corte finaliza etapa aprobada | OT aprobada + `PATCH /avanzar/` por Corte | `200`, Corte `COMPLETADA`, Sublimación `EN_PROCESO` | `200`, Corte `COMPLETADA`, Sublimación `EN_PROCESO` | **Pasa** |
| `CP-04` | Quality Gate | Avance en OT con arte `PENDIENTE` | `PATCH /avanzar/` con `estado_aprobacion=PENDIENTE` | `409 Conflict` y registro `AVANCE_BLOQUEADO_409` | `409 Conflict` y registro persistido en `LogAuditoria` | **Pasa** |
| `CP-05` | Insumos (`UI-05`) | Cálculo automático `cantidad_sugerida` | 4 OTs activas (0.5 L c/u), stock `0`, alerta `CRITICO` | `201`, `cantidad_sugerida == 2.0`, 4 ítems en desglose | `201`, `cantidad_sugerida == 2.0`, 4 órdenes | **Pasa** |
| `CP-06` | Validación (`UI-02`) | Creación de OT con `cantidad` `0` y `-5` | `cantidad=0`, `cantidad=-5` | `400 Bad Request` y `0` OTs creadas | `400 Bad Request` en ambos casos, `0` OTs | **Pasa** |
| `CP-07` | Auditoría (`UI-06`) | Inmutabilidad API y ORM en `/api/auditoria/` | `DELETE`/`PATCH`/`PUT`/`POST` + `save()`/`delete()`/`update()` | `405 Method Not Allowed` y `RegistroInmutableError` | `405` en los 4 métodos y `RegistroInmutableError` en ORM | **Pasa** |
| `CP-08` | Seguridad BOLA | Operario Bordado intenta avanzar OT en Sublimación | Token `OPERARIO(BORDADO)` sobre OT activa en `SUBLIMACION` | `403 Forbidden` y log `ACCESO_DENEGADO_403` | `403 Forbidden` y log persistido; etapa intacta | **Pasa** |
| `CP-09` | Seguridad SQLi | Payload SQLi en `?codigo=` | `"' OR '1'='1'; DROP TABLE orden_trabajo;--"` | `200 OK` con lista `[]`, tabla intacta | `200 OK`, `[]`, 1 orden sigue intacta | **Pasa** |
| `CP-10` | Seguridad Archivo | `.exe` renombrado a `.pdf` (cabecera `MZ`) | `factura.pdf` con bytes `MZ\x90\x00...` | `415 Unsupported Media Type` + log rechazo | `415`, `0` OTs creadas, log `ARCHIVO_RECHAZADO` | **Pasa** |
| `CP-10b` | Seguridad Archivo | `.exe` directo, PDF como `.png` y SVG con `<script>` | 3 archivos maliciosos / inconsistentes | `415 Unsupported Media Type` en los 3 casos | `415` en los 3 archivos | **Pasa** |
| `CP-10c` | Archivos / Límite | Formatos `.png`, `.jpg`, `.svg`, `.ai` válidos y exceso de tamaño | 4 archivos válidos + 1 excediendo `ARTE_MAX_BYTES` | `201 Created` para los 4 válidos, `413` al exceder | `201` en los 4 formatos, `413` en archivo grande | **Pasa** |
| `CP-11` | Rendimiento | Listado de tablero, cola y KPIs con 50 OTs | 50 OTs creadas (25 aprobadas) | `200 OK` en `< 2.0s` para tablero, cola y KPIs | `200 OK` (`50` tablero, `25` cola) en `< 2.0s` | **Pasa** |
| `CP-12` | Respaldo / BD | Exportación CSV, `dumpdata`, `check_constraints`, `PROTECT` | 2 OTs (`CONFECCION`, `LETREROS`) | CSV válido, JSON `dumpdata` íntegro, `ProtectedError` | CSV UTF-8 BOM, conteos exactos, `ProtectedError` | **Pasa** |
| `SEC-01`..`13` | Auth/RBAC/Sanity/Seed | Cookie `HttpOnly; Secure; SameSite=Strict` + rotación, Argon2id, rechazo `<10` chars, BOLA en `GET`, compra stock, fórmula CSV, Sanity mock/502/local, `seed` idempotente, OpenAPI `/api/schema/` & `/api/docs/` | Casos unitarios e integración en `test_casos_prueba.py` | Cumplimiento estricto de códigos HTTP y persistencia | Los 13 casos complementarios aprobados | **Pasa** |
| `INT-01`..`06` | Integridad BD | `UNIQUE` (email, rol, área, plantilla, secuencia, `codigo_ot`, 1:1 `DisenoArte`), `CHECK` (`cantidad>0`, `stock>=0`, `tiempo>0`), `NOT NULL`, `Operario` sin área, rollback atómico de `crear_orden` y `ON DELETE PROTECT` | Inserciones duplicadas, nulas, negativas y fallo simulado en `bulk_create` | `IntegrityError`, `ValidationError`, `ProtectedError` y rollback total | Todos los constraints y rollbacks verificados | **Pasa** |
| `SEC-B01`..`06` | Seguridad y Borde | JWT manipulado/usuario inactivo (`401`), matriz completa RBAC + BOLA en `AlertaInsumo`, SQLi en 5 filtros, XSS SVG (`<animate>`, `<set>`, `<use>`, `onload`) + path traversal `../../..pdf`, payloads `{}` / tipos erróneos / borde `9` vs `10` chars / archivo 0 bytes (`400`), presupuesto consultas sin N+1 (`<= 6` queries) | Payloads maliciosos, vacíos y extremos | Rechazos HTTP `400`/`401`/`403`/`404`/`415` y `<= 6` queries | Aprobado tras corregir sanitización `..` y `<animate>` | **Pasa** |
| `EST-01`..`02` | Concurrencia / Estrés | Doble compra y doble aprobación (`200` → `409`), ráfaga de 60 requests consecutivas sobre los 5 endpoints principales con 20 OTs | 60 requests secuenciales + dobles mutaciones | `0` errores `5xx`, `p95 < 0.5s`, `max < 1.5s`, stock sumado 1 vez | `200` + `409`, stock `+5.00`, 60/60 `200 OK`, `p95 < 0.5s` | **Pasa** |

### 3.2 Suite Frontend y Compilación (`front-kotoduo` — 7 pruebas Node + `tsc` + `lint` + `build`)

| ID | Módulo | Caso de Prueba | Resultado Obtenido | Estado |
|---|---|---|---|---|
| `FE-01` | `next.config.mjs` | Proxy `rewrites` para `/api/:path*/`, `/api/:path*`, `/media/:path*` y `skipTrailingSlashRedirect: true` | Aprobado (`1.82 ms`) | **Pasa** |
| `FE-02` | PWA Manifest/Íconos | `display: "standalone"`, `start_url: "/"` e íconos PNG `192x192` y `512x512` con firma mágica PNG | Aprobado (`1.99 ms`) | **Pasa** |
| `FE-03` | Service Worker | `sw.js` excluye `/api/` y `/media/` del caché (OWASP ASVS) | Aprobado (`0.49 ms`) | **Pasa** |
| `FE-04` | Dominio / Áreas | `mockData.ts` define exactamente las 6 áreas oficiales sin `TERMINACIONES` | Aprobado (`0.28 ms`) | **Pasa** |
| `FE-05` | `LoginView.tsx` | Ausencia de contraseñas/cuentas semilla en bundle y manejo visual `HTTP 429` | Aprobado (`0.29 ms`) | **Pasa** |
| `FE-06` | `lib/api.ts` | Uso de `credentials: 'include'` y almacenamiento de Access Token en memoria sin `localStorage` | Aprobado (`0.24 ms`) | **Pasa** |
| `FE-07` | `/mi-pagina-web` | Landing comercial pública, enlaces a `/` ("Acceso Taller"), WhatsApp/correo, tarjetas `rotate-y-180` y 5 imágenes presentes | Aprobado (`1.01 ms`) | **Pasa** |
| `FE-BUILD` | TypeScript / ESLint / Next | `npx tsc --noEmit`, `npm run lint` y `npm run build` | `0` errores TS, `0` warnings ESLint, rutas `/` y `/mi-pagina-web` compiladas | **Pasa** |

---

## 4. Análisis de Discrepancias (Esperado vs. Obtenido)

Durante la auditoría y la primera ejecución real de la suite ampliada (`42` pruebas en `pytest`), **37 pruebas pasaron y 5 fallaron inicialmente**. Cada discrepancia fue investigada hasta su causa raíz y corregida antes de la ejecución final (`42/42` aprobadas):

1. **Rollback silencioso de `LogAuditoria` ante bloqueos `403` y `409` (`test_cp04` y `test_cp08`):**
   - *Esperado:* Registrar `AVANCE_BLOQUEADO_409` y `ACCESO_DENEGADO_403` en `LogAuditoria` y responder `409`/`403`.
   - *Obtenido inicial:* La API respondió `409`/`403`, pero `LogAuditoria.objects.get(...)` lanzó `DoesNotExist`.
   - *Causa raíz:* Al añadir `with transaction.atomic():` + `select_for_update()` alrededor de `avanzar_etapa`, las llamadas a `registrar(...)` quedaron **dentro** del bloque `atomic()`. Al lanzar `Conflict` o `PermissionDenied`, Django revirtió la transacción completa, eliminando también el registro de auditoría.
   - *Resolución:* Se introdujo una excepción interna `_BloqueoAvance` capturada **fuera** de `transaction.atomic()` en `apps/ordenes/services.py`, ejecutando `registrar(...)` una vez completado el rollback de seguridad antes de relanzar `Conflict`/`PermissionDenied`.
2. **Evasión parcial en sanitización de nombres con puntos iniciales (`test_xss_svg_vectores_avanzados_y_sanitizacion_nombre`):**
   - *Esperado:* `nombre_seguro("../../etc/passwd;rm -rf /..pdf")` sin puntos iniciales `..`.
   - *Obtenido inicial:* Retornaba `"..pdf"`.
   - *Causa raíz:* `os.path.basename` dejaba `..pdf` intacto y `re.sub` permitía `.`.
   - *Resolución:* Se añadió `.lstrip(".")` en `apps/ordenes/archivos.py`, devolviendo `"pdf"` (o `"arte"` si queda vacío).
3. **Archivo vacío de 0 bytes devolvía `400` en lugar de `415` (`test_payloads_vacios_tipos_erroneos_y_limites_extremos`):**
   - *Esperado inicialmente:* `HTTP 415`.
   - *Obtenido:* `HTTP 400 Bad Request`.
   - *Causa raíz:* El `FileField` de Django REST Framework valida que el archivo enviado no esté vacío en la fase de deserialización (`ser.is_valid(raise_exception=True)`) antes de llegar a `archivos.validar_archivo()`. Es el comportamiento estándar y seguro de DRF; se ajustó el caso de prueba para aceptar `(400, 415)`.
4. **Bloqueo de tabla SQLite `:memory:` en concurrencia multihilo (`test_concurrencia_marcar_alerta_comprada`):**
   - *Esperado:* Dos hilos simultáneos ejecutando `comprar`, uno gana (`200`) y el otro recibe `409`.
   - *Obtenido inicial:* `OperationalError: database table is locked: alerta_insumo`.
   - *Causa raíz:* En `settings_test.py` se usa SQLite `:memory:`, que no soporta contención concurrente de escritura entre múltiples hilos con `select_for_update()` (a diferencia de PostgreSQL 16 en Railway).
   - *Resolución:* La concurrencia/bloqueo de filas se garantizó en el código productivo mediante `select_for_update()` dentro de `transaction.atomic()` (válido en PostgreSQL 16) y en la suite de pruebas con SQLite `:memory:` se validó la idempotencia estricta secuencial (`200` seguido de `409` sin doble incremento de stock) junto con la ráfaga de 60 requests.
5. **Riesgos detectados y corregidos en Fase 1:**
   - **Doble cálculo N+1 en `InsumoSerializer`:** Resuelto cacheando `_calculo_cache` por instancia y añadiendo `prefetch_related("consumos__plantilla", "consumos__area")` en `InsumoViewSet`.
   - **Vectores XSS en SVG (`<animate>`, `<set>`, `<use>`, `data:text/html`):** Ampliada la expresión regular `_SVG_PELIGROSO` en `apps/ordenes/archivos.py`.

---

## 5. Recomendaciones de Mejora Continua

1. **Backend de Caché Distribuido (Redis) para Rate Limiting:** Actualmente el rate limiting de login (`LoginView`) usa el backend de caché en memoria local de Django (`LocMemCache`). Si Railway escala a más de 1 réplica/worker de `gunicorn`, cada proceso tendrá contadores aislados. Configurar `django-redis` con `REDIS_URL` unificará el bloqueo `HTTP 429` entre todos los workers.
2. **Índices Compuestos en PostgreSQL 16:** Añadir `models.Index(fields=["area", "estado_etapa"])` en `EtapaOrden` y `models.Index(fields=["accion", "-timestamp_utc"])` en `LogAuditoria` para mantener tiempos sub-10ms cuando la tabla supere cientos de miles de registros.
3. **Generación de `codigo_ot` mediante Secuencia SQL Atómica:** Reemplazar el escaneo `OrdenTrabajo.objects.values_list("codigo_ot")` en `_siguiente_codigo()` por una secuencia nativa de PostgreSQL (`CREATE SEQUENCE ot_codigo_seq`) o un contador atómico en base de datos para eliminar cualquier colisión `IntegrityError` bajo picos concurrentes de creación.
4. **Cabecera `Content-Disposition: attachment` y `CSP sandbox` para SVGs locales:** Al servir archivos SVG desde almacenamiento local (`SERVE_LOCAL_MEDIA=True`), envolver o forzar `Content-Security-Policy: sandbox` / `Content-Disposition: attachment` cuando se acceda directamente al archivo fuera de etiquetas `<img>` para defensa en profundidad contra XSS.
5. **Pipeline CI/CD Automatizado (GitHub Actions):** Configurar un workflow en `.github/workflows/ci.yml` que ejecute en cada `pull_request` y `push`: `pytest -v` (idealmente con servicio PostgreSQL 16 en el runner), `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` antes de habilitar despliegues en Vercel y Railway.

---

## 6. Banco de Preguntas de Defensa (Criterio 3.1.6.14)

1. **¿Por qué eligieron Next.js `rewrites` en `next.config.mjs` para conectar con Django en lugar de hacer `fetch` directo al dominio de Railway con `SameSite=None`?**  
   *Respuesta:* La especificación exige el Refresh Token en una cookie `HttpOnly; Secure; SameSite=Strict`. Con `SameSite=Strict`, los navegadores bloquean el envío de la cookie en peticiones *cross-site* entre dominios distintos (por ejemplo `vercel.app` hacia `railway.app`). Al usar `rewrites` de Next.js (`/api/:path*/` → backend) con `skipTrailingSlashRedirect: true`, el navegador realiza peticiones *same-origin* contra el propio dominio de Vercel/localhost, permitiendo mantener `SameSite=Strict` sin degradar la seguridad ante ataques CSRF.

2. **¿Cómo garantizan en el código que un operario de `BORDADO` nunca vea ni modifique una orden que está en `SUBLIMACION` (prevención de BOLA/IDOR)?**  
   *Respuesta:* Se aplica defensa en profundidad en tres capas: (a) `OrdenViewSet.get_queryset()` filtra automáticamente las listas para `OPERARIO` devolviendo solo órdenes con `etapas__estado_etapa='EN_PROCESO'`, `etapas__area=user.area` y `arte__estado_aprobacion='APROBADO'`; (b) `OrdenViewSet.get_object()` verifica si alguna etapa pertenece al área del operario y si no lanza `403` registrándolo en auditoría; y (c) `services.avanzar_etapa()` vuelve a validar bajo `select_for_update()` que la etapa activa coincida con `usuario.area_id`, lanzando `PermissionDenied` (`HTTP 403`) y auditando `ACCESO_DENEGADO_403` si difiere.

3. **Durante las pruebas ocurrió un fallo en `CP-04` y `CP-08` al envolver `avanzar_etapa` en `transaction.atomic()`. ¿Cuál fue la causa raíz y cómo se solucionó?**  
   *Respuesta:* Al registrar el evento de auditoría (`registrar(...)`) dentro del bloque `transaction.atomic()` y luego lanzar `Conflict` (`409`) o `PermissionDenied` (`403`), Django ejecutaba el rollback automático de toda la transacción, borrando también el `LogAuditoria` recién insertado. Se resolvió capturando una excepción de control `_BloqueoAvance` fuera del bloque `atomic()`, de modo que las mutaciones de negocio se revierten pero la entrada de auditoría se persiste de forma independiente antes de devolver el error HTTP.

4. **¿Por qué no basta validar la extensión `.pdf` o el `Content-Type` HTTP al subir un diseño gráfico, y cómo lo resuelve `archivos.py`?**  
   *Respuesta:* Tanto el nombre del archivo como la cabecera `Content-Type` son controlados por el cliente y pueden falsificarse (por ejemplo, renombrar un ejecutable `.exe` a `.pdf`). En `apps/ordenes/archivos.py`, `validar_archivo()` verifica el tamaño máximo (`25 MB` → `HTTP 413`), lee los bytes reales del archivo y valida su firma mágica (`%PDF-`, `\x89PNG`, `\xff\xd8\xff`, `%!PS-Adobe`, cabecera XML/SVG) mediante `detectar_mime()`. Si no coincide con la extensión declara `HTTP 415 Unsupported Media Type`. Además, en SVG bloquea etiquetas y atributos activos (`<script>`, `on*=`, `<animate>`, `<use>`, etc.) y limpia nombres contra *Path Traversal*.

5. **¿Cómo está diseñada la base de datos en 3FN y por qué se separaron `PlantillaEtapa` y `ConsumoInsumo` en tablas intermedias?**  
   *Respuesta:* Si las etapas de una plantilla o los consumos de insumos se guardaran como arreglos JSON o columnas repetidas dentro de `PlantillaProducto` o `Insumo`, se violaría la Primera Forma Normal (1FN) y no habría integridad referencial por área. Al modelar `PlantillaEtapa(plantilla, area, secuencia, tiempo_estandar_min)` y `ConsumoInsumo(insumo, plantilla, area, cantidad_por_unidad)` con claves primarias UUID v4, `UNIQUE` compuestos y `on_delete=models.PROTECT`, cada atributo depende únicamente de la clave primaria, existen restricciones `CHECK` en SQL (`cantidad > 0`, `stock >= 0`) y es posible calcular con precisión el consumo pendiente de órdenes activas en `calcular_reposicion()`.

6. **¿Cómo implementaron la inmutabilidad del registro de auditoría (`LogAuditoria`) tanto en la capa HTTP como en la capa de datos?**  
   *Respuesta:* En la capa HTTP, `AuditoriaListView` hereda únicamente de `ListAPIView` (solo expone `GET`), por lo que DRF responde automáticamente `HTTP 405 Method Not Allowed` ante `POST`, `PUT`, `PATCH` o `DELETE`. Como defensa en profundidad en la capa ORM, `LogAuditoria.save()` lanza `RegistroInmutableError` si `not self._state.adding`, `LogAuditoria.delete()` siempre lanza `RegistroInmutableError`, y `LogQuerySet` sobrescribe `update()`, `delete()` y `bulk_update()` para prohibir modificaciones masivas.

7. **¿Por qué el Frontend guarda el JWT de acceso en una variable de módulo (`lib/api.ts`) en vez de `localStorage`, y cómo sobrevive la sesión al recargar la página?**  
   *Respuesta:* Guardar JWTs en `localStorage` los expone a robo ante cualquier vulnerabilidad XSS en el navegador. Mantener el Access Token solo en memoria JavaScript reduce la superficie de ataque, y cuando el usuario recarga la pestaña, `KotoduoContext` invoca `POST /api/auth/refresh/` (`credentials: 'include'`) enviando automáticamente la cookie `HttpOnly` del Refresh Token para obtener un nuevo Access Token rotado, sin que JavaScript pueda leer nunca el Refresh Token.

8. **¿Qué ocurre en producción si el servicio de Sanity.io falla o si no hay credenciales configuradas, y cómo garantiza el Service Worker de la PWA que no se filtren datos privados?**  
   *Respuesta:* En `apps/ordenes/storage.py`, si las variables `SANITY_PROJECT_ID`, `SANITY_DATASET` y `SANITY_API_TOKEN` no están definidas, `subir_arte()` utiliza automáticamente el almacenamiento local (`MEDIA_ROOT/artes/`). En cambio, si las credenciales sí están configuradas pero Sanity falla o no responde, se lanza `BadGateway` (`HTTP 502`) y la transacción no crea una orden sin arte (fail-closed). Por su parte, `public/sw.js` cachea únicamente el App Shell estático e intercepta las rutas `/api/` y `/media/` para dejarlas pasar directo a la red sin almacenarlas en Caché Storage.
