# Bodega COCOA: épicas del MVP

Fuente: [PRD](../prd/PRD.md), sección 8. Los números de alcance (§3), reglas (RN), supuestos (S) y decisiones de diseño (DD) son los del PRD. La columna «2 dic» sigue el supuesto S31 (propuesta MoSCoW del [diagnóstico](../diagnostico.md), sección 3), con el recorte del 1 dic 2026 (PRD §7, «Recorte del primer avance (2 dic)»).

Las historias de cada épica, con sus criterios, están en su archivo: [E1](E1-cuentas-y-acceso.md) · [E2](E2-catalogo-e-inventario.md) · [E3](E3-reserva-del-estudiante.md) · [E4](E4-gestion-de-reservas.md) · [E5](E5-notificaciones-y-documentos.md).

## E1 · Cuentas y acceso

**Objetivo:** que solo entren los estudiantes y admins que el admin dio de alta, con su correo institucional, y que el admin pueda bloquear o dar de baja una cuenta.

- **Alcance:** 1 a 5.
- **Reglas:** RN-01 a RN-07, RN-47.
- **Requisito previo:** SMTP propio configurado en Supabase Auth (S12). Sin él, las invitaciones y la recuperación de clave solo llegan a los miembros del equipo.
- **Supuestos:** S4 (bloqueo manual), S6 (semestre al crear la cuenta), S12 (SMTP propio), S16 y S25 (el 2 dic usa invitación y clave propia), S28 (aviso de privacidad), S42 (enlaces de un solo uso), S43 (sin carga masiva), S54 (admin = `@usfq.edu.ec`), S56 (carreras), S61 (cerrar sesión).

## E2 · Catálogo e inventario

**Objetivo:** que el catálogo muestre productos, unidades, kits y espacios con su estado, y que el admin lo mantenga sin ayuda técnica, junto con los horarios de la bodega.

- **Alcance:** 7, 22 a 24, 33.
- **Reglas:** RN-08 a RN-11 (horarios), RN-27 a RN-34, RN-45.
- **Supuestos y decisiones:** S1 a S3, S8, S13, S21, S46, S48 a S53, S55, S57; DD-07 a DD-09, DD-12.

## E3 · Reserva del estudiante

**Objetivo:** que el estudiante complete su reserva solo y sin errores: fechas primero, catálogo disponible, carrito con varios ítems y solicitud enviada (criterio de éxito del cliente).

- **Alcance:** 6, 8 a 13.
- **Reglas:** RN-08 a RN-10, RN-12 a RN-17, RN-22, RN-25, RN-35, RN-45.
- **Supuestos:** S1, S2, S3, S5, S10, S17, S29, S36, S37, S59.

## E4 · Gestión de reservas del admin

**Objetivo:** que el admin revise, modifique, apruebe o rechace reservas completas sin choques, y registre el retiro, la devolución y el no retiro, también desde el celular.

- **Alcance:** 14 a 21.
- **Reglas:** RN-16, RN-18 a RN-21, RN-23, RN-27, RN-40, RN-48, RN-49.
- **Supuestos y decisiones:** S4, S18 a S20, S22, S23, S27, S35, S38, S58, S60; DD-14.

## E5 · Notificaciones, documentos y reportes

**Objetivo:** que cada paso de la reserva llegue por correo a quien corresponde, de forma confiable, y que seguridad deje de usar papel.

- **Alcance:** 25 a 30.
- **Reglas:** RN-21, RN-35 a RN-39, RN-41.
- **Supuestos:** S7, S12, S30, S39 a S41, S47.

## Transversales

- **Alcance 31 (celular y diseño COCOA):** se aplica en cada historia con pantallas, siguiendo [DESIGN.md](../../DESIGN.md). Entra al 2 dic.
- **Alcance 32 (inglés completo, RN-42):** después del 2 dic (S31). Desde la primera pantalla, los textos van aparte del código (DESIGN.md, «Datos y textos») para poder traducirlos sin tocar los componentes.

## Cobertura del alcance

| Alcance (§3) | Épica | Historia | 2 dic (S31) |
| --- | --- | --- | --- |
| 1 Entrar con correo institucional | E1 | HU-1.1, HU-1.5 (salir, S61) | Must; salir, después |
| 2 El admin crea las cuentas | E1 | HU-1.2, HU-1.6 (carrera y nivel) | Must; carrera y nivel, después (demo del 2 dic) |
| 3 Solo dominios USFQ | E1 | HU-1.1, HU-1.2 | Must |
| 4 Restablecer la clave | E1 | HU-1.3 | Must |
| 5 Baja y bloqueo de cuentas | E1 | HU-1.4, HU-1.7 (celulares angostos) | Must; HU-1.7, prioridad baja |
| 6 Fechas primero y catálogo disponible | E3 | HU-3.1, HU-3.2 | Must |
| 7 Catálogo con unidades, kits y espacios | E2, E3 | HU-2.1, HU-2.8 (franjas fijas), HU-3.8 (búsqueda, S59) | Must; HU-2.8 y HU-3.8, después |
| 8 Carrito con varios ítems | E3 | HU-3.3 | Must |
| 9 Enviar la solicitud con nota | E3 | HU-3.4 | Must |
| 10 Validar horario, franjas y separación | E3 | HU-3.1 (y HU-4.3 la separación) | Must |
| 11 Mis reservas | E3 | HU-3.5 | Sin clasificar (S29 la sube a Must) |
| 12 Cancelar hasta 1 h antes | E3 | HU-3.6 | Should, entra |
| 13 Políticas de la bodega | E3 | HU-3.7 | Solo si sobra tiempo (PRD §7, «Recorte del primer avance») |
| 14 Bandeja de pendientes | E4 | HU-4.1, HU-4.9 (canceladas), HU-4.10 (búsqueda, S60) | Must; HU-4.9 y HU-4.10, después |
| 15 Modificar una reserva | E4 | HU-4.2 | Sale (PRD §7, «Recorte del primer avance») |
| 16 Aprobar o rechazar | E4 | HU-4.3 | Must |
| 17 Retirada, devuelta, no retirada | E4 | HU-4.4 | Must |
| 18 Reserva para un profesor o un estudiante | E4 | HU-4.5 | Sale (PRD §7, «Recorte del primer avance») |
| 19 Perfil del estudiante | E4 | HU-4.6 | Sale (PRD §7, «Recorte del primer avance») |
| 20 Historial de incidencias | E4 | HU-4.7 | Sale (PRD §7, «Recorte del primer avance») |
| 21 Score del estudiante | E4 | HU-4.8 | Después |
| 22 Mantener el catálogo | E2 | HU-2.2, HU-2.3, HU-2.4 | Sale: se usa el catálogo demo (PRD §7, «Recorte del primer avance») |
| 23 Espacios solo para profesores y admin | E2 | HU-2.4 | En parte: la marca se respeta, pero el admin no la cambia desde la app (PRD §7, «Recorte del primer avance») |
| 24 Importar el catálogo del Excel | E2 | HU-2.5 (demo), HU-2.7 (Excel) | Must con el catálogo demo; la importación desde el Excel, después (S46) |
| 25 Correos al admin | E5 | HU-5.1 (nueva solicitud) | Must; aprobación y cancelación, después |
| 26 Correos de aprobación y rechazo | E5 | HU-5.2 | Must |
| 27 PDF, Excel y correo a seguridad | E5 | HU-5.3 | En parte: correo de texto, sin PDF ni Excel (PRD §7, «Recorte del primer avance») |
| 28 Recordatorio y aviso de retraso | E5 | HU-5.4 | Después |
| 29 Resumen diario | E5 | HU-5.5 | Después |
| 30 Reporte semestral | E5 | HU-5.6 | Después |
| 31 Celular y diseño COCOA | Transversal | Todas las de pantalla | Must |
| 32 Inglés completo | Transversal | Después | Después |
| 33 Horario general y especiales (incluidos los sábados con solo espacios) | E2 | HU-2.6 | En parte: horario general y feriados por migración, sin pantalla ni horarios especiales (PRD §7, «Recorte del primer avance») |

Todos los puntos del alcance tienen épica. Ninguna historia agrega funciones fuera del PRD (S43): HU-1.5, HU-3.8 y HU-4.10 son decisiones del equipo registradas en S61, S59 y S60. Las historias que salen de la demo del 2 dic (HU-1.6, HU-1.7, HU-2.8, HU-4.9 y las ampliaciones de HU-2.2, HU-2.6 y HU-4.5) están en la sección 6 del PRD.

**Después del 2 dic:** el recorte del primer avance terminó con la demo (PRD, S31). La columna «2 dic» queda como registro de lo que se mostró ese día. Las historias que salieron vuelven con su prioridad de S31, y la prioridad vigente de cada historia está en su línea «Avance 3».
