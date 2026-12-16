# Catálogo completo de equipos COCOA USFQ — Supabase

Este es el catálogo completo de la bodega, listo para cargarse en Supabase. Tiene las mismas tablas que la versión demo, así que lo que construyeron para el demo funciona igual.

| Contenido | Cantidad |
|---|---|
| Productos (modelos) | 508 |
| Unidades con número de serie (`assets`) | 965 |
| Lotes por cantidad (`stock_items`) | 179 |
| Categorías | 17 |
| Kits / componentes | 81 / 578 |
| Fotos | 246 archivos (28.8 MB) |

Archivos del ZIP:
- `catalogo.sql`: esquema, seguridad y datos. Se ejecuta una sola vez y sirve también para restaurar.
- `fotos/`: todas las imágenes del catálogo (productos y kits).
- `csv/`: una tabla por archivo, por si quieren revisar los datos en Excel.

## Instalar (unos 15 minutos)

1. **Crea el proyecto** en https://supabase.com (plan gratuito). Si ya tienen el proyecto del demo, pueden usar el mismo: el script reemplaza las tablas del catálogo.
2. **Crea el bucket de fotos**:
   1. Ve a **Storage → New bucket**.
   2. Ponle de nombre `catalogo` (exacto, en minúsculas) y activa **Public bucket**.
   3. Si ya existe del demo, úsalo tal cual.
3. **Sube las fotos**:
   1. Abre el bucket y pulsa **Upload files**.
   2. Selecciona **todos** los archivos de la carpeta `fotos/` (Ctrl+A) y espera a que terminen los 246. Van sueltos, sin subcarpeta.
   3. Si el navegador se traba, súbelas en tandas de unas 100.
4. **Copia tu Project URL**: está en **Project Settings → API → Project URL** (algo como `https://abcdxyz.supabase.co`).
5. **Pon la URL en el script**:
   1. Abre `catalogo.sql` con un editor de texto (VS Code, Bloc de notas).
   2. En la línea marcada con ⚙️, reemplaza `https://TU-PROYECTO.supabase.co` por tu Project URL.
   3. Guarda el archivo.
6. **Ejecuta el script**:
   1. Copia todo el contenido del archivo.
   2. Pégalo en **SQL Editor → New query** y pulsa **Run**.
   3. Supabase avisa que la consulta tiene operaciones destructivas (borra y crea tablas). Confirma con **Run this query**.
7. **Comprueba** que todo cargó:
   ```sql
   select (select count(*) from products) productos,
          (select count(*) from assets) unidades,
          (select count(*) from kits) kits;
   select name, category, serialized_units, stock_units, image_url
     from v_catalogo where image_url is not null limit 5;
   ```
   Abre una `image_url` en el navegador: debe mostrar la foto.

### Si olvidaste cambiar la URL
No hace falta repetir todo. Ejecuta esto con tu URL:
```sql
update product_images set url = 'https://TU-URL.supabase.co/storage/v1/object/public/catalogo/' || storage_path;
update kits set image_url = 'https://TU-URL.supabase.co/storage/v1/object/public/catalogo/' || image_path where image_path is not null;
```

### Si el SQL Editor no acepta el archivo
El script pesa unos 362 KB. Si el editor se pone lento, cárgalo con `psql`. La cadena de conexión está en **Connect → Connection string**:
```bash
psql "postgresql://postgres.[ref]:[CONTRASEÑA]@[host]:5432/postgres" -f catalogo.sql
```

## Restaurar
Vuelve a ejecutar `catalogo.sql`. Borra las tablas del catálogo y las crea de nuevo con los datos originales. Las fotos del bucket no se tocan.
⚠️ Las tablas suyas que tengan llaves foráneas hacia estas pierden esas llaves (`cascade`). Antes de restaurar, guarden el SQL de sus propias tablas para volver a crearlas.

## Cómo está organizado
- **`products`** es el modelo que ve el usuario ("Tascam DR-40").
- **`assets`** son las unidades físicas con serie. Cada una tiene su `status`: `disponible`, `mantenimiento` o `baja`. Los préstamos se hacen sobre una unidad concreta.
- **`stock_items`** son ítems sin serie que se cuentan (`quantity`): cables, banderas, cuñas.
- **`kits` + `kit_items`** son conjuntos que se prestan juntos y su contenido (producto × cantidad). `kit_items.asset_id` se llena solo cuando el kit usa una unidad específica.
- **`categories`** y **`product_images`** guardan la categoría y las fotos de cada producto.
- **Vistas listas para el frontend:**
  - `v_catalogo`: producto + categoría + unidades disponibles + foto principal.
  - `v_kits`: cada kit con su contenido en JSON.
- **`legacy_id`** guarda el ID original del sistema anterior (EZRentOut).

## Usar desde la app (supabase-js)
```js
const { data: equipos } = await supabase.from('v_catalogo').select('*').order('name')
const { data: kits } = await supabase.from('v_kits').select('*')
const { data: unidades } = await supabase.from('assets')
  .select('id, serial_number, status').eq('product_id', 1)

// Alternativa a la columna url: construir la URL con el cliente
const { data } = supabase.storage.from('catalogo').getPublicUrl(img.storage_path)
```

## Seguridad
Todas las tablas tienen **RLS de solo lectura pública**. Para insertar o editar desde la app, creen sus propias políticas, por ejemplo:
```sql
create policy "usuarios autenticados editan unidades" on public.assets
  for update to authenticated using (true) with check (true);
```
No hay tablas de usuarios ni de reservas: diseñarlas es parte del proyecto.

## Datos a tener en cuenta
- **289 de 508 productos no tienen categoría** porque no estaban publicados en la tienda web.
- **298 productos no tienen foto.** La tienda web solo tiene fotos de 210 productos. Muestren una imagen por defecto cuando `image_url` sea `null`.
- **7 equipos aparecen como unidades con serie y también como stock** (Sony MDR-7506, Pinzas Grandes, 4 Auray, K-Tek KE-89CC); puede haber doble conteo.
- **5 kits tienen el contenido incompleto** (Kit Audio F8 #4, Kit audio Producción #1, KIT minor de Foto Canon #1 a #3); el detalle está solo en `description`.
- **12 Samsung S26 y el Kit lentes Cine Alta** se agregaron desde la web; no tienen costo, fecha de compra ni Bundle#.
- **Todas las unidades están como `disponible`.** Muchas no tienen serie, costo o fecha de compra.

Los proyectos gratuitos de Supabase se **pausan tras 7 días sin uso**; se reactivan desde el panel.
