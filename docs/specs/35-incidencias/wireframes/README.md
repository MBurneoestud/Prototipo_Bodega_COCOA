# Wireframes · Spec 35 · Registrar incidencias (HU-4.7)

Son para la Spec 35 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan al perfil del estudiante (Spec 30) su historial de incidencias y la pantalla para registrar una (alcance 20, S62). Son pantallas del panel, con wireframes de celular (390 px) y, para el perfil y el formulario, de computadora (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Campo», «Mensaje de error», «Mensaje de éxito», «Pantallas del producto · Admin») y los wireframes de las Specs [06](../../06-bloquear-cuenta/wireframes/README.md) y [30](../../30-perfil-estudiante/wireframes/README.md).

**Datos de ejemplo:**

- Hoy es jue 10 dic. Ana Torres tenía una reserva del mar 1 dic · 09:00 – mié 2 dic · 17:00 y la devolvió el vie 4 dic: Santiago la marcó «Devuelta», con 2 días de retraso, y bloqueó la cuenta hasta el vie 1 ene (RN-07: 2 semanas por día).
- El lun 30 nov no retiró una reserva. El mié 9 dic, Luis Daniel registró un daño, y el jue 10 dic, Santiago lo anuló con una incidencia «Otra».
- La reserva del jue 3 dic tenía el Trípode Manfrotto MVH502A #1, y la del vie 4 dic, la Grabadora portátil Tascam DR-05 #1, del catálogo demo.
- Los nombres de los estudiantes son inventados. Santiago y Luis Daniel son los admins (PRD §3).

## HU-4.7 · Registrar incidencias

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-47--registrar-incidencias).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Perfil con incidencias | [perfil-movil.svg](perfil-movil.svg) · [perfil-escritorio.svg](perfil-escritorio.svg) | CA-4.7.4, CA-4.7.5, CA-4.7.6 |
| Registrar incidencia | [registrar-movil.svg](registrar-movil.svg) · [registrar-escritorio.svg](registrar-escritorio.svg) | CA-4.7.1, CA-4.7.2 |
| Error de validación | [error-movil.svg](error-movil.svg) | CA-4.7.3 |
| Incidencia registrada | [registrada-movil.svg](registrada-movil.svg) | CA-4.7.1 |
| Sin incidencias | [sin-incidencias-movil.svg](sin-incidencias-movil.svg) | CA-4.7.5 |

**Sin pantalla:**

- CA-4.7.7: un estudiante que pide o registra incidencias por la API recibe 403, y la política de la tabla tampoco lo deja desde la base de datos. Lo cubren los tests y la verificación.
- El resto de CA-4.7.3: una nota de más de 500 caracteres («La nota puede tener hasta 500 caracteres.») o una fecha futura («La fecha no puede ser posterior a hoy.») se ven como el error que se dibuja, en su campo.
- Las incidencias automáticas (CA-4.7.4) no tienen una pantalla propia: aparecen en el historial después de bloquear, marcar «No retirada» o marcar «Devuelta» tarde, sin que cambien esas pantallas.

### Decisiones

- **Dónde va el historial:**
  - en el perfil, después de «Semestre» y antes de «Reservas»: es lo que el admin revisa antes de aprobar;
  - desde 1024 px, en la columna derecha, arriba de la tabla de reservas;
  - con el título «Incidencias (5)» y, a su derecha, el secundario «Registrar incidencia».
- **Cada incidencia:**
  - es una tarjeta con el tipo en negrita y la fecha a la derecha, en gris; debajo, la reserva («Reserva del jue 3 dic · 10:00 – 13:00»), si tiene, y la nota;
  - al final, en gris, quién la registró: «Registrada por Luis Daniel», o, si se registró sola, cómo: «Se registró al bloquear la cuenta · Santiago», «Se registró al marcar «Devuelta» · Santiago», «Se registró al marcar «No retirada» · Luis Daniel»;
  - el tipo de las automáticas lleva su dato: «Bloqueo · hasta el vie 1 ene», «Entrega tardía · 2 días» («1 día» en singular);
  - no tiene «Editar» ni «Borrar» (CA-4.7.6). Una corrección es una «Otra» que la anula (S62): la anulada queda en su lugar con la etiqueta «Anulada» y la línea «La anuló la incidencia del jue 10 dic», y la «Otra» dice «Anula el daño del mié 9 dic». Una anulada no cuenta en el score (HU-4.8);
  - van de la más reciente a la más antigua por su fecha y, en el mismo día, por la hora en que se registraron. Se muestran todas: un estudiante tiene pocas.
- **El formulario:**
  - es una pantalla propia, `/admin/cuentas/:id/incidencia`, de una columna de 480 px, con «← Ana Torres» y la línea gris «Se agrega al historial de Ana Torres.»;
  - «Tipo» son cuatro opciones de radio grandes (48 px), sin ninguna elegida;
  - «Fecha» viene con la de hoy, con la ayuda «Hoy o un día anterior.»;
  - «Reserva (opcional)» es una lista que empieza en «Sin reserva» y trae las reservas del estudiante, de la más reciente a la más antigua, con su rango;
  - solo con «Otra», aparece «Anula (opcional)», una lista que empieza en «No anula ninguna» y trae sus incidencias no anuladas («Daño · mié 9 dic»);
  - «Nota» con la ayuda «Hasta 500 caracteres. No se edita después.»;
  - el primario «Registrar incidencia» («Registrando…», DD-05) y el enlace «Cancelar», que vuelve al perfil sin preguntar.
- **Error de validación:** arriba, «Falta el tipo y la nota. No se registró nada.» (o solo lo que falte), y en cada campo, con icono, «Elige el tipo.» y «Escribe qué pasó.». Lo escrito se conserva.
- **Al registrar:** vuelve al perfil con «Registraste un daño en el historial de Ana Torres.» («un extravío», «una multa», «una incidencia» para «Otra»), y la nueva arriba con borde de 2 px hasta la siguiente acción.
- **Sin incidencias:** «Ana Torres no tiene incidencias.», con el mismo botón para registrar.
- **Fuera de estos wireframes:**
  - el score (HU-4.8), que irá en este perfil y cuenta estas incidencias (S4);
  - mostrar las incidencias en la bandeja de Solicitudes;
  - la versión en inglés, que usa la misma estructura: «Incidents (5)», «Log incident», «Damage», «Loss», «Fine», «Other», «Block · until Fri Jan 1», «Late return · 2 days», «No pick-up», «Logged by Luis Daniel», «Logged when blocking the account · Santiago», «Ana Torres has no incidents.».
- **Textos nuevos que no están en DESIGN.md:** todos los de esta sección y del formulario. Se agregan a DESIGN.md con la spec. La decisión ya está en el PRD (DD-32).
