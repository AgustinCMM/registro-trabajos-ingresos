# Rendimium

Aplicación web **full stack** para registrar y organizar trabajos, jornadas laborales y cobros, consultar horas trabajadas, ingresos concretos y rendimiento por hora, y acelerar el alta de registros mediante interpretación de texto plano con inteligencia artificial.

---

## Tabla de contenidos

- [¿Qué es Rendimium?](#qué-es-rendimium)
- [Funcionalidades principales](#funcionalidades-principales)
- [Tecnologías utilizadas](#tecnologías-utilizadas)
- [Arquitectura y estructura del proyecto](#arquitectura-y-estructura-del-proyecto)
- [Modelo de datos y reglas de negocio](#modelo-de-datos-y-reglas-de-negocio)
- [Rutas y endpoints](#rutas-y-endpoints)
- [Diagrama de casos de uso](#diagrama-de-casos-de-uso)
- [Diagrama de flujo](#diagrama-de-flujo)
- [Instalación y puesta en marcha](#instalación-y-puesta-en-marcha)
- [Comprobaciones y despliegue](#comprobaciones-y-despliegue)

---

## ¿Qué es Rendimium?

**Rendimium** nace para centralizar el seguimiento operativo y económico de distintas modalidades de trabajo (**Asalariado**, **Proyecto**, **Evento** y **Servicio**). A diferencia de una hoja de cálculo genérica, separa claramente:

- **Datos concretos consolidados**: minutos cerrados de jornada (descontando descansos y contemplando cruces de medianoche) y cobros recibidos (`PAID`) para calcular el rendimiento real por hora (`€/h`).
- **Estimaciones y datos pendientes**: tarifas por hora, ingresos acordados, cobros pendientes (`PENDING`) o anulados (`CANCELLED`), y jornadas/cobros incompletos (`hasPendingData`) que pueden completarse posteriormente sin bloquear el registro inicial.
- **Carga asistida con IA**: autocompletado de formularios individuales (trabajo, jornada o cobro) y una página dedicada (`/assistant`) para transformar descripciones en texto plano en uno o varios trabajos completos con sus jornadas y cobros tras revisión manual del usuario.

---

## Funcionalidades principales

- **Autenticación y cuenta**: registro, inicio de sesión con JWT, recuperación y restablecimiento de contraseña por correo (Brevo), y edición de perfil (`/profile`).
- **Panel principal (`/dashboard`) y listado (`/jobs`)**: resumen mensual agrupado por actividad (horas/minutos, ingresos concretos y rendimiento), filtros por tipo, estado y búsqueda, y creación rápida de trabajos.
- **Detalle de trabajo (`/jobs/:slug`)**: métricas principales, comparativa con importes o tarifas acordadas, CRUD de jornadas y cobros, cambio de estado, detección de datos incompletos y borrado seguro con confirmación.
- **Asistente IA (`/assistant` y formularios)**:
  - Autocompletado en modales de trabajo, jornada y cobro.
  - Carga en lote desde texto libre con vista previa editable y guardado atómico en base de datos.
- **Administración (`/admin`)**: accesible únicamente para cuentas `ADMIN`, con búsqueda, filtrado, ordenación, cambio de rol y activación/desactivación de usuarios, protegiendo al administrador propietario (`PROTECTED_ADMIN_EMAIL`) y evitando dejar el sistema sin administradores activos.
- **Diseño responsive**: interfaz adaptada a escritorio, tablet y móvil con navegación lateral colapsable en menú superior.

---

## Tecnologías utilizadas

### Frontend (`frontend/`)
- **React 19** (`^19.3.1`) y **TypeScript** (`~6.0.3`)
- **Vite** (`^8.4.0`) y `@vitejs/plugin-react`
- **React Router DOM** (`^7.18.7`) para enrutamiento SPA
- **ESLint** (`^10.15.0`), `typescript-eslint`, `eslint-plugin-react-hooks` y `eslint-plugin-react-refresh`
- CSS personalizado en `src/App.css` e `src/index.css`

### Backend (`backend/`)
- **Node.js** con **Express 5** (`^5.3.0`) y **TypeScript** (`^7.0.2`)
- **tsx** (`^4.23.15`) para ejecución directa en TypeScript
- **PostgreSQL** (`>= 15`) mediante **Prisma ORM v8 (RC)** (`@prisma/orm-postgres ^8.0.0-rc.25`, `prisma ^8.0.0-rc.36`)
- **Autenticación y seguridad**: `jsonwebtoken` (`^9.0.3`) y `bcryptjs` (`^3.0.3`)
- **Inteligencia Artificial**: `groq-sdk` (`^1.6.0`, modelo `openai/gpt-oss-20b`)
- **Correo transaccional**: API HTTP v3 de **Brevo** (`https://api.brevo.com/v3/smtp/email`)
- **Otros**: `cors` (`^2.8.6`) y `dotenv` (`^18.0.10`)

### Despliegue
- **Frontend**: Vercel (`frontend/vercel.json` para reescritura SPA hacia `/index.html`)
- **Backend**: Render (CORS configurado con `FRONTEND_URL` y `http://localhost:5173`)
- **Base de datos**: PostgreSQL (compatible con Supabase u otra instancia PostgreSQL >= 15 vía `DATABASE_URL`)

---

## Arquitectura y estructura del proyecto

El backend sigue una arquitectura estricta en **5 capas**:

1. **Entrypoint (`backend/index.ts`)**: configuración de Express, CORS, JSON parser y montaje de routers.
2. **Rutas (`backend/src/routers/*.route.ts`)**: definición de endpoints y middlewares (`validateUserToken`, `checkRole`).
3. **Controladores (`backend/src/controllers/*.controller.ts`)**: manejo de `req`/`res`, códigos HTTP y delegación a servicios.
4. **Servicios (`backend/src/services/*.service.ts`)**: validaciones, reglas de negocio, hashing, JWT y cálculos.
5. **Modelos (`backend/src/models/*.model.ts`)**: acceso exclusivo a PostgreSQL mediante Prisma v8 (`db.orm` y `db.transaction`).

```text
registro-trabajos-ingresos/
├── backend/
│   ├── index.ts
│   ├── prisma.config.ts
│   ├── prisma-8.md
│   ├── .env.example
│   ├── migrations/
│   └── src/
│       ├── controllers/       # ai, job, payment, user, workday
│       ├── middlewares/       # validateUserToken, checkRole
│       ├── models/            # Acceso a Prisma v8 (db.orm)
│       ├── prisma/            # contract.prisma, contract.json, contract.d.ts, db.ts
│       ├── routers/           # /users, /jobs, /workdays, /payments, /ai
│       ├── scripts/           # protect-admin.ts
│       ├── services/          # Lógica de negocio, mail, token, IA
│       └── utils/             # metrics.util, password.util, parsers Groq
└── frontend/
    ├── vercel.json
    ├── vite.config.ts
    ├── public/                # Logo e iconos estáticos
    └── src/
        ├── App.tsx            # Enrutado principal y PrivateRoute
        ├── App.css
        ├── index.css
        ├── components/        # Páginas, AppShell, modales y secciones
        ├── constants/         # Reglas compartidas (p. ej. contraseña)
        ├── context/           # Contexto de usuario autenticado
        ├── services/          # apiClient y clientes HTTP por dominio
        ├── types/             # Contratos TypeScript
        └── utils/             # Formateo de horas y minutos
```

---

## Modelo de datos y reglas de negocio

Definido en `backend/src/prisma/contract.prisma`:

- **`User`**: `id`, `name`, `username` (único), `email` (único), `password`, `role` (`USER` | `ADMIN`), `isActive`, `isProtectedAdmin`, campos de recuperación (`resetTokenHash`, `resetTokenExpiresAt`), contadores de uso IA (`aiUsageCount`, `aiUsageMonth`), `lastLogin`, `createdAt`.
- **`Job`**: pertenece a un `User`. Campos: `title`, `type` (`EVENT`, `PROJECT`, `EMPLOYMENT`, `SERVICE`), `clientName`, `hourlyRate`, `expectedIncome`, `status` (`ACTIVE`, `PAUSED`, `COMPLETED`, `ARCHIVED`), `hasPendingData`, `notes`.
- **`Workday`**: pertenece a un `User` y a un `Job`. Campos: `workDate`, `startTime`, `endTime`, `breakMinutes`, `minutes`, `isIncomplete`, `description`. Si `endTime <= startTime`, se calcula el cruce de medianoche (`+24 h`) descontando `breakMinutes`.
- **`Payment`**: pertenece a un `User` y a un `Job`. Campos: `amount`, `status` (`PENDING`, `PAID`, `CANCELLED`), `method` (`CASH`, `TRANSFER` o nulo), `isIncomplete`, `dueDate`, `paidAt`, `notes`.

### Reglas clave
- **Aislamiento de datos**: toda operación sobre trabajos, jornadas y cobros verifica `userId` en el backend.
- **Seguridad en cliente**: `localStorage` almacena únicamente el `token` JWT; la identidad y el `role` vigente se obtienen siempre desde `GET /users/me` y se revalidan en base de datos en cada petición protegida.
- **Métricas**:
  - Las horas mostradas en UI se formatean como horas y minutos (`X h Y min`), nunca en decimales.
  - Solo los cobros `PAID` con importe positivo cuentan como ingreso concreto.
  - Los importes pendientes/acordados y la estimación por tarifa horaria se mantienen separados como métricas secundarias.

---

## Rutas y endpoints

### Vistas del Frontend
| Ruta | Acceso | Descripción |
|---|---|---|
| `/login`, `/register` | Público | Acceso y creación de cuenta (`USER`) |
| `/forgot-password`, `/reset-password` | Público | Solicitud y restablecimiento de contraseña |
| `/dashboard` | Autenticado | Bienvenida, resumen mensual y trabajos recientes |
| `/jobs` | Autenticado | Listado filtrable y buscador de trabajos |
| `/jobs/:slug` | Autenticado | Detalle del trabajo, métricas, jornadas y cobros |
| `/assistant` | Autenticado | Carga en lote de trabajos/jornadas/cobros con IA |
| `/profile` | Autenticado | Edición de datos personales y contraseña |
| `/admin` | Solo `ADMIN` | Gestión de roles y estado de cuentas de usuario |

### Endpoints del Backend
| Prefijo | Endpoints principales | Protección |
|---|---|---|
| `/users` | `POST /register`, `POST /login`, `POST /forgot-password`, `POST /reset-password` | Público |
| `/users` | `GET /me`, `PUT /me` | `validateUserToken` |
| `/users` | `GET /all`, `PATCH /:id/role`, `PATCH /:id/status` | `validateUserToken` + `checkRole(["ADMIN"])` |
| `/jobs` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` | `validateUserToken` |
| `/workdays` | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` | `validateUserToken` |
| `/payments` | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` | `validateUserToken` |
| `/ai` | `POST /parse-form`, `POST /parse-batch`, `POST /apply-batch` | `validateUserToken` |

---

## Diagrama de casos de uso

```mermaid
flowchart LR
    Usuario(["Usuario autenticado"])
    Admin(["Administrador"])
    Visitante(["Usuario no autenticado"])

    subgraph Sistema["Rendimium"]
        subgraph Auth["Autenticación y perfil"]
            UC1(["Registrarse e iniciar sesión"])
            UC2(["Recuperar y restablecer contraseña"])
            UC3(["Consultar y editar perfil"])
        end

        subgraph Gestion["Gestión operativa y métricas"]
            UC4(["Consultar resumen mensual y panel"])
            UC5(["Crear, filtrar, editar y eliminar trabajos"])
            UC6(["Registrar y cerrar jornadas con descansos"])
            UC7(["Registrar y actualizar cobros"])
            UC8(["Consultar rendimiento real y métricas estimadas"])
        end

        subgraph IA["Asistente de IA"]
            UC9(["Autocompletar formulario desde texto"])
            UC10(["Interpretar, revisar y guardar lote de trabajos"])
        end

        subgraph Administracion["Administración de cuentas"]
            UC11(["Listar y filtrar usuarios"])
            UC12(["Cambiar rol USER o ADMIN"])
            UC13(["Activar o desactivar cuentas"])
        end
    end

    Visitante --> UC1
    Visitante --> UC2

    Usuario --> UC3
    Usuario --> UC4
    Usuario --> UC5
    Usuario --> UC6
    Usuario --> UC7
    Usuario --> UC8
    Usuario --> UC9
    Usuario --> UC10

    Admin -.->|hereda| Usuario
    Admin --> UC11
    Admin --> UC12
    Admin --> UC13
```

---

## Diagrama de flujo

```mermaid
flowchart TD
    Inicio(["Inicio en la aplicación"]) --> Token{"¿Existe token JWT válido?"}
    Token -- No --> Login["Pantalla Login / Registro / Recuperación"]
    Login --> AuthAPI["POST /users/login"]
    AuthAPI --> Token

    Token -- Sí --> Me["AppShell consulta GET /users/me"]
    Me --> Valido{"¿Cuenta activa y token válido?"}
    Valido -- No --> Limpiar["Limpiar token y redirigir a /login"]
    Valido -- Sí --> Panel["Panel / Trabajos"]

    Panel --> Modo{"¿Cómo registra la actividad?"}
    Modo -- "Manual o modal con IA" --> FormModal["Formulario de Trabajo / Jornada / Cobro"]
    FormModal -- "Opcional: texto libre" --> ParseForm["POST /ai/parse-form"]
    ParseForm --> FormModal
    FormModal --> GuardarEntidad["POST o PATCH /jobs, /workdays o /payments"]

    Modo -- "Asistente IA en lote" --> Prompt["Describir trabajos, jornadas y cobros"]
    Prompt --> ParseBatch["POST /ai/parse-batch"]
    ParseBatch --> Revision["Revisar y ajustar borrador editable"]
    Revision --> ApplyBatch["POST /ai/apply-batch en transacción"]

    GuardarEntidad --> Sync["Recalcular minutos, cruces de medianoche y hasPendingData"]
    ApplyBatch --> Sync
    Sync --> Metricas["Actualizar métricas concretas, secundarias y resumen mensual"]
    Metricas --> Detalle["Vista detalle /jobs/:slug o /dashboard"]
```

---

## Instalación y puesta en marcha

### Requisitos previos
- **Node.js** (v20 o superior recomendado) y **npm**
- **PostgreSQL 15 o superior**
- Clave de API de **Groq** (`GROQ_API_KEY`) si deseas usar las funciones de IA
- Cuenta de **Brevo** (`BREVO_API_KEY`, `EMAIL_SENDER`) si deseas enviar correos de recuperación de contraseña

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd registro-trabajos-ingresos
```

### 2. Instalar dependencias

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 3. Configurar variables de entorno

En `backend/`, crea el archivo `.env` tomando como base `backend/.env.example`:

```bash
cp backend/.env.example backend/.env
```

Variables de `backend/.env`:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL (`>= 15`) |
| `JWT_SECRET` | Sí | Clave secreta para firmar y verificar los JWT |
| `PORT` | No | Puerto del servidor Express (por defecto `3000`) |
| `FRONTEND_URL` | Recomendada | URL del frontend para CORS y enlaces de recuperación |
| `PROTECTED_ADMIN_EMAIL` | Opcional | Email de la cuenta administradora propietaria |
| `GROQ_API_KEY` | Para IA | Clave de API de Groq para `/ai/*` |
| `BREVO_API_KEY` | Para correo | Clave API v3 de Brevo |
| `EMAIL_SENDER` | Para correo | Dirección remitente verificada en Brevo |
| `EMAIL_SENDER_NAME` | No | Nombre visible del remitente (por defecto `Rendimium`) |

En `frontend/`, si el backend no corre en `http://localhost:3000`, crea `frontend/.env` con:

```env
VITE_API_URL=http://localhost:3000
```

### 4. Base de datos y Prisma v8

Este proyecto usa **Prisma ORM v8** (`backend/prisma-8.md`). Desde `backend/`:

```bash
# Regenerar contract.json y contract.d.ts si modificas contract.prisma
npm run contract:emit

# Inicializar tablas o revisar estado de migraciones según prisma-8.md
npx prisma db init
npx prisma migration status
```

Para marcar la cuenta administradora protegida una vez creada (usando `PROTECTED_ADMIN_EMAIL` en `backend/.env`):

```bash
npm run admin:protect
```

### 5. Arrancar en desarrollo

En una terminal (backend):

```bash
cd backend
npm start
```

En otra terminal (frontend):

```bash
cd frontend
npm run dev
```

La aplicación quedará disponible habitualmente en `http://localhost:5173` y la API en `http://localhost:3000`.

---

## Comprobaciones y despliegue

### Comandos útiles de verificación

```bash
# Typecheck en backend
cd backend
npx tsc --noEmit

# Linter y build de producción en frontend
cd frontend
npm run lint
npm run build
```

### Despliegue en producción
- **Frontend (Vercel)**: directorio raíz `frontend/`, comando de build `npm run build`, salida `dist/`. Incluye `frontend/vercel.json` para resolver rutas SPA al recargar. Configurar la variable `VITE_API_URL` apuntando al backend en Render.
- **Backend (Render)**: directorio raíz `backend/`, comando de arranque `npm start` (o equivalente con `tsx index.ts`). Configurar `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL` (URL de Vercel sin barra final) y las claves de Groq/Brevo.
