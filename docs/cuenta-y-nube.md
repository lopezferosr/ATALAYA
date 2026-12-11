# Cuenta y nube (Supabase)

Con una cuenta, tus dibujos, indicadores, scripts, alertas, plantillas, diario, watchlist y ajustes se guardan en la nube. Aparecen en cualquier dispositivo donde entres: el móvil con la app instalada, el PC o la web.

Sin configurar nada, Atalaya funciona igual que antes y guarda todo en el navegador.

## Estado actual

Ya está hecho en el proyecto de Supabase de Atalaya (`sjwfqqsvifrwsyyaexeh`, región eu-west-2):

- La tabla `user_data` está creada, con la migración de abajo.
- La URL y la publishable key están puestas como valores por defecto en `lib/supabase.ts`, así que no hace falta tocar Vercel.

Sólo queda el paso 3 (direcciones de la web en *Authentication → URL Configuration*).

Los pasos siguientes sirven para montarlo en otro proyecto. En ese caso, las variables de entorno tienen prioridad sobre los valores por defecto.

## Puesta en marcha (una vez, unos 10 minutos)

1. **Crea el proyecto**
   - Entra en [supabase.com](https://supabase.com) → *New project*. El plan gratuito sirve.
   - Elige una región de Europa, por ejemplo *Central EU (Frankfurt)*.
   - Guarda la contraseña de la base de datos en tu gestor de contraseñas. No hace falta en ningún otro sitio.
2. **Crea la tabla**
   - Ve a *SQL Editor* → *New query*.
   - Pega el contenido de [`supabase/migrations/0001_user_data.sql`](../supabase/migrations/0001_user_data.sql) y pulsa **Run**.
   - Crea la tabla `user_data` con seguridad por filas, para que cada usuario sólo pueda leer y escribir lo suyo.
3. **Configura las direcciones**
   - Ve a *Authentication → URL Configuration*.
   - En *Site URL* pon la dirección de producción, por ejemplo `https://atalaya.vercel.app`.
   - En *Redirect URLs* añade:
     - `https://atalaya.vercel.app/**` (tu dirección de producción)
     - `https://*-director-ia.vercel.app/**` (las previews de las PR)
     - `http://localhost:3000/**` (para usarla en local)
4. **Copia las dos claves en Vercel**
   - En Supabase, abre *Project Settings → API Keys*. Copia la *Project URL* y la **Publishable key** (`sb_publishable_…`). Sirve también la antigua *anon key*.
   - En Vercel, ve a *Settings → Environment Variables* y crea las dos, marcando *Production* y *Preview*:
     - `NEXT_PUBLIC_SUPABASE_URL` = la Project URL
     - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = la publishable key
   - Haz **Redeploy**: las variables `NEXT_PUBLIC_*` se incrustan al compilar.
   - Nunca uses aquí la *secret key* ni la *service_role*.
5. Abre Atalaya. Pulsa el icono de usuario, arriba a la derecha, y luego **Crear cuenta**.

### Emails de confirmación

Por defecto Supabase pide confirmar el email al crear la cuenta. Su servidor de correo de serie tiene dos límites:

- Sólo envía a las direcciones de los miembros de tu equipo de Supabase. Para tu propio email funciona.
- Tiene un límite bajo de mensajes por hora.

Si otras personas van a crear cuentas, tienes dos opciones:

- Configura un SMTP propio en *Authentication → Emails → SMTP Settings*, por ejemplo Brevo o Resend, que tienen plan gratuito.
- O desactiva *Confirm email* en *Authentication → Sign In / Providers → Email*.

### Entrar con Google (opcional)

1. Activa Google en *Authentication → Sign In / Providers*. Necesita un cliente OAuth de Google Cloud.
2. Añade en Vercel `NEXT_PUBLIC_SUPABASE_GOOGLE=1`.
3. Redeploy.

## Cómo funciona

- **El navegador sigue siendo lo primero.** Todo se guarda al instante en `localStorage`, así que la app va igual de rápida y funciona sin conexión.
- **Una fila por cada clave `atalaya:*`**, por ejemplo `atalaya:drawings` o `atalaya:scripts`, con su JSON en la tabla `user_data`.
- **Subida.** Cada cambio se sube a los 2 s. Si no hay red, queda pendiente, también tras recargar, y se sube al volver.
- **Bajada.** Los cambios de otros dispositivos llegan:
  - al abrir la app,
  - al volver a la pestaña o a la app,
  - al recuperar la red,
  - y cada 45 s.

  Se aplican en vivo, sin recargar.
- **Conflictos.** Por cada clave gana la última escritura, y la hora la pone el servidor. Un cambio de este dispositivo que aún no se ha subido nunca se pisa.
- **Primer acceso desde un dispositivo que ya tiene datos.** Si la cuenta también tiene datos, la app pregunta:
  - **Usar los de la nube.** Donde haya datos en los dos sitios manda la nube; lo que sólo tenga el dispositivo se conserva y se sube.
  - **Subir los de este dispositivo.**
- **Lo que no sale del dispositivo:**
  - la API key de Twelve Data,
  - las capturas del diario (están en IndexedDB),
  - el aviso de instalación de la app,
  - la sesión.
- **Al cerrar sesión**, primero se sube lo pendiente. Los datos se quedan en el dispositivo.

Código: `lib/supabase.ts` (cliente), `services/cloudSync.ts` (sincronización y cuenta), `components/account/AccountButton.tsx` (interfaz) y `utils/persistentStore.ts` (avisa de cada guardado y relee claves que llegan de la nube).

## Directos

Las salas en directo usan las tablas de `supabase/migrations/0002_live.sql` (salas, operaciones, chat, bloqueos y nombres).
Ejecútalo una vez en Supabase → SQL Editor si usas otro proyecto. Todo funciona con el plan gratuito: el vídeo, si lo hay, lo emite YouTube, Twitch o Kick y se incrusta en la sala.
