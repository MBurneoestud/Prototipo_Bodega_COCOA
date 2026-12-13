// Genera las simulaciones de las capturas de la Spec 35 (npm run captura --
// --simular …) con los datos de los wireframes. Uso:
//   node docs/specs/35-incidencias/simulaciones/generar.js
const fs = require("node:fs");
const path = require("node:path");

const ID = "11111111-1111-4111-8111-111111111111";
const aqui = __dirname;
const guardar = (nombre, datos) =>
  fs.writeFileSync(
    path.join(aqui, nombre),
    `${JSON.stringify(datos, null, 2)}\n`,
  );

const base = [
  { url: "**/api/salud", status: 200, cuerpo: { estado: "ok" } },
  {
    url: "**/auth/v1/token?grant_type=password",
    metodo: "POST",
    status: 200,
    cuerpo: {
      access_token: "token-simulado",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: 4102444800,
      refresh_token: "refresco-simulado",
      user: {
        id: "00000000-0000-4000-8000-0000000000ad",
        aud: "authenticated",
        role: "authenticated",
        email: "santiago@usfq.edu.ec",
      },
    },
  },
  { url: "**/auth/v1/logout**", status: 204 },
  {
    url: "**/api/sesion",
    metodo: "GET",
    status: 200,
    cuerpo: {
      correo: "santiago@usfq.edu.ec",
      rol: "admin",
      avisoPrivacidadPendiente: false,
    },
  },
];

const sinDatos = {
  reserva: null,
  nota: null,
  diasRetraso: null,
  bloqueadoHasta: null,
  anula: null,
  anuladaPor: null,
};

const reservas = [
  {
    id: 44,
    estado: "devuelta",
    inicio: "2026-12-04T19:00:00.000Z",
    fin: "2026-12-04T22:00:00.000Z",
    items: ["Grabadora portátil Tascam DR-05 #1"],
  },
  {
    id: 38,
    estado: "devuelta",
    inicio: "2026-12-03T15:00:00.000Z",
    fin: "2026-12-03T18:00:00.000Z",
    items: ["Trípode Manfrotto MVH502A #1"],
  },
  {
    id: 36,
    estado: "devuelta",
    inicio: "2026-12-01T14:00:00.000Z",
    fin: "2026-12-02T22:00:00.000Z",
    items: ["Trípode Manfrotto MVH502A #1"],
  },
  {
    id: 33,
    estado: "no retirada",
    inicio: "2026-11-30T14:00:00.000Z",
    fin: "2026-11-30T16:00:00.000Z",
    items: ["Grabadora portátil Tascam DR-05 #1"],
  },
];
const reservaDe = (id) => {
  const r = reservas.find((x) => x.id === id);
  return { id: r.id, inicio: r.inicio, fin: r.fin };
};

const incidencias = [
  {
    ...sinDatos,
    id: 75,
    tipo: "otra",
    fecha: "2026-12-10",
    nota: "El plato del trípode ya venía flojo y estaba anotado.",
    registradaPor: "Santiago",
    registradaEn: "2026-12-10T14:00:00Z",
    anula: { id: 74, tipo: "dano", fecha: "2026-12-09" },
  },
  {
    ...sinDatos,
    id: 74,
    tipo: "dano",
    fecha: "2026-12-09",
    reserva: reservaDe(38),
    nota: "Devolvió el trípode Manfrotto con el plato roto.",
    registradaPor: "Luis Daniel",
    registradaEn: "2026-12-09T18:00:00Z",
    anuladaPor: { id: 75, fecha: "2026-12-10" },
  },
  {
    ...sinDatos,
    id: 73,
    tipo: "bloqueo",
    fecha: "2026-12-04",
    bloqueadoHasta: "2027-01-01",
    registradaPor: "Santiago",
    registradaEn: "2026-12-04T16:05:00Z",
  },
  {
    ...sinDatos,
    id: 72,
    tipo: "entrega_tardia",
    fecha: "2026-12-04",
    reserva: reservaDe(36),
    diasRetraso: 2,
    registradaPor: "Santiago",
    registradaEn: "2026-12-04T16:00:00Z",
  },
  {
    ...sinDatos,
    id: 71,
    tipo: "no_retiro",
    fecha: "2026-11-30",
    reserva: reservaDe(33),
    registradaPor: "Luis Daniel",
    registradaEn: "2026-11-30T16:40:00Z",
  },
];

const nueva = {
  ...sinDatos,
  id: 76,
  tipo: "dano",
  fecha: "2026-12-10",
  reserva: reservaDe(44),
  nota: "Devolvió la Tascam DR-05 #1 sin la tapa de las pilas.",
  registradaPor: "Santiago",
  registradaEn: "2026-12-10T14:30:00Z",
};

const perfil = (cambios) => ({
  url: `**/api/admin/cuentas/${ID}`,
  metodo: "GET",
  status: 200,
  cuerpo: {
    id: ID,
    correo: "ana.torres@estud.usfq.edu.ec",
    nombre: "Ana Torres",
    semestre: 3,
    semestreActualizadoEn: "2026-08-10T14:00:00Z",
    carrera: "cine",
    nivel: 2,
    estado: "bloqueada",
    bloqueadoHasta: "2027-01-01",
    reservas,
    incidencias,
    ...cambios,
  },
});

guardar("base-admin.json", base);
guardar("perfil.json", [perfil({})]);
guardar("sin-incidencias.json", [
  perfil({ estado: "activa", bloqueadoHasta: null, incidencias: [] }),
]);
guardar("error.json", [
  perfil({}),
  {
    url: `**/api/admin/cuentas/${ID}/incidencias`,
    metodo: "POST",
    status: 400,
    cuerpo: {
      error: "Revisa los datos marcados.",
      detalles: { tipo: "Elige el tipo.", nota: "Escribe qué pasó." },
    },
  },
]);
// El formulario lee el perfil con 5 (veces: 1) y, al volver, con la nueva.
guardar("registrada.json", [
  perfil({ incidencias: [nueva, ...incidencias] }),
  { ...perfil({}), veces: 1 },
  {
    url: `**/api/admin/cuentas/${ID}/incidencias`,
    metodo: "POST",
    status: 201,
    cuerpo: nueva,
    retraso: 300,
  },
]);
