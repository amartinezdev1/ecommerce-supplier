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

`/` · `/tienda` · `/tienda/[categoria]` · `/ofertas` · `/novedades` · `/mas-vendidos` · `/favoritos` · `/buscar?q=` · `/admin` (`/importar`, `/cotizaciones`, `/configuracion`, `/equipo`) · `/acceso`.
