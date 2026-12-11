# Wireframes · Spec 34 · Importar el catálogo desde el Excel (HU-2.7)

Son para la Spec 34 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan al catálogo del panel la pantalla «Importar desde Excel», que carga o actualiza el catálogo completo sin SQL (alcance 24, S46). Son pantallas del panel, con wireframes de celular (390 px) y, para la pantalla base y la revisión, de computadora (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Campo», «Mensaje de error», «Mensaje de éxito», «Mensaje de carga», «Pantallas del producto · Admin») y los wireframes de la Spec [21](../../21-productos-unidades/wireframes/README.md).

**Datos de ejemplo:**

- El archivo es `catalogo-cocoa-dic.xlsx`. Las cantidades del resumen son inventadas, y el catálogo actual es el demo.
- Las unidades que pasan a baja son del catálogo demo. La Sony VPLL - Converter #1 ya trae la nota «Se sugiere dar de baja.».
- Ana tiene la Tascam DR-40 #9 en una reserva aprobada del jue 17 dic.
- **Los criterios son parciales:** el cliente todavía no confirma el formato del Excel ni responde la [revisión de catálogos](../../../revision-catalogos.md). Los nombres de las hojas y de las columnas que se ven aquí son provisionales.

## HU-2.7 · Importar el catálogo desde el Excel

Historia y criterios: [E2-catalogo-e-inventario.md](../../../backlog/E2-catalogo-e-inventario.md#hu-27--importar-el-catálogo-desde-el-excel).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Importar desde Excel | [importar-movil.svg](importar-movil.svg) · [importar-escritorio.svg](importar-escritorio.svg) | CA-2.7.1 |
| Revisión antes de importar | [revision-movil.svg](revision-movil.svg) · [revision-escritorio.svg](revision-escritorio.svg) | CA-2.7.2, CA-2.7.3, CA-2.7.4 |
| Errores por fila | [errores-movil.svg](errores-movil.svg) | CA-2.7.5 |
| Baja con reserva activa | [baja-con-reserva-movil.svg](baja-con-reserva-movil.svg) | CA-2.7.4, CA-2.7.3 |
| Catálogo importado | [importado-movil.svg](importado-movil.svg) | CA-2.7.1 |

**Sin pantalla:**

- CA-2.7.6: un estudiante que llama a la importación por la API recibe 403 y no cambia nada. Lo cubren los tests.
- CA-2.7.2 y CA-2.7.3 se ven en el resumen («se actualizan», «Las reservas no cambian»). Que cada fila conserve su id (por `legacy_id` o por `slug`) lo comprueban los tests y la verificación en la base de datos.

### Decisiones

- **Dónde se entra:** un secundario «Importar desde Excel» en el Catálogo, debajo de «Nuevo producto» en el celular y a su izquierda en la computadora. Abre `/admin/catalogo/importar`, con «← Catálogo».
- **El archivo:**
  - un solo campo, «Archivo del catálogo», con «Elegir archivo» y, ya elegido, su nombre, su tamaño y «Cambiar»;
  - la ayuda dice qué trae: «Un Excel (.xlsx) con las hojas del catálogo: productos, unidades, ítems por cantidad y kits. Hasta 5 MB.»;
  - otro formato o un archivo de más de 5 MB: en el campo, «Sube un Excel (.xlsx) de hasta 5 MB.».
- **Dos pasos:**
  - «Revisar el archivo» lee el Excel y lo valida **sin cambiar nada** («Revisando el archivo…», DD-05);
  - si todo está bien, se abre «Revisa la importación», con el resumen por tipo (nuevos, se actualizan, pasan a baja), la lista de las unidades que pasan a baja y la nota gris «Las reservas no cambian: cada una sigue con sus unidades, sus fechas y su estado.»;
  - «Importar el catálogo» (el único primario; «Importando…», sin poder tocar nada) aplica todo en una sola transacción. «Cambiar archivo» vuelve al primer paso, y «Cancelar» vuelve al Catálogo sin cambiar nada;
  - si el catálogo cambió entre la revisión y la confirmación, el servidor vuelve a validar. Ante cualquier error, no se aplica nada y se muestra como en el primer paso.
- **Errores por fila (CA-2.7.5):**
  - en el primer paso, arriba, «No se puede importar: 3 filas tienen errores. Corrígelas en el Excel y vuelve a subirlo.»;
  - debajo, «Filas con errores (3)», cada una con la hoja y la fila («Hoja Unidades · filas 22 y 31») y qué pasa, en una frase («El legacy_id 1203 está repetido.»);
  - se muestran todas las filas con error, no solo la primera, hasta 50; si hay más, «y 12 filas más con errores».
- **Baja con reserva activa:**
  - una unidad que no está en el Excel pero está en una reserva pendiente o aprobada bloquea la importación, con la regla de la baja manual (Spec 21);
  - el mensaje la nombra con la reserva y su fecha, y dice qué hacer: cambiarla en esa reserva o agregarla al Excel;
  - el enlace «Ver la reserva de Ana» abre «Editar la reserva» (DD-17).
- **Al importar:** vuelve al Catálogo con «Importaste el catálogo: 12 productos nuevos, 30 actualizados y 3 unidades dadas de baja. Las reservas no cambiaron.».
- **Fuera de estos wireframes:**
  - el formato del Excel (hojas, columnas y cómo se marcan los kits), que se fija en la spec cuando el cliente lo confirme;
  - las fotos, que no vienen en el Excel;
  - deshacer una importación;
  - la versión en inglés, que usa la misma estructura: «Import from Excel», «Catalog file», «Check the file», «Review the import», «What will change», «Retired (3)», «Import the catalog», «Rows with errors (3)».
- **Textos nuevos que no están en DESIGN.md:** todos los de estas pantallas. Se agregan a DESIGN.md con la spec. La decisión ya está en el PRD (DD-31).
