# Dapper · Cobertura de fuentes

Dashboard (cobertura geográfica, cobertura de fuentes, salud de las fuentes) con acceso por contraseña. Pensado para Vercel.

## Desplegar
1. Sube esta carpeta a un repositorio **privado** de GitHub (`data/data.json` contiene las fuentes).
2. En Vercel: *Add New Project* → importa el repo. No requiere build.
3. En *Settings → Environment Variables* crea:
   - `DASHBOARD_PASSWORD`: contraseña de acceso.
   - `SESSION_SECRET`: cadena larga aleatoria (firma la sesión; dura 12 h).
4. Deploy.

La página no muestra datos sin sesión: `/api/data` responde 401 hasta que se inicia sesión.

## Probar en local
`npm run dev` → http://localhost:3000 (contraseña local: `demo`, o la que pongas en `DASHBOARD_PASSWORD`).

## Actualizar los datos
1. En el Google Sheet descarga como CSV las hojas Fuentes, Medios y Países y guárdalas en `data/source/` como `Fuentes.csv`, `Medios.csv`, `Paises.csv`.
2. `npm run build-data` regenera `data/data.json`.
3. Haz commit y push; Vercel redepliega.

## Chat
El botón flotante ya existe. `api/chat.js` es un marcador de posición: ahí se conectará el LLM.


## Actualización (30/12/2026)
- Logos reales en `public/` (blanco sobre fondo oscuro, morado sobre claro).
- Menú con dos líneas: Public Affairs y Security, cada una con Cobertura geográfica, Cobertura de fuentes y Salud de las fuentes.
- La hoja **Problemas** del Sheet alimenta el monitoreo de problemas: exporta también `data/source/Problemas.csv` junto a Fuentes, Medios y Países y corre `python3 scripts/build_data.py`.
- Países: la columna `Fecha estimada de lanzamiento` alimenta la tarjeta "Próximos lanzamientos".
- Los países "No viable" no aparecen con fuentes (se excluyen en `build_data.py`).
- Mapa mundi: `public/vendor/world50.json` (Natural Earth 50m).

## Entidades únicas desde Postgres (solo lectura)
`api/entities.js` ejecuta el conteo por país y la lista de entidades (explorador descargable) (entidades con actos administrativos y/o consultas públicas; las que no tienen registros no se cuentan) y lo cachea 1 hora. Variables de entorno en Vercel (todas tipo Secret):
`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`. Opcional: `DB_CREDENTIALS` (el JSON completo del Secret Manager, alternativa a las cinco anteriores) y `DB_SSL=false` si la base no usa SSL.
Sin credenciales el dashboard sigue funcionando y muestra las entidades de la hoja de fuentes.

## Conexión en vivo con el Google Sheet
`api/data.js` lee el Sheet directamente con la API de Google (solo lectura, cuenta de servicio) y guarda el resultado 5 minutos. El dashboard se refresca al volver a la pestaña. Si no hay credenciales o Google no responde, usa la copia de `data/data.json`.
Variables (Secret): `GOOGLE_SERVICE_ACCOUNT_JSON` (el JSON completo de la cuenta de servicio) o bien `GOOGLE_CLIENT_EMAIL` + `GOOGLE_PRIVATE_KEY`. Opcionales: `SHEET_ID`, `SHEET_CACHE_SECONDS`.
Pasos: habilitar *Google Sheets API* en el proyecto de GCP, crear la cuenta de servicio, y compartir el Sheet con su correo como **Lector**.
