# Wireframes · Spec 36 · Ver el score del estudiante (HU-4.8)

Son para la Spec 36 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan el score de cada estudiante (alcance 21, S4, S22, S63) al perfil (Specs 30 y 35) y a la bandeja de Solicitudes. Son pantallas del panel, con wireframes de celular (390 px) y, para el perfil y Solicitudes, de computadora (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin») y los wireframes de las Specs [30](../../30-perfil-estudiante/wireframes/README.md), [35](../../35-incidencias/wireframes/README.md) y [29](../../29-reserva-admin/wireframes/README.md).

**Datos de ejemplo:**

- Ana Torres tiene las cinco incidencias de los wireframes de la Spec 35:
  - restan una entrega tardía (−10) y un no retiro (−10): score 80;
  - no restan el bloqueo del mismo día que la entrega tardía (CA-4.8.2), el daño anulado ni la «Otra» que lo anula (CA-4.8.3).
- El ejemplo de CA-4.8.1 (una entrega tardía, un no retiro y un daño sin anular: 55) se prueba en los tests, no se dibuja.
- Bruno Andrade tiene incidencias que restan 135, así que su score es 0 (CA-4.8.4).
- Los nombres son inventados.

## HU-4.8 · Ver el score del estudiante

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-48--ver-el-score-del-estudiante).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Perfil con score | [perfil-movil.svg](perfil-movil.svg) · [perfil-escritorio.svg](perfil-escritorio.svg) | CA-4.8.1, CA-4.8.2, CA-4.8.3, CA-4.8.5 |
| Perfil sin incidencias | [perfil-sin-incidencias-movil.svg](perfil-sin-incidencias-movil.svg) | CA-4.8.4 |
| Solicitudes con score | [solicitudes-movil.svg](solicitudes-movil.svg) · [solicitudes-escritorio.svg](solicitudes-escritorio.svg) | CA-4.8.6, CA-4.8.4 |

**Sin pantalla:**

- CA-4.8.7: un estudiante que pide su score por la API recibe 403, y ninguna ruta suya lo devuelve. Lo cubren los tests.
- Del resto de CA-4.8.4, que se cuente toda la historia y que una entrega tardía de varios días reste solo 10, no se ve en pantalla: lo comprueban los tests de la función del score.

### Decisiones

- **En el perfil:**
  - el recuadro «Semestre» pasa a llamarse «Semestre y score», porque S22 pide mostrarlos juntos;
  - debajo de «Editar semestre», una línea divisoria y «Score 80 / 100» en 20 px;
  - después va de dónde sale. Primero, lo que resta, agrupado por tipo y en el orden de la fórmula: «1 entrega tardía (−10) · 1 no retiro (−10)». Con más de uno del mismo tipo: «2 daños (−50)»;
  - en gris, lo que no resta: «No restan: 1 bloqueo por la entrega tardía · 1 daño anulado · 1 «Otra»». Sin incidencias, «Sin incidencias.»;
  - con el score en 0 y restas que suman más de 100, el desglose muestra todo lo que resta, sin recortar.
- **En Solicitudes:**
  - la línea debajo del nombre pasa a «3.º semestre · score 80», en las tarjetas del celular y en la columna «Para» de la tabla, en todas las secciones;
  - el nombre del estudiante es un enlace a su perfil (`/admin/cuentas/:id`). Las reservas de profesor (DD-26) no tienen score ni enlace.
- **Solo el número, sin semáforo:** sin colores, iconos ni rangos («bueno», «riesgo»). La fórmula todavía no la valida el cliente (S4), y un rango sería una regla nueva.
- **Se calcula, no se guarda:** el servidor lo calcula al pedir el perfil o la bandeja, a partir de las incidencias. Así siempre está al día y nunca se edita.
- **Fuera de estos wireframes:**
  - el score en Cuentas;
  - un historial del score en el tiempo;
  - la versión en inglés, que usa la misma estructura: «Semester and score», «Score 80 / 100», «1 late return (−10) · 1 no pick-up (−10)», «Not counted: 1 block from the late return · 1 voided damage · 1 "Other"», «No incidents.», «Semester 3 · score 80».
- **Textos nuevos que no están en DESIGN.md:** los del score y su desglose. Se agregan a DESIGN.md con la spec. La decisión ya está en el PRD (DD-33).
