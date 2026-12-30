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
