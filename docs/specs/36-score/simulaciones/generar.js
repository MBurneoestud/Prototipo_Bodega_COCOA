// Genera las simulaciones de las capturas de la Spec 36 (npm run captura --
// --simular …) con los datos de los wireframes. Reusa los perfiles de la
// Spec 35 y les agrega el score que calcula la API. Uso:
//   node docs/specs/36-score/simulaciones/generar.js
const fs = require("node:fs");
const path = require("node:path");
const { calcularScore } = require("../../../../src/dominio/score");

const aqui = __dirname;
const spec35 = path.join(aqui, "..", "..", "35-incidencias", "simulaciones");
const leer = (nombre) =>
  JSON.parse(fs.readFileSync(path.join(spec35, nombre), "utf8"));
const guardar = (nombre, datos) =>
  fs.writeFileSync(
    path.join(aqui, nombre),
    `${JSON.stringify(datos, null, 2)}\n`,
  );

// Como en GET /api/admin/cuentas/:id: el score sale de las incidencias.
const conScore = ([perfil]) => {
  const { incidencias } = perfil.cuerpo;
  perfil.cuerpo.score = calcularScore(
    incidencias.map((i) => ({ ...i, anulaId: i.anula?.id ?? null })),
  );
  return [perfil];
};

guardar("perfil.json", conScore(leer("perfil.json")));
guardar("sin-incidencias.json", conScore(leer("sin-incidencias.json")));

const items = (etiqueta) => [{ tipo: "unidad", etiqueta, cantidad: 1 }];
const solicitud = (id, estudiante, nombre, inicio, fin, etiqueta) => ({
  id,
  estado: "pendiente",
  inicio,
  fin,
  nota: null,
  vencida: false,
  atrasada: false,
  profesor: false,
  nombre,
  estudiante: { ...estudiante, nombre },
  items: items(etiqueta),
  conflictos: [],
  modificada: null,
});

const contadores = { pendientes: 2, hoy: 0, retiradas: 1, atrasadas: 0 };
const bandeja = (estado, reservas) => ({
  url: `**/api/admin/reservas?estado=${estado}`,
  metodo: "GET",
  status: 200,
  cuerpo: { contadores, correosSinEnviar: 0, reservas },
});

// Solicitudes pide los cuatro estados; los wireframes solo dibujan Pendientes.
guardar("solicitudes.json", [
  bandeja("aprobada", []),
  bandeja("retirada", []),
  bandeja("cancelada", []),
  {
    url: "**/api/admin/reservas?estado=pendiente",
    metodo: "GET",
    status: 200,
    cuerpo: {
      contadores,
      correosSinEnviar: 0,
      reservas: [
        solicitud(
          51,
          {
            id: "11111111-1111-4111-8111-111111111111",
            correo: "ana.torres@estud.usfq.edu.ec",
            semestre: 3,
            score: 80,
          },
          "Ana Torres",
          "2026-12-15T14:00:00.000Z",
          "2026-12-15T18:00:00.000Z",
          "Sony PXW-Z90V #4",
        ),
        solicitud(
          52,
          {
            id: "22222222-2222-4222-8222-222222222222",
            correo: "bruno.andrade@estud.usfq.edu.ec",
            semestre: 4,
            score: 0,
          },
          "Bruno Andrade",
          "2026-12-16T15:00:00.000Z",
          "2026-12-16T17:00:00.000Z",
          "Tascam DR-40 #2",
        ),
      ],
    },
  },
]);
