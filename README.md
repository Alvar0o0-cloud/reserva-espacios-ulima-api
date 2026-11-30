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

Prueba que todo funciona abriendo http://localhost:3000/health y http://localhost:3000/sedes, o con los archivos de `pruebas/` (extensión REST Client de VS Code).

Las cuentas de prueba son las de la tabla `usuario` de `prisma/semilla.json`; la contraseña figura ahí y el seed la guarda cifrada con bcrypt. Por ejemplo: `camila.rojas@ulima.edu.pe` (estudiante), `diego.salazar@ulima.edu.pe` (estudiante con el tope casi lleno) y `jramirez@ulima.edu.pe` (encargado).

| Comando | Para qué |
|---|---|
| `npm run dev` | API con recarga automática |
| `npm run db:migrar` | Crear o aplicar migraciones y regenerar el cliente de Prisma |
| `npm run db:semilla` | Volver a cargar la semilla (se puede repetir) |
| `npm run db:reiniciar` | Borrar todo, migrar y cargar la semilla de nuevo (solo en tu base local) |
| `npm run db:ver` | Ver y editar los datos en el navegador (Prisma Studio) |
| `npm run probar` | Recorrido automático de las 4 HU (82 comprobaciones; cambia datos) |

Prisma 7 no regenera el cliente al migrar: si alguien cambia `schema.prisma`, usa `npm run db:migrar` (o `npx prisma generate`) después de traer los cambios.

## Estructura

```
prisma/
├── schema.prisma          las 11 tablas del contrato
├── migrations/
├── seed.js                carga semilla.json con contraseñas cifradas
└── semilla.json
src/
├── server.js              levanta el servidor (PORT, 0.0.0.0)
├── app.js                 CORS, JSON, /health y las rutas de cada HU
├── config/                env.js (variables y zona horaria), cors.js (orígenes, métodos y cabeceras), prisma.js (cliente y transacciones)
├── constantes/reglas.js   reglas del negocio (tope, plazos, carreras, pabellones…)
├── middlewares/           autenticar.js (JWT y roles), errores.js (manejo central)
├── utils/                 errores.js (ErrorApi), fechas.js, jwt.js, correo.js
└── modulos/
    ├── sedes/             base común (módulo de ejemplo)
    ├── auth/              HU-1 · cuentas y acceso
    ├── espacios/          HU-2 · catálogo y gestión
    ├── disponibilidad/    HU-3 · búsqueda y calendario
    └── reservas/          HU-4 · reservas
pruebas/                   peticiones .http por HU y recorrido.mjs
```

## Las 4 capas de cada módulo

| Archivo | Capa | Qué hace | Qué NO hace |
|---|---|---|---|
| `x.rutas.js` | Rutas | URL + verbo + middlewares de sesión y rol | Lógica |
| `x.controlador.js` | Controlador | Lee `req`, llama al servicio, responde con el código HTTP | Reglas, Prisma |
| `x.servicio.js` | Servicio | Validaciones y reglas del negocio; lanza `ErrorApi` | `req`/`res`, consultas |
| `x.repositorio.js` | Repositorio | Consultas con Prisma | Validar o decidir |

Cada servicio sigue a su par del frontend (`frontend/src/features/<hu>/servicios/*Service.js`): mismas validaciones, mismos mensajes y la misma forma de respuesta.

## Endpoints

🔓 público · 🔑 con sesión · 🎓 solo estudiante · 🛠 solo encargado

| HU | Método y ruta | Acceso | Respuesta |
|---|---|---|---|
| Base | `GET /health` | 🔓 | `{ estado, baseDeDatos }` |
| Base | `GET /sedes` · `GET /sedes/:id` | 🔓 | sedes |
| HU-1 | `POST /auth/login` `{ correo, contrasena }` | 🔓 | `{ usuario, token }` |
| HU-1 | `POST /auth/registro` | 🔓 | 201 usuario |
| HU-1 | `POST /auth/recuperar` `{ correo }` | 🔓 | `{ mensaje }` (siempre el mismo) |
| HU-1 | `POST /auth/restablecer` `{ correo, codigo, nueva }` | 🔓 | 204 |
| HU-1 | `PUT /usuarios/me` `{ nombres, apellidos, carrera, ciclo }` | 🔑 | usuario |
| HU-1 | `PUT /usuarios/me/contrasena` `{ actual, nueva }` | 🔑 | 204 |
| HU-1 | `GET /carreras` | 🔓 | `{ carreras, ciclos }` |
| HU-2 | `GET /espacios` | 🔓 | `{ espacios, catalogos }` |
| HU-2 | `GET /espacios/conteo-reservas` | 🔓 | `{ vigentes, totales }` por espacio |
| HU-2 | `POST /espacios` · `PUT /espacios/:id` | 🛠 | espacio |
| HU-2 | `PUT /espacios/:id/equipamiento` `[{ nombre, cantidad }]` | 🛠 | `{ espacio, catalogos }` |
| HU-2 | `PUT /espacios/:id/horario` `[{ dia_semana, activo, hora_apertura, hora_cierre, duracion_bloque }]` | 🛠 | espacio |
| HU-2 | `PATCH /espacios/:id/estado` `{ estado, motivo }` | 🛠 | `{ espacio, canceladas }` |
| HU-2 | `DELETE /espacios/:id` | 🛠 | 204 (409 si tiene reservas) |
| HU-3 | `GET /catalogos` | 🔓 | `{ sedes, tiposEspacio, equipamientos }` |
| HU-3 | `GET /disponibilidad/buscar?sede&tipos=1,2&aforoMin&equipamiento=3&fecha&desde&hasta&orden` | 🔓 | espacios con `proximoLibre` y `bloquesLibres` |
| HU-3 | `GET /espacios/:id/disponibilidad?semana=AAAA-MM-DD` | 🔑 | `{ espacio, dias, horas, celdas, resumen }` |
| HU-3 | `GET /espacios/:id/similares?semana=AAAA-MM-DD` | 🔓 | hasta 3 espacios |
| HU-3 | `GET /espacios/:id/libres-hoy` | 🔓 | `{ libres }` |
| HU-4 | `GET /reservas/resumen-semanal?fecha` | 🔑 | `{ lunes, domingo, horasUsadas, tope, horasRestantes }` |
| HU-4 | `GET /reservas/mias` · `GET /reservas/:codigo` | 🔑 | reservas propias (404 si es ajena) |
| HU-4 | `GET /reservas/evaluar?espacio&fecha&hora_inicio&hora_fin` | 🎓 | `{ tope, superaTope, choque }` |
| HU-4 | `POST /reservas` `{ id_espacio, fecha, hora_inicio, motivo, numero_asistentes, invitados }` | 🎓 | 201 reserva |
| HU-4 | `PATCH /reservas/:codigo/cancelar` `{ motivo? }` | 🔑 | reserva |
| HU-4 | `GET /usuarios/buscar?correo` | 🔑 | `{ nombre, correo }` |
| HU-4 | `GET /espacios/:id/reservas-vigentes` | 🛠 | `[{ codigo, fecha, hora_inicio }]` |

## Reglas y acuerdos entre módulos

- **Errores:** siempre `{ mensaje, errores }`: 400 validación (`errores` = `{ campo: mensaje }`), 401 sin sesión o token vencido, 403 rol sin permiso, 404 no existe (o no es tuyo), 409 conflicto. Prisma: P2002/P2003/P2034 → 409, P2025 → 404, P2000 → 400.
- **Sesión:** `Authorization: Bearer <token>` (JWT con `id_usuario` y `rol`, vence según `JWT_EXPIRA`). `autenticar` deja `req.usuario`; `exigirRol(...)` responde 403. El id del usuario nunca viaja en el body.
- **Reservas (HU-4):** el bloque debe estar en el horario de atención y no haber empezado; un bloque solo puede tener una reserva confirmada (`OCUPADO`); no se cruza con otra reserva propia (`SOLAPAMIENTO`); máximo 8 horas por semana de lunes a domingo (`TOPE`); asistentes de 1 al aforo e invitados hasta asistentes − 1 con correo @ulima.edu.pe. Se crean en una transacción `Serializable`: si dos personas reservan el mismo bloque a la vez, solo una lo consigue.
- **Cancelar:** solo reservas confirmadas y hasta 2 horas antes del inicio. "Finalizada" no se guarda: es una confirmada cuyo bloque ya terminó.
- **HU-3 → HU-4:** `bloquesDelDia(idEspacio, fecha)` del servicio de disponibilidad valida el bloque al reservar.
- **HU-4 → HU-2:** al pasar un espacio a mantenimiento o baja, `cancelarReservasDeEspacio(tx, idEspacio, motivo)` cancela sus reservas vigentes en la misma transacción.
- **Recuperar contraseña (HU-1):** `POST /auth/recuperar` genera un código de 6 dígitos (cifrado, vence en 15 minutos) y lo envía por correo con Brevo. Sin `BREVO_API_KEY`, el código aparece en la consola del servidor. `POST /auth/restablecer` exige ese código: nunca se cambia una contraseña solo con el correo.
- **Fechas y horas:** `"AAAA-MM-DD"` y `"HH:MM"` en el JSON. El servidor usa la hora de Lima (`TZ=America/Lima`) para "hoy", "ya empezó" y el plazo de cancelación.

## Cómo trabajamos

- Una rama por cambio y pull request hacia `main`, revisado por otro integrante. `main` siempre tiene que funcionar: Render despliega desde ahí.
- `schema.prisma` y las migraciones se cambian con cuidado y avisando al grupo.
- `.env` nunca se sube; `.env.example` sí.

## Despliegue en Render

Todo está descrito en [`render.yaml`](render.yaml) (Blueprint): en Render, **New → Blueprint**, elegir este repo y **Apply**. Crea:

1. **reservaul-db**: PostgreSQL del plan gratis (vence a los 30 días de creada; luego se vuelve a crear con el mismo Blueprint).
2. **reservaul-api**: Web Service que se despliega con cada push a `main`.
   - Build: `npm install && npx prisma migrate deploy && npx prisma db seed` (el seed solo carga datos si la base está vacía, por `SEMILLA_SOLO_SI_VACIA=1`).
   - Start: `npm start` · Health check: `/health`.
   - Variables: `DATABASE_URL` la conecta Render desde la base; `JWT_SECRET` lo genera Render; `JWT_EXPIRA`, `CORS_ORIGINS`, `TZ` y `NODE_VERSION` vienen en el archivo. Para enviar correos, agregar a mano `BREVO_API_KEY` y `CORREO_REMITENTE`.

El plan gratis apaga el API tras 15 minutos sin uso; la primera petición después tarda cerca de un minuto. Antes de una demo, abrir `/health`.

Al final, en el repo del frontend: variable de Actions `VITE_API_URL` = URL del API (sin barra final).
