# E2 · Catálogo e inventario: historias de usuario

Épica: [epicas.md](epicas.md#e2--catálogo-e-inventario). Fuente: [PRD](../prd/PRD.md). Los ids de alcance (§3), reglas (RN), supuestos (S) y decisiones de diseño (DD) son los del PRD. Datos: [catálogo demo](../../catalogo_demo_estudiantes/LEEME.md) y [migración 001](../../supabase/migrations/001_extension_catalogo.sql).

### HU-2.1 · Ver el catálogo por pestañas
Como estudiante, quiero ver los equipos, kits y espacios agrupados en pestañas, con foto, descripción y estado, para encontrar lo que necesito desde el celular.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 7, 31. **Reglas:** RN-28, RN-29, RN-30, RN-34, RN-45. **Supuestos y decisiones:** S3, S13, S51, S53; DD-07, DD-08, DD-09.
- La disponibilidad en un rango de fechas (en uso por otra reserva) es de HU-3.2. Esta historia muestra el catálogo y el estado propio de cada unidad.

**Criterios de aceptación:**

- **CA-2.1.1 · Pestañas (DD-08)**
  DADO un estudiante en el catálogo,
  CUANDO lo abre,
  ENTONCES ve las pestañas Cámaras, Audio, Luces, Otros, Kits y Espacios, en ese orden, y cada producto aparece en la pestaña del `grupo` de su categoría.
- **CA-2.1.2 · Tarjeta de producto por unidad**
  DADO el producto «Oculus quest» con unidades #1 y #2 disponibles,
  CUANDO el estudiante ve su tarjeta,
  ENTONCES ve la foto, el nombre, la descripción y el selector de unidades «#1», «#2» como tallas (S53), sin costo, serie ni notas internas (S51).
- **CA-2.1.3 · Unidad en mantenimiento (RN-29, RN-45)**
  DADO una unidad #2 en `mantenimiento`,
  CUANDO el estudiante ve la tarjeta,
  ENTONCES la #2 se ve con la nota «mant.», no se puede elegir y no muestra fecha estimada.
- **CA-2.1.4 · Unidades que no se muestran (RN-28, S49)**
  DADO unidades en `dañado`, `extraviado` o `baja`,
  CUANDO el estudiante ve el catálogo,
  ENTONCES esas unidades no aparecen en ningún selector, y un producto sin ninguna unidad visible no aparece.
- **CA-2.1.5 · Ítem por cantidad (S3, DD-09)**
  DADO «Avenger Steel Baby Stand», que se maneja por cantidad,
  CUANDO el estudiante ve su tarjeta,
  ENTONCES ve un selector numérico en lugar del selector de unidades.
- **CA-2.1.6 · Fotos (RN-34, S13, DD-07)**
  DADO un producto con tres fotos y otro sin foto,
  CUANDO el estudiante ve sus tarjetas,
  ENTONCES el primero muestra solo las dos primeras fotos y el segundo un recuadro «Sin foto», sin iconos.
- **CA-2.1.7 · Kits y espacios**
  DADO la pestaña Kits y la pestaña Espacios,
  CUANDO el estudiante las abre,
  ENTONCES ve cada kit con su nombre propio («KIT Sony PXW-Z90V #1») y su contenido, y solo los espacios que un estudiante puede reservar (CA-2.4.3).
- **CA-2.1.8 · Solo vistas del estudiante (S51)**
  DADO un estudiante con sesión iniciada,
  CUANDO consulta `assets` o `v_catalogo` directamente con su sesión,
  ENTONCES no obtiene ninguna fila.

### HU-2.2 · Mantener productos y unidades
Como admin, quiero crear, editar y dar de baja productos y unidades, y cambiar el estado de cada unidad, para que el catálogo refleje la bodega.

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic).
- **Alcance:** 22. **Reglas:** RN-27, RN-29, RN-30, RN-34. **Supuestos:** S46, S48, S49, S50, S53, S55.
- **Demo del 2 dic (D3):** el cliente pidió hacerlo con un formulario como el de Cuentas (campos, categoría, foto, nivel y número de unidades) y no con un Excel externo. Separar un kit está en CA-2.3.2.

**Criterios de aceptación:**

- **CA-2.2.1 · Crear un producto**
  DADO el admin en el catálogo,
  CUANDO crea un producto con nombre, descripción, categoría y hasta dos fotos,
  ENTONCES el producto queda creado y aparece en la pestaña de su categoría.
- **CA-2.2.2 · Agregar una unidad (S53)**
  DADO «Oculus quest» con unidades #1 y #2,
  CUANDO el admin agrega una unidad con su número de serie,
  ENTONCES la nueva unidad recibe el número #3 y queda `disponible`.
- **CA-2.2.3 · Cambiar el estado (RN-27)**
  DADO una unidad `disponible`,
  CUANDO el admin la pone en `mantenimiento`, `dañado` o `extraviado`, o la devuelve a `disponible`,
  ENTONCES el estado cambia; el admin nunca puede elegir `en uso` a mano.
- **CA-2.2.4 · Dar de baja (S49)**
  DADO una unidad con reservas pasadas,
  CUANDO el admin la da de baja,
  ENTONCES desaparece de todos los catálogos y su historial se conserva.
- **CA-2.2.5 · Más de dos fotos (RN-34)**
  DADO un producto con dos fotos,
  CUANDO el admin intenta agregar una tercera,
  ENTONCES no se agrega y se le dice que el máximo son dos.
- **CA-2.2.6 · Solo el admin (S54)**
  DADO un estudiante con sesión iniciada,
  CUANDO intenta crear, editar o cambiar el estado de un producto o unidad,
  ENTONCES la base de datos lo rechaza.
- **CA-2.2.7 · Editar un producto o una unidad (D3)**
  DADO «Tascam DR-40» en el catálogo,
  CUANDO el admin cambia su nombre, descripción, categoría o fotos, o el número de serie de su unidad #2,
  ENTONCES el cambio se ve en el catálogo y las reservas existentes siguen apuntando a la misma unidad.
- **CA-2.2.8 · Crear con varias unidades (D3)**
  DADO el admin creando un producto con el formulario,
  CUANDO indica 4 unidades,
  ENTONCES el producto queda con las unidades #1 a #4, todas `disponible`.
- **CA-2.2.9 · Nivel del producto (D3, S55)**
  DADO el admin creando o editando un producto,
  CUANDO le pone nivel 2,
  ENTONCES el nivel queda guardado y el admin lo ve; mientras S55 no se confirme, no impide ninguna reserva.

### HU-2.3 · Mantener kits
Como admin, quiero crear, editar y separar kits con nombre propio, para ofrecer conjuntos de equipos.

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic).
- **Alcance:** 22. **Reglas:** RN-31. **Supuestos:** S1.

**Criterios de aceptación:**

- **CA-2.3.1 · Crear un kit**
  DADO el admin,
  CUANDO crea «KIT Sony PXW-Z90V #3» con una cámara Sony PXW-Z90V y un trípode Manfrotto 500A,
  ENTONCES el kit aparece en la pestaña Kits con ese nombre y su contenido.
- **CA-2.3.2 · Separar un kit**
  DADO un kit con cámara, trípode y lente,
  CUANDO el admin le quita el lente,
  ENTONCES el kit queda con cámara y trípode, y el lente se puede reservar suelto.
- **CA-2.3.3 · Nombre obligatorio**
  DADO el admin creando un kit,
  CUANDO lo deja sin nombre o sin componentes,
  ENTONCES el kit no se crea y se le dice qué falta.

### HU-2.4 · Mantener espacios
Como admin, quiero crear y editar espacios y marcar los que son solo para profesores y admin, para que el estudiante no los reserve.

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic). CA-2.4.3 ya lo cubre la Spec 09.
- **Alcance:** 22, 23. **Reglas:** RN-32, RN-33. **Supuestos:** S2, S52.

**Criterios de aceptación:**

- **CA-2.4.1 · Crear y editar**
  DADO el admin en «Espacios»,
  CUANDO crea o edita un espacio con nombre, descripción y foto,
  ENTONCES el cambio se ve en la pestaña Espacios.
- **CA-2.4.2 · Solo profesores y admin**
  DADO el «Estudio de TV»,
  CUANDO el admin lo marca como solo para profesores y admin,
  ENTONCES desaparece del catálogo del estudiante y sigue disponible para las reservas que hace el admin (HU-4.5).
- **CA-2.4.3 · El estudiante no puede reservarlo**
  DADO un espacio marcado como solo para profesores y admin,
  CUANDO un estudiante envía una solicitud que lo incluye por la API,
  ENTONCES la solicitud se rechaza.
- **CA-2.4.4 · Computadoras del laboratorio (RN-33)**
  DADO el «Laboratorio MS-204»,
  CUANDO el admin le asocia unidades (estación 1, 2…),
  ENTONCES el estudiante puede reservar una estación como unidad o el espacio completo aparte.

### HU-2.5 · Cargar el catálogo demo
Como equipo, queremos el catálogo demo del profesor cargado en Supabase, para desarrollar y presentar el avance con datos reales.

- **Estado:** refinada. **2 dic:** Must. El catálogo completo se carga con la importación desde el Excel (HU-2.7).
- **Alcance:** 24 (parte del 2 dic, S31). **Supuestos:** S46, S48.

**Criterios de aceptación:**

- **CA-2.5.1 · Catálogo demo**
  DADO un proyecto de Supabase nuevo,
  CUANDO se siguen los pasos del README (catálogo demo y migraciones en orden),
  ENTONCES el catálogo tiene 30 productos, 100 unidades, 10 ítems por cantidad y 5 kits, y las fotos se ven.
- **CA-2.5.2 · Restaurar**
  DADO el catálogo con cambios,
  CUANDO se vuelve a ejecutar `catalogo_demo.sql` y todas las migraciones en orden,
  ENTONCES el catálogo vuelve a sus datos originales y la app funciona sin errores. Restaurar es solo para desarrollo (S48).

### HU-2.6 · Configurar horarios y feriados
Como admin, quiero configurar el horario de la bodega, los feriados, el fin de semestre y horarios especiales por equipo o espacio, para que las reservas respeten cuándo se atiende.

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic): quedan la pantalla de configuración, los horarios especiales y los días con solo espacios (CA-2.6.2 a CA-2.6.6). Los feriados y el fin de semestre ya se cargan por migración (Spec 07).
- **Alcance:** 33. **Reglas:** RN-08 a RN-11, RN-14. **Supuestos:** S8, S21, S36, S37.

**Criterios de aceptación:**

- **CA-2.6.1 · Horario general por defecto**
  DADO un sistema recién instalado,
  CUANDO se consulta el horario,
  ENTONCES es de lunes a viernes, con franjas de 08:30 a 17:00 cada 30 min (RN-08, RN-09).
- **CA-2.6.2 · Feriado**
  DADO el admin,
  CUANDO marca el `vie 25 dic` como feriado,
  ENTONCES ese día no se puede elegir ni para retirar ni para devolver (RN-10).
- **CA-2.6.3 · Fin de semestre (S37)**
  DADO el admin,
  CUANDO configura el fin del semestre en curso,
  ENTONCES ninguna reserva puede terminar después de esa fecha.
- **CA-2.6.4 · Horario especial (RN-11, S21)**
  DADO un producto o espacio con horario especial,
  CUANDO un estudiante elige fechas para él,
  ENTONCES se validan las franjas de ese horario y no las generales. Si no tiene horario especial, usa el general.
- **CA-2.6.5 · Franjas no válidas**
  DADO el admin configurando un horario,
  CUANDO pone horas que no caen en múltiplos de 30 min o un fin antes del inicio,
  ENTONCES el horario no se guarda y se le dice por qué.
- **CA-2.6.6 · Un día con solo espacios (RN-10, S57, demo del 2 dic)**
  DADO el «Estudio Podcast» con horario especial los sábados y ningún otro ítem abierto ese día,
  CUANDO el estudiante elige las fechas,
  ENTONCES el `sáb 5 dic` se puede elegir y dice que ese día solo hay espacios disponibles, y el catálogo de esas fechas solo ofrece los espacios abiertos. Sin ningún espacio con horario el sábado, el sábado sigue «cerrado».

### HU-2.7 · Importar el catálogo desde el Excel
Como admin, quiero subir el Excel del catálogo y que el sistema lo cargue, para tener el catálogo completo sin saber SQL.

- **Estado:** criterios parciales; falta que el cliente responda las preguntas de la [revisión de catálogos](../revision-catalogos.md) y confirme el formato del Excel. **Avance 3:** Should (S31, S46).
- **Alcance:** 24. **Reglas:** RN-27, RN-30, RN-32, RN-34. **Supuestos:** S3, S46, S48, S49. Cumple el criterio de éxito 10.

**Criterios de aceptación (parte ya decidida):**

- **CA-2.7.1 · Carga desde el Excel**
  DADO el admin con el Excel del catálogo,
  CUANDO lo sube en la app,
  ENTONCES el sistema carga productos, unidades, ítems por cantidad y kits sin que nadie escriba SQL.
- **CA-2.7.2 · Actualiza, no recrea (S46)**
  DADO un catálogo ya cargado,
  CUANDO el admin vuelve a importar,
  ENTONCES cada unidad, ítem por cantidad y kit se reconoce por su `legacy_id`, y cada producto por su `slug`: los que ya existen se actualizan y conservan su id, y los nuevos se agregan.
- **CA-2.7.3 · Las reservas sobreviven (S46)**
  DADO una reserva de «Oculus quest #2»,
  CUANDO el admin importa el Excel completo,
  ENTONCES la reserva sigue apuntando a la misma unidad, con sus fechas y su estado.
- **CA-2.7.4 · Unidades que ya no están (S49)**
  DADO una unidad del catálogo que no aparece en el Excel nuevo,
  CUANDO se importa,
  ENTONCES pasa a `baja` y conserva su historial; nunca se borra.
- **CA-2.7.5 · Errores por fila**
  DADO un Excel con filas que no se pueden cargar (sin nombre, con un `legacy_id` repetido…),
  CUANDO se importa,
  ENTONCES no se carga ninguna fila (todo o nada), el catálogo queda como estaba y el admin ve qué filas fallaron y por qué, para corregir el Excel y volver a subirlo.
- **CA-2.7.6 · Solo el admin**
  DADO un estudiante con sesión iniciada,
  CUANDO llama a la importación por la API,
  ENTONCES se le niega el acceso y no se cambia nada.

### HU-2.8 · Fechas y categorías fijas al bajar por el catálogo
Como estudiante, quiero que mis fechas y las categorías se queden arriba mientras bajo por el catálogo, para cambiar de categoría sin volver a subir.

- **Estado:** refinada; spec escrita: Spec 17 (Por hacer). **Prioridad:** la pidió el cliente en la demo del 2 dic (D5); primera del avance 3.
- **Alcance:** 7, 31. **Decisiones:** DD-11, DD-12.
- **Amplía:** HU-2.1 (el catálogo de la Spec 08, con la grilla de la Spec 16).

**Criterios de aceptación:**

- **CA-2.8.1 · Quedan fijos al bajar**
  DADO el catálogo con más tarjetas que las que caben en la pantalla, a 390 px y a 1280 px,
  CUANDO el estudiante baja,
  ENTONCES el bloque «Tus fechas» y la fila de pestañas quedan pegados al borde superior de la pantalla, con fondo blanco, y las tarjetas pasan por debajo sin verse a través de ellos.
- **CA-2.8.2 · Cambiar de categoría desde abajo**
  DADO el estudiante a mitad del catálogo,
  CUANDO toca otra pestaña,
  ENTONCES ve la nueva categoría desde su primera tarjeta, sin tener que subir.
- **CA-2.8.3 · La barra superior se va**
  DADO el catálogo,
  CUANDO el estudiante baja,
  ENTONCES la barra negra con el logo y «Mis reservas» se va con el scroll y vuelve al subir.
- **CA-2.8.4 · Sin tapar nada**
  DADO el carrito con ítems,
  CUANDO el estudiante llega al final del catálogo,
  ENTONCES la última tarjeta se ve completa, entre las franjas fijas de arriba y la barra del carrito de abajo, y «Cambiar» y las pestañas siguen funcionando con el teclado.
