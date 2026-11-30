# Catálogo DEMO de equipos COCOA USFQ (30 productos)

Es una versión reducida del catálogo real para el demo. Tiene las mismas tablas que la versión completa, así que una app hecha sobre esta funciona igual con el catálogo completo.

| Contenido | Cantidad |
|---|---|
| Productos (modelos) | 30 |
| Unidades con número de serie (`assets`) | 100 |
| Lotes por cantidad (`stock_items`) | 10 |
| Categorías | 13 |
| Kits / componentes | 5 / 19 |
| Fotos | 34 (4.4 MB) |

## Instalar (unos 10 minutos)

1. **Crea el proyecto** en https://supabase.com (plan gratuito).
2. **Sube las fotos**:
   1. Entra a **Storage → New bucket**.
   2. Ponle de nombre `catalogo` (exacto, en minúsculas) y activa **Public bucket**.
   3. Abre el bucket y arrastra **todos los archivos** de la carpeta `fotos/`. Van sueltos, sin subcarpeta.
3. **Copia tu Project URL**, que está en **Project Settings → API → Project URL** (algo como `https://abcdxyz.supabase.co`).
4. **Carga los datos**:
   1. Abre `catalogo_demo.sql` en un editor de texto.
   2. En la línea marcada con ⚙️, reemplaza `https://TU-PROYECTO.supabase.co` por tu Project URL.
   3. Copia todo el archivo, pégalo en **SQL Editor → New query** y pulsa **Run**.
5. **Comprueba** que todo cargó:
   ```sql
   select name, category, serialized_units, stock_units, image_url from v_catalogo;
   ```
   Abre una de las `image_url` en el navegador: debe mostrar la foto.

### Si olvidaste cambiar la URL
No hace falta repetir todo. Ejecuta esto con tu URL:
```sql
update product_images set url = 'https://TU-URL.supabase.co/storage/v1/object/public/catalogo/' || storage_path;
update kits set image_url = 'https://TU-URL.supabase.co/storage/v1/object/public/catalogo/' || image_path where image_path is not null;
```

## Restaurar
Vuelve a ejecutar `catalogo_demo.sql`. Borra las tablas del catálogo y las crea de nuevo con los datos originales. Las fotos del bucket no se tocan.
⚠️ Las tablas tuyas que tengan llaves foráneas hacia estas pierden esas llaves (`cascade`).

## Cómo está organizado
- **`products`** es el modelo que ve el usuario ("Tascam DR-40").
- **`assets`** son las unidades físicas con serie: hay 9 filas "Tascam DR-40", cada una con su número de serie y su `status` (`disponible` / `mantenimiento` / `baja`). Los préstamos se hacen sobre una unidad concreta.
- **`stock_items`** son ítems sin serie que se cuentan (`quantity`), por ejemplo los soportes Avenger.
- **`kits` + `kit_items`** son conjuntos que se prestan juntos y su contenido (producto × cantidad). Por ejemplo, el "KIT Sony PXW-Z90V #1" lleva una cámara y un trípode.
- **`categories`** y **`product_images`** guardan la categoría y las fotos de cada producto.
- **Vistas listas para el frontend:**
  - `v_catalogo`: producto + categoría + unidades disponibles + foto principal.
  - `v_kits`: cada kit con su contenido en JSON.
- **`legacy_id`** guarda el ID original del sistema anterior (EZRentOut).

## Seguridad
Todas las tablas tienen **RLS de solo lectura pública**. Para insertar o editar desde tu app (por ejemplo reservas), crea tus propias tablas y políticas:
```sql
create policy "usuarios autenticados editan" on public.assets
  for update to authenticated using (true) with check (true);
```
No hay tablas de usuarios ni de reservas: diseñarlas es parte del proyecto.

## Datos a tener en cuenta
- 6 productos (componentes de kits que no estaban publicados en la tienda original) no tienen foto. Tu frontend debe mostrar una imagen por defecto cuando `image_url` es `null`.
- Algunos productos no tienen descripción, marca o modelo.

## Ejemplo con supabase-js
```js
const { data: equipos } = await supabase.from('v_catalogo').select('*').order('name')
const { data: kits } = await supabase.from('v_kits').select('*')
const { data: unidades } = await supabase.from('assets')
  .select('id, serial_number, status').eq('product_id', 26)
```
