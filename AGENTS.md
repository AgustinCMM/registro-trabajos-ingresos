# AGENTS.md — Reglas del Proyecto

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

## 2. Seguridad, autorización y datos
- El `role` (`USER` | `ADMIN`) se gestiona **exclusivamente en el backend** y viaja firmado en el JWT (`createToken({ id, role })`).
- **Nunca** guardes `role` ni objetos de usuario con rol en `localStorage` o `sessionStorage`. En `localStorage` solo se guarda el `token`.
- Para obtener datos y rol actual del usuario en el frontend, consulta al backend (`GET /users/me` con `Authorization: Bearer <token>`).
- Las rutas protegidas o de administración deben usar `validateUserToken` y `checkRole([...])` en el backend. Nunca confíes en un rol enviado desde el cliente.
- Verifica siempre la propiedad del recurso (`req.user.id`) en operaciones sobre datos de usuario (como perfil, trabajos o ingresos), salvo permisos explícitos de `ADMIN`.
- El registro público (`POST /users/register`) siempre asigna `role: "USER"` e `isActive: true`.

## 3. Convenciones de código y comentarios
- **Aprobación previa:** No apliques cambios en el código ni modifiques archivos sin proponerlo y recibir aprobación explícita previa.
- **Comentarios:** Incluye comentarios generales para explicar las partes relevantes del código, siguiendo el estilo y formato de redacción de comentarios del proyecto. Respeta los comentarios, nombres, estructura y estilo existentes al editar un archivo; no borres comentarios ni reformatees sin motivo.
- Usa importaciones **sin extensión** en TypeScript tanto en `backend/` como en `frontend/` (salvo que un caso concreto lo exija).
- En formularios de React, evita `React.FormEvent` (obsoleto en React 19) y usa `React.SyntheticEvent<HTMLFormElement>`.
- Mantén coherencia en los códigos de estado HTTP y en la estructura de respuestas entre capas.

## 4. Restricciones y cambios no autorizados
- No toques `.env`, credenciales, secrets ni configuraciones de Supabase/Prisma sin pedirlo explícitamente.
- No instales paquetes (`npm install`) ni cambies configuraciones de build/scripts si no es necesario para la tarea pedida.
- No alteres endpoints existentes, esquemas de BD ni archivos fuera del alcance pedido sin indicarlo claramente.
- Ante ambigüedad o falta de datos críticos, pregunta antes de aplicar cambios destructivos.

## 5. Flujo de trabajo Git
- Trabaja en `dev`.
- No hagas `merge` a `main` ni `push` a remoto sin confirmación explícita.