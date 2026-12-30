# Arquitectura del frontend

La tienda y el panel de administración están hechos con React (Next.js App Router) y organizados con **Feature-Sliced Design (FSD)**.

## Capas

Cada capa solo importa de las capas que están debajo de ella. Nunca importa hacia arriba ni desde otra pieza de su misma capa.

```
app/        Rutas de Next.js. Solo leen datos del servidor y colocan una vista.
src/core/   Arranque de la tienda: estructura común (StoreShell), proveedores, ventanas y estilos globales.
src/views/  Páginas completas armadas con widgets (inicio, tienda, administración).
src/widgets/ Bloques grandes de pantalla (encabezado, tarjeta de producto, banner de la tienda…).
src/features/ Acciones del usuario (agregar a la cotización, filtrar, cambiar sucursal, importar Excel…).
src/entities/ Conceptos del negocio: tipos, reglas y estado (producto, catálogo, cotización, sucursal…).
src/shared/ Lo genérico, sin reglas del negocio: UI base, utilidades, cliente de la API, configuración.
src/server/ Código que solo corre en el servidor (lectura del catálogo, cookie de sucursal).
lib/        Reglas de precios y servidor compartidos con la API y los tests (pricing.mjs, server/).
```

## Reglas

1. **Importa hacia abajo:** `app → core → views → widgets → features → entities → shared`.
2. **Una entrada por pieza:** desde afuera, cada carpeta se importa por su `index.ts`.
3. **Entre entidades** se permite usar tipos y reglas de otra entidad, siempre por su `index.ts` (por ejemplo, el catálogo usa `Product`).
4. **Si una acción necesita otra, súbela.** Si una acción (feature) necesita otra, se combinan en un widget. Si un widget necesita otro, se combinan en una vista o en `core`.
5. **`src/server` no llega al navegador.** Solo lo usan las rutas de `app/` y la API.
6. **Estilos:** se conservan las clases de la versión anterior (`r5-*`, `r7-*`, `rpm-*`) en `src/core/styles`. Para navegar entre páginas se usan enlaces (`<Link className="rpm-link">`) y no botones.

## Estado

- **Catálogo y sucursal:** `entities/catalog` (`useCatalog`). El servidor entrega el catálogo inicial. La sucursal elegida se guarda en la cookie `rpm-branch`.
- **Cotización y favoritos:** `entities/cart` y `entities/favorite`. Se guardan en el navegador (`localStorage` `rpm-draft-v1`), con el mismo formato que la versión anterior.
- **Ventanas:** `shared/model/overlay` (`openOverlay`). `core/overlays` muestra la que esté activa.

## Direcciones

`/` · `/tienda` · `/tienda/[categoria]` · `/ofertas` · `/novedades` · `/mas-vendidos` · `/favoritos` · `/buscar?q=` · `/admin` (`/cotizaciones`, `/cotizaciones/nueva`, `/cotizaciones/[id]`, `/pedidos`, `/pedidos/[id]`, `/productos`, `/productos/[id]`, `/importar`, `/categorias`, `/categorias/[id]`, `/existencias`, `/opiniones`, `/inicio`, `/configuracion`) · `/acceso` (clientes) · `/admin/acceso` (equipo).

## Pedidos

- **Confirmación al instante** (`config.autoConfirm`, en Ajustes; apagada por defecto): si el precio es el publicado y se conocen las existencias, la solicitud nace `aceptada`. Si no, espera respuesta en Cotizaciones.
- **Existencias:** se apartan al pasar a `aceptada` (`lib/server/orders.mjs`, `reserve`) y vuelven a la tienda al cancelar (`release`). Todo ocurre en la misma transacción que cambia el estado.
- **Pasos:** `aceptada → en preparación → lista para retirar → entregada`. Solo se avanza o retrocede un paso (`orderSteps`).
- **Avisos al equipo:** `lib/server/notify.mjs`, por correo y después de guardar. Un fallo del correo no afecta al pedido.
- **Número corto:** `rpm.quotes.number` (#1001, #1002…) lo asigna la base de datos. Se crea con `npm run db:migrate`.

## Panel de administración

- Estructura propia (`src/core/PanelShell`, ruta `app/(panel)`) y estilos propios (`src/core/styles/panel.css`, todo dentro de `#rpm-panel`). No carga los estilos de la tienda.
- **Piezas comunes** en `@/shared/ui/panel`: encabezado, pestañas, filtros, tabla, páginas, menú de fila y botones de guardar. `useFilters` guarda los filtros en la dirección; `useUnsaved` evita salir por un enlace del panel con cambios pendientes.
- **Una sola tienda activa:** `activeBranch` (`lib/storefront.mjs`) la reconoce por `config.storeId`, no por su nombre. En el panel es `useAdmin().store`. Las demás sucursales se conservan sin mostrarse. Existencias, precios y pedidos ya se guardan por sucursal; para abrir otra falta que el cliente elija dónde retirar, un selector en el panel y pasar la sucursal en cotizaciones, existencias y ajustes.
- **Existencias** (`admin/stock`): cada cambio envía la cantidad que se veía (`from`). Si cambió mientras tanto, no se guarda nada y se avisa.
- **Resumen:** ventas y más vendidos aparecen cuando ya hay entregas; la comparación, cuando el mes anterior tuvo ventas desde su primera semana.
- **Categorías** (`lib/categories.mjs`, `config.categories`): los productos las usan por su nombre, así que renombrar actualiza sus productos y guarda la dirección anterior en `slugs`. Inhabilitar oculta también sus productos (`lib/storefront.mjs`). Las que llegan con un producto o una importación se agregan solas al final.
- **Página de inicio** (`lib/home.mjs`, `config.home`): una sola lista define el valor inicial, el formulario del panel y la validación de cada texto. Para hacer editable algo nuevo, agrega ahí el campo y léelo con `useHome()`. Solo se guarda lo que cambió.
- `admin/config` (Ajustes) conserva categorías e inicio: cada uno se guarda por su propia ruta.
