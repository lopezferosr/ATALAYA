# Atalaya Commerce

Plataforma privada para crear y gestionar tiendas de Shopify a partir del enlace de un producto.

**Flujo habitual:** pegar enlace → generar marca y tienda → revisar y editar → subir a Shopify como borrador → publicar (solo con tu confirmación).

> Vive en la carpeta `commerce/` del repositorio ATALAYA y es una aplicación independiente (sus propias dependencias, base de datos y despliegue). No afecta a la app de trading de la raíz.

---

## Qué hace

| Área | Funciones |
| --- | --- |
| **Generador** | Lee los datos públicos del producto (nombre, descripción, imágenes, variantes, precio). Pide solo lo imprescindible si falta algo (nombre y coste unitario). Investiga el público, las necesidades y la competencia (con búsqueda web si hay clave de IA). Propone nombres de marca, identidad visual, logotipo en SVG, paleta accesible y tipografías. Calcula precios según tus costes y genera todo el contenido de la tienda. |
| **Tienda Shopify** | Tema Online Store 2.0 propio, pensado primero para móvil: portada, ficha de producto orientada a conversión, galería, beneficios, guía de uso, FAQ, carrito, packs y venta cruzada, SEO básico con datos estructurados, y páginas de contacto, envíos, devoluciones, privacidad y términos. |
| **Editor** | Cada bloque se puede editar antes de publicar, con vista previa de escritorio y móvil que usa el mismo CSS que el tema. |
| **Marketing** | Ideas de anuncios para TikTok, Instagram y Facebook, guiones UGC, textos de anuncios, calendario de contenidos, emails de bienvenida y de carrito abandonado, estrategia SEO, pruebas A/B y plan de lanzamiento con presupuesto editable. |
| **Negocio** | Costes y márgenes, punto de equilibrio, beneficio estimado por pedido, CPA y ROAS mínimos, gastos, pedidos e inventario (desde Shopify), proveedores, analítica, alertas de margen bajo y respuestas sugeridas para atención al cliente. |
| **Panel** | Métricas, estado de cada tienda, historial de tareas e integraciones. |
| **Ventas** | Pestaña **Lanzamiento** con los 19 pasos hasta la primera venta (automáticos y manuales, con enlace directo al admin de Shopify). **Viabilidad del producto** (0-100) antes de invertir en anuncios. **Enlaces con UTM** por canal y **atribución de pedidos** por canal. **Rentabilidad de la publicidad**: CPA y ROAS reales frente a los de equilibrio, con una decisión sugerida (escalar, mantener, optimizar, pausar). En la tienda: barra de envío gratis en el carrito, aviso de pocas unidades solo con el inventario real de Shopify e iconos de los métodos de pago activos. |

### Reglas que la plataforma respeta

- **Nada se publica sin tu aprobación.** La subida a Shopify crea el producto en **borrador**, las páginas **ocultas** y el tema **sin publicar**, y pide que marques una casilla de aprobación. Para publicar hay que escribir el nombre de la marca. La plataforma **no crea campañas ni gasta dinero en publicidad**: solo propone ideas y presupuestos.
- **No inventa información comercial.** Si un dato no se puede verificar, aparece como `[Completa: …]` y la subida se bloquea hasta que lo rellenes. Sin testimonios ni reseñas inventadas, sin precios tachados falsos y sin promesas sin verificar. Los descuentos de los packs se crean como descuentos automáticos reales en Shopify.
- **No copia marcas, fotos ni textos.** Las imágenes extraídas se marcan como *no autorizadas*. Solo se suben a Shopify las que marques como autorizadas, las que subas tú o las de Pexels (licencia libre).
- **Datos reales y estimaciones, siempre separados.** Cada cifra lleva la etiqueta *Real* (Shopify o lo que registras) o *Estimación* (calculada con tus supuestos). Cada campo generado indica su origen: extraído, tuyo, IA, plantilla o estimación.
- **Credenciales protegidas.** Las claves se cifran en el servidor con AES-256-GCM y nunca se envían completas al navegador.

---

## Arquitectura

```
commerce/
├── app/
│   ├── (panel)/         Páginas del panel (Next.js App Router, componentes de servidor)
│   ├── api/             API REST interna (autenticada, con comprobación de origen)
│   ├── login/           Alta del propietario e inicio de sesión
│   └── preview/[id]/    Vista previa de la tienda generada
├── components/          Interfaz (React 19 + Tailwind CSS 4)
├── lib/
│   ├── db/              Esquema Drizzle ORM (SQLite / Turso)
│   ├── generator/       Extracción, prompts, esquemas y plantillas sin IA
│   ├── server/          Autenticación, cifrado, IA, flujo de generación y métricas
│   │   └── shopify/     OAuth, Admin GraphQL API, publicación y sincronización
│   ├── theme/           Generador del tema de Shopify (Liquid, JSON, CSS y JS)
│   └── knowledge/       Principios de ecommerce aplicados al generar
└── tests/               Pruebas (Vitest)
```

- **Frontend y backend:** Next.js 15 (App Router) con TypeScript. La lógica de servidor vive en `lib/server` y nunca llega al navegador (`server-only`).
- **Base de datos:** SQLite mediante libSQL y Drizzle ORM. Funciona con un archivo local o con [Turso](https://turso.tech) sin cambiar código. Las tablas se crean solas al arrancar.
- **Autenticación:** un único propietario. Contraseña con scrypt, sesión en base de datos con cookie `httpOnly`, límite de intentos de acceso y comprobación de origen en todas las escrituras.
- **IA:** API de Claude (modelo `claude-opus-5-5`, configurable) con salidas estructuradas validadas con Zod y búsqueda web para investigar la competencia. Sin clave, todo funciona en **modo plantilla**: textos originales en español según el tipo de producto (12 categorías), ilustraciones con los colores de la marca mientras no haya fotos autorizadas, precios, paleta y páginas legales. Solo quedan marcados los datos legales que únicamente conoce el dueño, y se rellenan solos al completar los datos del negocio.
- **Shopify:** Admin GraphQL API `2026-10`, a través de una app del Dev Dashboard:
  - **OAuth** con tokens *offline* que caducan y se renuevan solos, para cualquier tienda.
  - ***Client credentials*** para las tiendas de tu misma organización.
- **Generación por pasos:** investigación → marca → precios → contenido → marketing. Cada paso es una petición independiente (máximo 300 s), así que funciona también en plataformas *serverless*.

---

## Instalación local

Requisitos: Node.js 20 o superior.

```bash
cd commerce
npm install
cp .env.example .env.local
npm run secret            # copia el resultado en APP_SECRET dentro de .env.local
npm run dev               # http://localhost:3100
```

La primera vez, la pantalla de acceso te pide crear la cuenta del propietario. Después, en **Integraciones**, completa:

1. **Datos del negocio:** nombre legal, email de atención, plazos de envío y días de devolución. Se usan en las páginas legales y de contacto.
2. **Costes por defecto:** envío, comisiones de pago, IVA, devoluciones, CPA y costes fijos.
3. **Credenciales** (ver abajo).

Otros comandos:

```bash
npm test          # pruebas (finanzas, extracción, seguridad, tema)
npm run lint
npm run typecheck
npm run build && npm start
```

---

## Cómo obtener las credenciales

### Claude (IA) — recomendado

1. Entra en la [consola de Claude](https://console.anthropic.com/settings/keys) y crea una *API key*.
2. Pégala en **Integraciones → Credenciales** o en `ANTHROPIC_API_KEY`.

El uso se factura por consumo en tu cuenta de Anthropic. Generar una tienda completa usa varias llamadas (investigación con búsqueda web, marca, contenido y marketing). Puedes cambiar el modelo en Preferencias.

### Shopify — necesario para subir tiendas

Shopify ya no permite crear *custom apps* desde el admin de la tienda: las apps se crean en el **Dev Dashboard**.

1. Abre el [Dev Dashboard](https://dev.shopify.com/dashboard/) → **Apps** → **Create app** → **Start from Dev Dashboard** y ponle un nombre (p. ej. «Atalaya Commerce»).
2. En **Versions** crea una versión con:
   - **App URL:** tu `APP_URL`. Si la plataforma no es accesible desde internet, `https://shopify.dev/apps/default-app-home`.
   - **Allowed redirection URL(s):** `APP_URL/api/shopify/callback`.
   - **Scopes:** los que muestra la página **Integraciones**, con un botón para copiarlos.

     `read_products, write_products, read_inventory, read_locations, read_orders, read_online_store_pages, write_online_store_pages, read_themes, write_themes, read_legal_policies, write_legal_policies, read_publications, write_publications, read_discounts, write_discounts, read_reports`

   Pulsa **Release**.
3. En **Settings** copia el **Client ID** y el **Client secret** en **Integraciones → Credenciales**.
4. Conecta la tienda en **Integraciones → Shopify** escribiendo `tu-tienda.myshopify.com`:
   - **Conectar con OAuth:** te lleva a Shopify para aprobar los permisos. Sirve para cualquier tienda y necesita que `APP_URL` sea la URL pública HTTPS de la plataforma.
   - **Conexión directa (misma organización):** solo para tiendas de tu organización del Dev Dashboard, con la app instalada desde la tarjeta *Installs*. No necesita redirección; el token dura 24 h y se renueva solo.

Notas:

- **Instalar el tema por API** (`themeCreate`/`themeFilesUpsert`) puede requerir que Shopify conceda una excepción a tu app. Si la subida del tema falla, el resto (producto, páginas, políticas y descuentos) se crea igualmente. Descarga el tema con **Tema (.zip)** e instálalo a mano en **Tienda online → Temas → Añadir tema → Subir archivo zip**.
- **Sesiones y conversión** se leen con ShopifyQL (`read_reports`). Solo aparecen si tu plan de Shopify incluye esos informes; si no, la plataforma muestra «No disponible», nunca una cifra inventada.
- **Los pedidos se sincronizan sin datos personales** de tus clientes (sin nombre, email ni dirección).
- **Ventas por canal.** El canal de cada pedido sale de la última visita que guarda Shopify (`customerJourneySummary`: UTM, origen y web de referencia). Shopify solo lo entrega si la app tiene **acceso a datos protegidos de clientes**: en el Dev Dashboard abre la app → **Settings → Access requests → Protected customer data access → Manage**, marca los datos de cliente (sin nombre, dirección, email ni teléfono), indica que se usan para medir qué canal genera las ventas y pulsa **Request access**. En una app personalizada se concede al momento, sin revisión. Sin ese permiso los pedidos se sincronizan igual, pero aparecen como «Sin atribuir».

### Sincronización automática de pedidos

Define `CRON_SECRET` (al menos 16 caracteres) y llama cada día a `GET /api/cron/sync` con la cabecera `Authorization: Bearer <CRON_SECRET>`. Sincroniza los pedidos de los últimos 7 días de todas las tiendas conectadas (`?dias=1..30` para cambiarlo).

- **Vercel:** ya viene configurado en `vercel.json` (cada día a las 07:00 UTC). Vercel envía la cabecera solo si `CRON_SECRET` está definido.
- **Servidor propio:** una línea en crontab: `0 7 * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://tu-dominio/api/cron/sync`.

### Pexels — opcional

Clave gratuita en [pexels.com/api](https://www.pexels.com/api/) para buscar fotos de ambiente con licencia libre desde la pestaña Producto. Las fotos de tu producto deben ser tuyas o del proveedor con permiso.

---

## Despliegue

La plataforma necesita **un servidor Node.js** y **almacenamiento persistente** (archivo SQLite e imágenes subidas) o, en su lugar, Turso para la base de datos.

### Opción A — Servidor propio o VPS con Docker (recomendada)

```bash
cd commerce
docker build -t atalaya-commerce .
docker run -d --name atalaya-commerce -p 3100:3100 \
  -e APP_SECRET='…' -e APP_URL='https://commerce.tudominio.com' -e SETUP_TOKEN='…' \
  -v atalaya_data:/app/data atalaya-commerce
```

Pon delante un proxy HTTPS (Caddy, Nginx o Cloudflare Tunnel) que apunte al puerto 3100.

### Opción B — Railway, Render o Fly.io

- Directorio raíz: `commerce`.
- Build: `npm ci && npm run build`. Start: `npm start`.
- Añade un **disco persistente** montado en `/app/data` (o la ruta de trabajo + `/data`), o usa Turso.
- Variables: `APP_SECRET`, `APP_URL`, `SETUP_TOKEN` y, si quieres, las credenciales.

### Opción C — Vercel + Turso

- *Root directory:* `commerce`.
- Crea una base de datos en Turso y define `DATABASE_URL=libsql://…` y `DATABASE_AUTH_TOKEN`.
- Las imágenes subidas desde la plataforma necesitan disco. En Vercel, usa las imágenes autorizadas por URL o las de Pexels.
- La generación con IA usa peticiones de hasta 300 s (`maxDuration`), y tu plan de Vercel debe permitirlo.

### Lista de comprobación de producción

- [ ] `APP_SECRET` largo y aleatorio, guardado en un gestor de secretos. **Si lo cambias, las credenciales guardadas dejan de poder descifrarse.**
- [ ] `APP_URL` con HTTPS, igual que en el Dev Dashboard de Shopify.
- [ ] `SETUP_TOKEN` definido hasta crear la cuenta del propietario.
- [ ] Copias de seguridad de `data/commerce.db` (o de Turso).
- [ ] `CRON_SECRET` definido para sincronizar pedidos cada día.

---

## Datos reales y estimaciones

| Etiqueta | Origen |
| --- | --- |
| **Real** | Pedidos, inventario y canal de venta sincronizados de Shopify, y gastos que registras tú (incluido el gasto en anuncios por canal). |
| **Estimación** | Cálculos con tus supuestos de costes: margen, beneficio por pedido, punto de equilibrio, CPA y ROAS mínimos, coste de los pedidos. |
| Extraído / Tuyo / IA / Plantilla | Origen de cada dato de producto, marca y contenido. |

Fórmulas principales (`lib/finance.ts`):

- Ingreso neto = (precio + envío cobrado) / (1 + IVA).
- Costes variables = producto + envío + comisiones de pago + coste esperado de devoluciones + otros.
- Margen de contribución = ingreso neto − costes variables. Beneficio por pedido = margen de contribución − CPA.
- CPA máximo = margen de contribución. ROAS mínimo = ingreso bruto / margen de contribución.
- Punto de equilibrio = costes fijos mensuales / beneficio por pedido.
- CPA real = gasto en publicidad / pedidos. ROAS real = ingresos / gasto en publicidad. La decisión sugerida compara el ROAS real con el de equilibrio y no recomienda nada hasta que el gasto da para juzgar.
- Viabilidad (`lib/viability.ts`): pondera margen, beneficio tras CPA, ROAS de equilibrio, multiplicador sobre coste, ticket y pedidos para cubrir fijos.

---

## Fases

1. ✅ Arquitectura, autenticación, base de datos y cifrado de credenciales.
2. ✅ Panel de control con métricas reales y estimadas.
3. ✅ Generador (extracción, investigación, marca, precios, contenido y marketing), con IA o en modo plantilla.
4. ✅ Integración con Shopify: OAuth o *client credentials*, subida en borrador, tema, páginas, políticas, descuentos de packs y publicación con confirmación.
5. ✅ Editor y vista previa (escritorio y móvil).
6. ✅ Marketing, finanzas, pedidos e inventario, proveedores, analítica, atención al cliente e historial.
7. ✅ Instrucciones de instalación y despliegue.
8. ✅ Herramientas para vender: lanzamiento, viabilidad, UTM, atribución por canal, rentabilidad de anuncios, sincronización diaria y mejoras de conversión del tema.

Siguientes pasos posibles:

- Webhooks de pedidos en tiempo real.
- Varios productos por tienda.
- Exportar el plan de marketing.
- Integración con las APIs de anuncios, siempre sin gastar sin tu aprobación.
- Varios usuarios con roles.
