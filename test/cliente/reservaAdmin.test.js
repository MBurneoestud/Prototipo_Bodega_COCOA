const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 29 (HU-4.5, DD-26): la reserva que arma el admin, sin React ni DOM.

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let admin, almacen, bandeja, edicion, rutas;
before(async () => {
  admin = await importar("reserva", "reservaAdmin.js");
  almacen = await importar("reserva", "almacen.js");
  bandeja = await importar("reserva", "bandeja.js");
  edicion = await importar("reserva", "edicion.js");
  rutas = await importar("rutas.js");
});

// Un Storage en memoria.
function crearStorage() {
  const datos = new Map();
  return {
    datos,
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
    removeItem: (k) => datos.delete(k),
  };
}

const ANA = {
  id: "a0000000-0000-4000-8000-000000000001",
  nombre: "Ana Torres",
  correo: "ana.torres@estud.usfq.edu.ec",
  semestre: 3,
};
const RANGO = {
  inicio: "2026-12-04T09:00:00-05:00",
  fin: "2026-12-04T13:00:00-05:00",
};
const ITEMS = [{ tipo: "unidad", id: 302, nombre: "Sony FS5", etiqueta: "#2" }];

describe("Spec 29 · la reserva del admin en sessionStorage", () => {
  test("va en «cocoa.reservaAdmin», aparte del carrito del estudiante", () => {
    const sesion = crearStorage();
    const local = crearStorage();
    const a = admin.almacenAdmin(sesion);
    admin.empezarReservaAdmin({}, a);
    almacen.guardarRango(RANGO, a);
    almacen.guardarCarrito(ITEMS, a);
    assert.deepEqual([...sesion.datos.keys()], ["cocoa.reservaAdmin"]);
    assert.equal(local.datos.size, 0);
    assert.deepEqual(almacen.leerRango(a), RANGO);
    assert.deepEqual(almacen.leerCarrito(a), ITEMS);
    assert.equal(almacen.leerCarrito(local).length, 0);
  });

  test("«Generar reserva» empieza con el estudiante elegido, desde Cuentas", () => {
    const a = admin.almacenAdmin(crearStorage());
    admin.empezarReservaAdmin({ origen: "cuentas", estudiante: ANA }, a);
    const r = admin.leerReservaAdmin(a);
    assert.equal(r.para, "estudiante");
    assert.deepEqual(r.estudiante, ANA);
    assert.match(r.clave, /^[0-9a-f-]{36}$/);
    assert.equal(admin.tieneDestinatario(r), true);
    assert.equal(admin.rutaOrigen(r), "/admin/cuentas");
  });

  test("«Nueva reserva» empieza de cero y sin destinatario", () => {
    const a = admin.almacenAdmin(crearStorage());
    admin.empezarReservaAdmin({ origen: "cuentas", estudiante: ANA }, a);
    almacen.guardarCarrito(ITEMS, a);
    const clave = admin.leerReservaAdmin(a).clave;
    admin.empezarReservaAdmin({}, a);
    const r = admin.leerReservaAdmin(a);
    assert.equal(admin.tieneDestinatario(r), false);
    assert.equal(almacen.leerCarrito(a).length, 0);
    assert.notEqual(r.clave, clave);
    assert.equal(admin.rutaOrigen(r), "/admin/solicitudes");
  });

  test("«Cambiar» para quién es conserva fechas, ítems y clave", () => {
    const a = admin.almacenAdmin(crearStorage());
    admin.empezarReservaAdmin({}, a);
    admin.elegirDestinatario(
      { para: "profesor", nota: "  Prof. López · Cine II " },
      a,
    );
    almacen.guardarRango(RANGO, a);
    almacen.guardarCarrito(ITEMS, a);
    const { clave } = admin.leerReservaAdmin(a);
    admin.elegirDestinatario({ para: "estudiante", estudiante: ANA }, a);
    const r = admin.leerReservaAdmin(a);
    assert.equal(r.clave, clave);
    assert.deepEqual(r.rango, RANGO);
    assert.deepEqual(almacen.leerCarrito(a), ITEMS);
    // La nota del profesor no pasa a la del estudiante.
    assert.equal(r.nota, "");
    assert.equal(r.estudiante.id, ANA.id);
  });

  test("un profesor sin nota no es un destinatario", () => {
    assert.equal(
      admin.tieneDestinatario({ para: "profesor", nota: "  " }),
      false,
    );
    assert.equal(admin.tieneDestinatario({ para: "estudiante" }), false);
    assert.equal(admin.tieneDestinatario({}), false);
    assert.equal(
      admin.tieneDestinatario({ para: "profesor", nota: "Prof. López" }),
      true,
    );
  });

  test("«Cancelar» o crear borran la reserva del admin", () => {
    const sesion = crearStorage();
    const a = admin.almacenAdmin(sesion);
    admin.empezarReservaAdmin({}, a);
    admin.borrarReservaAdmin(a);
    assert.equal(sesion.datos.size, 0);
  });
});

describe("Spec 29 · textos y cuerpo de la reserva del admin", () => {
  test("«Reserva para»: el estudiante con su correo y semestre, o el profesor", () => {
    assert.deepEqual(
      admin.textoReservaPara({ para: "estudiante", estudiante: ANA }),
      {
        nombre: "Ana Torres",
        detalle: "ana.torres@estud.usfq.edu.ec · 3.º semestre",
      },
    );
    assert.deepEqual(
      admin.textoReservaPara({
        para: "profesor",
        nota: "Prof. López · Cine II",
      }),
      { nombre: "Prof. López · Cine II", detalle: "Reserva de profesor" },
    );
  });

  test("el cuerpo de POST /api/admin/reservas", () => {
    const base = { rango: RANGO, clave: "c1" };
    assert.deepEqual(
      admin.cuerpoReservaAdmin(
        { ...base, para: "profesor", nota: "Prof. López · Cine II" },
        "Prof. López · Cine II",
        [{ tipo: "unidad", id: 302, cantidad: 1 }],
      ),
      {
        para: "profesor",
        inicio: RANGO.inicio,
        fin: RANGO.fin,
        nota: "Prof. López · Cine II",
        clave: "c1",
        items: [{ tipo: "unidad", id: 302, cantidad: 1 }],
      },
    );
    assert.equal(
      admin.cuerpoReservaAdmin(
        { ...base, para: "estudiante", estudiante: ANA },
        "",
        [],
      ).estudianteId,
      ANA.id,
    );
  });

  test("CA-4.5.1: el mensaje de la reserva creada, con la fecha larga de Ecuador", () => {
    assert.equal(
      admin.mensajeCreada({
        nombre: "Prof. López · Cine II",
        inicio: "2026-12-04T14:00:00.000Z",
      }),
      "Creaste la reserva de Prof. López · Cine II. Ya está aprobada: retira el viernes 4 de diciembre desde las 09:00.",
    );
    assert.equal(
      admin.mensajeCreada({
        nombre: "Ana Torres",
        inicio: "2026-12-04T19:00:00.000Z",
      }),
      "Creaste la reserva de Ana Torres. Ya está aprobada: retira el viernes 4 de diciembre desde las 14:00.",
    );
  });

  test("CA-4.5.2: el choque arriba y en la línea del ítem", () => {
    const api =
      "La Sony PXW-Z90V #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.";
    assert.equal(admin.mensajeNoCreada(api), `${api} La reserva no se creó.`);
    assert.equal(admin.lineaChoque(api), "Ya no está libre de 10:00 a 13:00.");
    assert.equal(
      admin.lineaChoque("Ese espacio no se puede reservar desde tu cuenta."),
      "Ese espacio no se puede reservar desde tu cuenta.",
    );
  });
});

describe("Spec 29 · la reserva de un profesor en la bandeja", () => {
  const PROFESOR = {
    id: 500,
    profesor: true,
    nombre: "Prof. López · Cine II",
    estudiante: null,
    conflictos: [],
  };

  test("se titula con la nota y lleva «Reserva de profesor»", () => {
    assert.equal(bandeja.nombreCompleto(PROFESOR), "Prof. López · Cine II");
    assert.equal(bandeja.textoSemestre(PROFESOR), "Reserva de profesor");
    assert.equal(
      bandeja.mensajeExito("retirada", PROFESOR),
      "Marcaste como retirada la reserva de Prof. López · Cine II.",
    );
    assert.equal(
      edicion.tituloEditar(PROFESOR),
      "Editar la reserva de Prof. López · Cine II",
    );
  });

  test("la de un estudiante, como antes", () => {
    const bruno = {
      profesor: false,
      nombre: "Bruno Andrade",
      estudiante: { nombre: "Bruno Andrade", semestre: 4 },
    };
    assert.equal(bandeja.nombreCompleto(bruno), "Bruno Andrade");
    assert.equal(bandeja.textoSemestre(bruno), "4.º semestre");
  });
});

describe("Spec 29 · rutas del flujo", () => {
  const admin_ = { rol: "admin" };
  test("el admin llega a las cuatro pantallas; el estudiante no", () => {
    const casos = [
      ["/admin/reservas/nueva", "nuevaReserva"],
      ["/admin/reservas/nueva/fechas", "nuevaFechas"],
      ["/admin/reservas/nueva/catalogo", "nuevaCatalogo"],
      ["/admin/reservas/nueva/revisar", "nuevaRevisar"],
    ];
    for (const [ruta, pantalla] of casos) {
      assert.deepEqual(rutas.resolverRuta(ruta, admin_), { pantalla });
      assert.deepEqual(rutas.resolverRuta(ruta, { rol: "estudiante" }), {
        pantalla: "sinAcceso",
      });
    }
  });
});
