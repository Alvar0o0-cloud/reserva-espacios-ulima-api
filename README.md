# ReservaUL · API

API REST de ReservaUL (Programación Web 2026-2, Universidad de Lima): **Express 5 + Prisma 7.10.1 + PostgreSQL 18**, en JavaScript.

- Frontend: [reserva-espacios-ulima](https://github.com/Alvar0o0-cloud/reserva-espacios-ulima), publicado en https://alvar0o0-cloud.github.io/reserva-espacios-ulima/
- Contrato de datos (tablas, reglas, errores): `docs/contrato-datos.md` del repo del frontend.

## Levantar el proyecto en tu PC

Necesitas Node 24, Git y Docker Desktop abierto.

```bash
git clone https://github.com/Alvar0o0-cloud/reserva-espacios-ulima-api.git
cd reserva-espacios-ulima-api
cp .env.example .env          # en PowerShell: Copy-Item .env.example .env
# edita .env: pon la misma clave en POSTGRES_PASSWORD y dentro de DATABASE_URL, y un JWT_SECRET largo
docker compose up -d          # PostgreSQL 18 en el puerto 5432
npm install                   # instala y genera el cliente de Prisma
npx prisma migrate dev        # crea las tablas
npx prisma db seed            # carga la semilla (25 usuarios, 12 espacios, 792 reservas)
npm run dev                   # API en http://localhost:3000 (se reinicia al guardar)
```

Prueba que todo funciona abriendo http://localhost:3000/health y http://localhost:3000/sedes, o con `pruebas/sedes.http` (extensión REST Client de VS Code).

Las cuentas de prueba son las de la tabla `usuario` de `prisma/semilla.json`; la contraseña figura ahí y el seed la guarda cifrada con bcrypt.

| Comando | Para qué |
|---|---|
| `npm run dev` | API con recarga automática |
| `npm run db:migrar` | Crear o aplicar migraciones (`prisma migrate dev`) |
| `npm run db:semilla` | Volver a cargar la semilla (se puede repetir) |
| `npm run db:reiniciar` | Borrar todo, migrar y cargar la semilla de nuevo |
| `npm run db:ver` | Ver y editar los datos en el navegador (Prisma Studio) |

## Estructura

```
prisma/
├── schema.prisma          las 11 tablas del contrato (solo lo cambia la base común)
├── migrations/
├── seed.js                carga semilla.json con contraseñas cifradas
└── semilla.json
src/
├── server.js              levanta el servidor (PORT, 0.0.0.0)
├── app.js                 CORS, JSON, /health y las rutas de cada HU
├── config/                env.js (variables), prisma.js (cliente único)
├── middlewares/           errores.js (manejo central de errores)
├── utils/                 errores.js (ErrorApi), fechas.js
└── modulos/
    └── sedes/             módulo de ejemplo con sus 4 capas
pruebas/                   peticiones .http para probar cada módulo
```

## Las 4 capas de cada módulo

Copia `src/modulos/sedes/` para tu HU y respeta qué hace cada archivo:

| Archivo | Capa | Qué hace | Qué NO hace |
|---|---|---|---|
| `x.rutas.js` | Rutas | URL + verbo + middlewares de sesión y rol | Lógica |
| `x.controlador.js` | Controlador | Lee `req`, llama al servicio, responde con el código HTTP | Reglas, Prisma |
| `x.servicio.js` | Servicio | Validaciones y reglas del negocio; lanza `ErrorApi` | `req`/`res`, Prisma |
| `x.repositorio.js` | Repositorio | Consultas con Prisma | Validar o decidir |

Guía para escribir tu servicio: la función equivalente del frontend (`frontend/src/features/<hu>/servicios/*Service.js`) ya tiene las validaciones, los errores y la forma de la respuesta. Encima de cada función está el endpoint que te toca.

## Acuerdos entre módulos

- **Errores:** siempre `{ mensaje, errores }` con el código del contrato: 400 validación (`errores` = `{ campo: mensaje }`), 401 sin sesión, 403 rol sin permiso, 404 no existe, 409 conflicto de negocio. Lanza `errorValidacion`, `errorNoEncontrado`, `errorConflicto`… de `src/utils/errores.js`; el middleware responde. Los errores de Prisma P2002/P2003 salen como 409 y P2025 como 404.
- **Sesión (HU-1):** `src/middlewares/autenticar.js` verifica el JWT (`Authorization: Bearer <token>`) y deja `req.usuario = { id_usuario, rol }`. `exigirRol("ENCARGADO")` responde 403 si el rol no corresponde. Nadie recibe el id del usuario por el body: sale del token.
- **Bloques libres (HU-3 → HU-4):** Ivo exporta `bloquesDelDia(idEspacio, fecha)` desde su servicio; Alvaro lo usa para validar `POST /reservas`.
- **Cancelar por cambio de estado (HU-4 → HU-2):** Alvaro exporta `cancelarReservasDeEspacio(tx, idEspacio, motivo)`; Karlo lo llama dentro de la transacción de `PATCH /espacios/:id/estado`.
- **Fechas:** `bloque_horario.fecha` es DATE; el JSON usa `"AAAA-MM-DD"` (`utils/fechas.js`). Las horas son texto `"HH:MM"`.

## Quién hace qué

| HU | Responsable | Carpeta | Endpoints |
|---|---|---|---|
| Base | Alvaro | todo lo de arriba | `GET /health`, `GET /sedes` |
| HU-1 | Abraham (+ Alvaro) | `modulos/auth`, `middlewares/autenticar.js` | `POST /auth/login`, `POST /auth/registro`, `POST /auth/recuperar`, `POST /auth/restablecer`, `PUT /usuarios/me`, `PUT /usuarios/me/contrasena`, `GET /carreras` |
| HU-2 | Karlo | `modulos/espacios` | `GET /espacios`, `GET /espacios/conteo-reservas`, `POST /espacios`, `PUT /espacios/:id`, `PUT /espacios/:id/equipamiento`, `PUT /espacios/:id/horario`, `PATCH /espacios/:id/estado`, `DELETE /espacios/:id` |
| HU-3 | Ivo | `modulos/disponibilidad` | `GET /catalogos`, `GET /disponibilidad/buscar`, `GET /espacios/:id/disponibilidad`, `GET /espacios/:id/similares`, `GET /espacios/:id/libres-hoy` |
| HU-4 | Alvaro | `modulos/reservas` | `GET /reservas/resumen-semanal`, `GET /reservas/mias`, `GET /reservas/:codigo`, `GET /reservas/evaluar`, `GET /usuarios/buscar`, `POST /reservas`, `GET /espacios/:id/reservas-vigentes`, `PATCH /reservas/:codigo/cancelar` |

Pendiente de decidir (HU-1): `POST /auth/restablecer` no puede cambiar la contraseña solo con el correo. Debe pedir un código enviado por correo, o el flujo se reemplaza por un contacto.

## Cómo trabajamos

- Una rama por persona: `feat/hu1-auth`, `feat/hu2-espacios`, `feat/hu3-disponibilidad`, `feat/hu4-reservas`.
- Pull request hacia `main`, revisado por otro integrante. `main` siempre tiene que funcionar: Render despliega desde ahí.
- Nadie edita la carpeta del módulo de otro. `schema.prisma` y las migraciones solo los cambia la base común: si necesitas un campo, avisa en el grupo.
- Cada uno deja un `pruebas/huX.http` con sus peticiones de ejemplo.
- `.env` nunca se sube; `.env.example` sí.

## Despliegue en Render

1. **PostgreSQL** (plan gratis; dura 30 días, así que se crea cerca de la entrega).
2. **Web Service** conectado a este repo:
   - Build: `npm install && npx prisma migrate deploy`
   - Start: `npm start`
   - Health check: `/health`
   - Variables: `DATABASE_URL` (Internal Database URL), `JWT_SECRET`, `JWT_EXPIRA`, `CORS_ORIGINS=https://alvar0o0-cloud.github.io`
3. Cargar la semilla una vez: `npx prisma db seed` con la External Database URL en `DATABASE_URL`.
4. En el repo del frontend, variable de Actions `VITE_API_URL` = URL del Web Service.
