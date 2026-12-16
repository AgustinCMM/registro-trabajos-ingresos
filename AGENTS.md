# AGENTS.md — Reglas del Proyecto

## 0. Contexto del proyecto y estado actual
- **Rendimium** es una aplicación full stack para organizar trabajos, jornadas y cobros, y consultar horas, ingresos y rendimiento.
- El frontend vive en `frontend/`: React 19, TypeScript, Vite y React Router. El backend vive en `backend/`: Node.js, Express 5 y TypeScript. La persistencia es PostgreSQL mediante Prisma ORM v8 (release candidate); Supabase puede alojar esa base, pero el código se conecta mediante `DATABASE_URL`.
- El frontend se despliega en Vercel y el backend en Render. Las rutas SPA de Vercel se resuelven con `frontend/vercel.json`; CORS del backend se configura con `FRONTEND_URL` y permite el origen local `http://localhost:5173`.
- La rama de trabajo actual es `dev`. `main` corresponde a la rama estable/de entrega. No hacer `push` ni merge a `main` sin confirmación explícita.
- A la fecha, la aplicación incluye autenticación y recuperación de contraseña; perfil; gestión de trabajos, jornadas y cobros; panel con resumen mensual; detalle individual del trabajo; administración de usuarios; modales de edición, creación y confirmación; autocompletado de formularios con IA y una página IA para interpretar y revisar lotes de trabajos antes de guardarlos; y diseño responsive. Clientes y sección general de cobros aparecen como opciones futuras en la navegación, no como pantallas funcionales completas. Antes de asumir que una capacidad está terminada, comprobar el código actual.
- La interfaz y los textos visibles están en español. La identidad visual usa navegación azul marino, acciones azules, superficies claras, bordes suaves y cards; respetar `frontend/src/App.css`, `frontend/src/index.css`, los componentes existentes y las imágenes de referencia aprobadas.
- No se ha configurado un workflow de GitHub Actions en `.github/` actualmente. No afirmar que existe CI automatizado ni asumir cómo están configurados los deploy hooks de Vercel/Render; comprobar el panel del proveedor cuando importe.

### Modelo funcional vigente
- Un `User` posee muchos `Job`, `Workday` y `Payment`. Cada jornada y cada cobro pertenecen tanto al usuario como a un trabajo; las operaciones deben verificar ambas relaciones para evitar acceso cruzado entre cuentas.
- Los cuatro tipos de trabajo son `EVENT`, `PROJECT`, `EMPLOYMENT` (etiqueta visible **Asalariado**) y `SERVICE` (etiqueta visible **Servicio**). No cambiar el enum de persistencia solo para cambiar el texto de UI.
- Los estados del trabajo en la base (`ACTIVE`, `PAUSED`, `COMPLETED`, `ARCHIVED`) son distintos de las etiquetas operativas derivadas que se muestran en tablas/cards (por ejemplo, Pendiente/Completo). No confundirlos ni cambiar su significado sin revisar servicios, modelos y UI.
- Los cobros usan `PENDING`, `PAID` o `CANCELLED`, y pueden tener medio `CASH` (Efectivo) o `TRANSFER` (Transferencia). El medio es opcional en datos existentes.
- Las jornadas almacenan duración en minutos, pueden estar incompletas y descuentan `breakMinutes`. Si la salida es igual o anterior a la entrada, revisar el cálculo como cruce de medianoche. En el frontend se presenta el tiempo como horas y minutos, no como decimales.
- Los ingresos concretos y las horas computables son la base de las métricas de rendimiento. Revisar `backend/src/utils/metrics.util.ts` y `frontend/src/utils/time.util.ts` antes de duplicar cálculos o formatos.
- Las métricas secundarias distinguen el ingreso acordado (restante tras los cobros recibidos) de la estimación calculada con tarifa por hora acordada y minutos trabajados. No mezclar lo pendiente de cobrar con el ingreso ya cobrado ni incluir cobros pendientes como ingreso concreto.
- La cuenta propietaria protegida se identifica mediante `PROTECTED_ADMIN_EMAIL`: debe conservar rol ADMIN y no poder desactivarse ni degradarse. No copiar su valor real a documentación o código. La protección debe existir en backend/modelo de datos; no confiar solo en ocultar botones en el frontend.

### Rutas y pantallas actuales
- Frontend: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/jobs`, `/jobs/:slug`, `/profile` y `/admin`.
- `/dashboard` muestra bienvenida, resumen mensual y trabajos. `/jobs` muestra la lista filtrable de trabajos. La fila/card completa lleva al detalle individual.
- Backend: routers montados en `/users`, `/jobs`, `/workdays`, `/payments` y `/ai`. La IA expone `/ai/parse-form`, `/ai/parse-batch` y `/ai/apply-batch`, siempre tras autenticación. Revisa `backend/index.ts` y los routers antes de añadir o modificar endpoints.
- Los formularios de trabajo, jornada y cobro pueden pedir una interpretación asistida; el usuario revisa y guarda manualmente sus valores. La página `/assistant` presenta una descripción libre, un borrador de lote editable y una confirmación tras guardar. No persistir una interpretación de IA sin la acción explícita de guardar.
- La navegación es compartida por `AppShell`; el enlace de Administración solo se ofrece a ADMIN, además de estar protegido por autorización del servidor. En móvil la barra pasa a encabezado superior y el menú se abre/cierra mediante el botón de la esquina superior derecha.
- La administración lista usuarios y permite cambios de rol/estado, preservando la cuenta protegida y evitando que el usuario actual se desactive a sí mismo.

## 1. Arquitectura y estructura
### Backend (`backend/`) — 5 capas estrictas
1. **Entrypoint (`index.ts`)**: Configuración del servidor, middlewares globales (`cors`, `express.json`) y montaje de routers. Sin lógica de negocio ni acceso a BD.
2. **Rutas (`src/routers/*.route.ts`)**: Definición de endpoints y encadenamiento de middlewares (`validateUserToken`, `checkRole`, etc.). Sin lógica de negocio.
3. **Controladores (`src/controllers/*.controller.ts`)**: Reciben `req` y `res`, delegan en el servicio y responden con el estado HTTP y JSON correspondiente.
4. **Servicios (`src/services/*.service.ts`)**: Validaciones, reglas de negocio, hashing (`bcryptjs`), JWT y manejo de errores/códigos HTTP.
5. **Modelos (`src/models/*.model.ts`)**: Acceso exclusivo a base de datos mediante Prisma v8 (`db.orm...`). Sin `req`/`res` ni lógica HTTP.

### Frontend (`frontend/`)
Organizado en `src/` con:
* `assets/`: Recursos estáticos/multimedia.
* `components/`: Componentes reutilizables de interfaz.
* `services/`: Llamadas HTTP (`fetch`) al backend. Evita `fetch` directo dentro de componentes.
* `types/`: Interfaces y tipos TypeScript.
* (Y las vistas/páginas que uses según el enrutado).

### Diseño responsive (frontend)
- Conserva la identidad visual de Rendimium: azul marino para navegación, azul para acciones principales, fondos claros, tarjetas blancas, bordes suaves y jerarquía tipográfica consistente.
- Sigue el enfoque desktop-first y los breakpoints compartidos de `frontend/src/App.css`: escritorio por encima de 980 px, vista compacta hasta 980 px, móvil hasta 720 px y móvil estrecho hasta 440 px. Si un componente necesita otro breakpoint, justifícalo por su contenido y mantenlo dentro de `App.css` salvo que exista una hoja propia para ese componente.
- En escritorio, usa la barra lateral fija de 252 px; entre 721 y 980 px, reduce su ancho a 220 px; hasta 720 px, conviértela en una navegación superior con botón de menú a la derecha y elimina el margen lateral del contenido. El menú contraído debe poder desplegar todas las opciones sin recorte ni desplazamiento horizontal; cerrar al navegar.
- Refluye las cuadrículas de dos columnas a una columna en pantallas compactas; en móvil, apila campos, acciones y encabezados cuando el ancho ya no permita leerlos cómodamente.
- Prefiere `minmax(0, 1fr)`, anchos fluidos, `min()`, `max()` y `clamp()` frente a anchos rígidos. Evita desbordamiento horizontal. La tabla/lista de Administración debe reestructurarse para mantener visibles sus datos y acciones, no depender de scroll horizontal. Las listas deben compactarse y reorganizarse antes de ocultar información importante.
- Mantén los formularios dentro del ancho de la pantalla, las tarjetas con padding adaptable y los botones cómodos para interacción táctil. Usa `overflow-wrap` para emails y nombres largos.
- Conserva el orden semántico y la prioridad del contenido al cambiar de columnas a filas; no ocultes datos o acciones importantes solo por reducir el viewport.
- En el resumen mensual, las cards deben pasar de 4 a 3, 2 o 1 por fila según el ancho real disponible; nunca superponer ni truncar el mes, las horas/minutos o los ingresos. El botón «Mostrar más» revela las filas restantes y «Mostrar menos» las colapsa.
- Las cards/listado de trabajos deben conservar visibles tipo, estado, horas, ingresos y rendimiento sin solaparse. Refluye sus columnas/métricas según el ancho; no fuerces anchos que provoquen que una métrica tape otra.
- Al añadir o modificar una pantalla, adapta sus clases a los tokens y componentes existentes (`auth-card`, `form-stack`, `form-field`, `form-input`, `surface-card`, `button`, `feedback`) antes de crear patrones nuevos.
- Comprueba cada vista en anchuras representativas de 1440 px, 980 px, 720 px, 440 px y 320 px; corrige solapamientos, controles recortados y desplazamiento horizontal inesperado.

### Estructura de Prisma v8
- La definición de datos canónica de la aplicación está en `backend/src/prisma/contract.prisma`, configurada desde `backend/prisma.config.ts`.
- `backend/src/prisma/db.ts` construye el cliente ORM desde `contract.json` y sus tipos en `contract.d.ts`. Si se modifica el contrato, seguir el flujo de Prisma v8 del repositorio y regenerar/actualizar los artefactos derivados que correspondan; no editar a mano un solo artefacto dejando contrato, tipos y runtime desincronizados.
- Las migraciones del proyecto viven en `backend/migrations/`. Revisar snapshots y migraciones existentes antes de crear una nueva. Nunca aplicar cambios destructivos o ejecutar una migración contra una base remota sin autorización explícita.
- La guía de comandos y particularidades de esta versión está en `backend/prisma-8.md`. No asumir que comandos de Prisma 5/6 (`prisma generate`, `migrate dev`, etc.) aplican aquí: comprobar la guía y scripts reales.
- Las variables están documentadas por nombre en `backend/.env.example`; no leer, copiar, imprimir ni modificar secretos de `.env` al documentar o depurar.

### Comprobaciones locales conocidas
- Frontend: `cd frontend; npm run build` ejecuta TypeScript (`tsc -b`) y el build de Vite. `npm run lint` ejecuta ESLint.
- Backend: `cd backend; npm start` arranca el servidor de desarrollo mediante `tsx index.ts`; `npm run contract:emit` emite el contrato Prisma según la configuración del proyecto; `npm run admin:protect` ejecuta el script para proteger la cuenta indicada por `PROTECTED_ADMIN_EMAIL`.
- El script `backend` llamado `test` es actualmente un placeholder que falla con “no test specified”; no presentarlo como suite de pruebas existente ni ejecutarlo como validación útil.
- No agregar ni ejecutar pruebas por defecto; hacerlo cuando el usuario lo solicite o cuando el flujo explícito de la tarea lo requiera. Para cambios de interfaz, el build permite detectar errores de tipos y compilación, pero no sustituye la revisión visual en tamaños responsive.

## 2. Principios de diseño, Clean Code y buenas prácticas
- **DRY (Don't Repeat Yourself):**
  - Centraliza la lógica repetida en funciones puras, utilidades (`utils/`), hooks personalizados (`hooks/` en frontend) o middlewares compartidos (`middlewares/` en backend).
  - Unifica validaciones, formateadores (ej. cálculo de rendimiento por hora, formato de moneda/horas) y clientes HTTP en un único lugar.
- **SOLID:**
  - **Responsabilidad Única (SRP):** Cada archivo, clase, servicio o componente debe tener una única razón de cambio. Mantén los componentes de React enfocados en la vista y delega la lógica compleja a hooks o servicios.
  - **Abierto/Cerrado (OCP):** Diseña componentes, validadores y servicios extensibles mediante composición, props o configuración, evitando modificar lógica base estable al añadir nuevos tipos de trabajo, cobro o filtros.
  - **Segregación de Interfaces (ISP):** Define tipos e interfaces de TypeScript específicos y cohesivos (ej. DTOs de creación, actualización y respuesta) en lugar de interfaces monolíticas con decenas de propiedades opcionales.
  - **Inversión de Dependencias (DIP):** Las capas superiores (controladores, componentes) deben depender de contratos/tipos e interfaces de servicio, nunca de detalles concretos de implementación o acceso directo a datos.
- **Clean Code:**
  - **Nombres significativos:** Usa nombres descriptivos y autoexplicativos en variables, funciones y componentes (`calculateHourlyYield`, `pendingPaymentsTotal`), evitando abreviaturas ambiguas o números mágicos (usa constantes con nombre).
  - **Funciones pequeñas y puras:** Mantén las funciones cortas, con un solo nivel de abstracción y pocos parámetros (si requiere más de 3, agrupa en un objeto tipado).
  - **Guard Clauses (Retorno temprano):** Evita anidamientos profundos de `if/else` validando errores y casos borde al inicio de cada función.
  - **Tipado estricto:** Evita `any`. Aprovecha el tipado estricto de TypeScript y los tipos generados por Prisma para garantizar contratos seguros entre capas.

## 3. Seguridad, autorización y datos
- El `role` (`USER` | `ADMIN`) se gestiona **exclusivamente en el backend** y viaja firmado en el JWT (`createToken({ id, role })`).
- **Nunca** guardes `role` ni objetos de usuario con rol en `localStorage` o `sessionStorage`. En `localStorage` solo se guarda el `token`.
- Para obtener datos y rol actual del usuario en el frontend, consulta al backend (`GET /users/me` con `Authorization: Bearer <token>`).
- Las rutas protegidas o de administración deben usar `validateUserToken` y `checkRole([...])` en el backend. Nunca confíes en un rol enviado desde el cliente.
- Verifica siempre la propiedad del recurso (`req.user.id`) en operaciones sobre datos de usuario (como perfil, trabajos o ingresos), salvo permisos explícitos de `ADMIN`.
- El registro público (`POST /users/register`) siempre asigna `role: "USER"` e `isActive: true`.

## 4. Convenciones de código y comentarios
- **Aprobación previa:** No apliques cambios en el código ni modifiques archivos sin proponerlo y recibir aprobación explícita previa.
- **Comentarios:** Incluye comentarios generales para explicar las partes relevantes del código, siguiendo el estilo y formato de redacción de comentarios del proyecto. Respeta los comentarios, nombres, estructura y estilo existentes al editar un archivo; no borres comentarios ni reformatees sin motivo.
- Usa importaciones **sin extensión** en TypeScript tanto en `backend/` como en `frontend/` (salvo que un caso concreto lo exija).
- En formularios de React, evita `React.FormEvent` (obsoleto en React 19) y usa `React.SyntheticEvent<HTMLFormElement>`.
- Mantén coherencia en los códigos de estado HTTP y en la estructura de respuestas entre capas.

## 5. Restricciones y cambios no autorizados
- No toques `.env`, credenciales, secrets ni configuraciones de Supabase/Prisma sin pedirlo explícitamente.
- No instales paquetes (`npm install`) ni cambies configuraciones de build/scripts si no es necesario para la tarea pedida.
- No alteres endpoints existentes, esquemas de BD ni archivos fuera del alcance pedido sin indicarlo claramente.
- Ante ambigüedad o falta de datos críticos, pregunta antes de aplicar cambios destructivos.

## 6. Flujo de trabajo Git
- Trabaja en `dev`.
- Mantén los cambios agrupados por tarea y revisa `git status` antes de modificar archivos para preservar trabajo local sin confirmar. No descartes, restaures ni sobrescribas cambios ajenos al pedido.
- Usa mensajes de commit claros cuando el usuario solicite commit. No hagas commits automáticamente.
- No hagas `merge` a `main` ni `push` a remoto sin confirmación explícita.
