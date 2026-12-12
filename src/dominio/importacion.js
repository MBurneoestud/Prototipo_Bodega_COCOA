// Importar el catálogo desde el Excel (Spec 34; HU-2.7; S46, S49; DD-31).
// Funciones puras: validan las hojas que devuelve read-excel-file
// ([{ sheet, data: [[celda, …], …] }], encabezados en la fila 1) y arman los
// datos para importar_catalogo() (migración 018). El formato es provisional
// hasta que el cliente lo confirme.

// `clave`: el nombre en p_datos. `ids`: columnas que no se repiten en la hoja.
const HOJAS = [
  {
    hoja: "Categorías",
    clave: "categorias",
    columnas: ["slug", "name"],
    ids: ["slug"],
  },
  {
    hoja: "Productos",
    clave: "productos",
    columnas: [
      "slug",
      "name",
      "description",
      "category_slug",
      "vendor",
      "model_number",
    ],
    ids: ["slug"],
  },
  {
    hoja: "Unidades",
    clave: "unidades",
    columnas: ["legacy_id", "product_slug", "serial_number", "notes"],
    ids: ["legacy_id"],
  },
  {
    hoja: "Ítems por cantidad",
    clave: "items",
    columnas: ["legacy_id", "product_slug", "name", "quantity"],
    ids: ["legacy_id"],
  },
  {
    hoja: "Kits",
    clave: "kits",
    columnas: ["legacy_id", "slug", "name", "description"],
    ids: ["legacy_id", "slug"],
  },
  {
    hoja: "Contenido de kits",
    clave: "contenido",
    columnas: ["kit_legacy_id", "product_slug", "quantity"],
    ids: [],
  },
];

const ENTEROS = new Set(["legacy_id", "kit_legacy_id"]);

const MSG = {
  hoja: (h) => `Falta la hoja «${h}».`,
  columna: (c, h) => `Falta la columna «${c}» en la hoja «${h}».`,
  falta: (c) => (c === "name" ? "Falta el nombre." : `Falta el ${c}.`),
  entero: (c) => `El ${c} debe ser un número entero.`,
  repetido: (c, v) => `El ${c} ${v} está repetido.`,
  categoria: (v) => `La categoría «${v}» no existe.`,
  producto: (v) => `El producto «${v}» no existe.`,
  kit: (v) => `El kit ${v} no existe.`,
  sinContenido: (v) =>
    `El kit ${v} no tiene contenido en la hoja «Contenido de kits».`,
  cantidad: "La cantidad debe ser un número entero, por ejemplo 2.",
};

// Texto de una celda, sin espacios a los lados; null si está vacía.
function textoCelda(valor) {
  if (valor === null || valor === undefined) return null;
  const t = String(valor).trim();
  return t === "" ? null : t;
}

// Entero de una celda (número o texto «12»); undefined si no lo es.
function enteroCelda(valor) {
  const t = textoCelda(valor);
  if (t === null || !/^-?\d+$/.test(t)) return undefined;
  return Number(t);
}

// { datos, errores }: errores [{ hoja, filas, mensaje }], en orden de hoja y
// de fila. Si falta una hoja o una columna, solo esos errores.
function validarCatalogo(hojas) {
  const porNombre = new Map(
    (hojas ?? []).map((h) => [textoCelda(h.sheet), h.data ?? []]),
  );
  const estructura = [];
  const leidas = [];
  for (const def of HOJAS) {
    const data = porNombre.get(def.hoja);
    if (!data) {
      estructura.push({
        hoja: def.hoja,
        filas: [],
        mensaje: MSG.hoja(def.hoja),
      });
      continue;
    }
    const encabezados = (data[0] ?? []).map(textoCelda);
    const indices = {};
    for (const c of def.columnas) {
      indices[c] = encabezados.indexOf(c);
      if (indices[c] < 0) {
        estructura.push({
          hoja: def.hoja,
          filas: [],
          mensaje: MSG.columna(c, def.hoja),
        });
      }
    }
    leidas.push({ def, data, indices });
  }
  if (estructura.length > 0) return { datos: null, errores: estructura };

  // Filas con sus celdas ya leídas; las vacías se saltan.
  const filas = {};
  for (const { def, data, indices } of leidas) {
    filas[def.clave] = data
      .map((celdas, i) => ({
        fila: i + 1,
        valores: Object.fromEntries(
          def.columnas.map((c) => [c, celdas?.[indices[c]] ?? null]),
        ),
      }))
      .slice(1)
      .filter((f) =>
        Object.values(f.valores).some((v) => textoCelda(v) !== null),
      );
  }

  const errores = [];
  const error = (def, filasError, mensaje) =>
    errores.push({
      orden: HOJAS.indexOf(def),
      hoja: def.hoja,
      filas: filasError,
      mensaje,
    });

  const datos = {};
  for (const def of HOJAS) {
    datos[def.clave] = filas[def.clave].map(({ fila, valores }) => {
      const r = { fila };
      for (const c of def.columnas) {
        if (c === "quantity") {
          const n = enteroCelda(valores[c]);
          r[c] = n === undefined || n < 1 ? undefined : n;
        } else if (ENTEROS.has(c)) {
          r[c] = enteroCelda(valores[c]);
          if (r[c] === undefined && textoCelda(valores[c]) === null)
            r[c] = null;
        } else {
          r[c] = textoCelda(valores[c]);
        }
      }
      return r;
    });
  }

  // Claves presentes en el archivo, para las referencias.
  const existen = {
    categorias: new Set(datos.categorias.map((r) => r.slug).filter(Boolean)),
    productos: new Set(datos.productos.map((r) => r.slug).filter(Boolean)),
    kits: new Set(datos.kits.map((r) => r.legacy_id).filter(Number.isInteger)),
  };
  // Un kit sin contenido quedaría vacío y reservable sin piezas (como en
  // guardar_kit, un kit necesita al menos un componente).
  const conContenido = new Set(datos.contenido.map((r) => r.kit_legacy_id));

  for (const def of HOJAS) {
    const lista = datos[def.clave];
    for (const r of lista) {
      const malas = [];
      for (const c of [
        "slug",
        "legacy_id",
        "name",
        "kit_legacy_id",
        "product_slug",
      ]) {
        if (!def.columnas.includes(c)) continue;
        if (r[c] === null) malas.push(MSG.falta(c));
        else if (r[c] === undefined) malas.push(MSG.entero(c));
      }
      if (def.columnas.includes("quantity") && r.quantity === undefined) {
        malas.push(MSG.cantidad);
      }
      if (r.category_slug && !existen.categorias.has(r.category_slug)) {
        malas.push(MSG.categoria(r.category_slug));
      }
      if (r.product_slug && !existen.productos.has(r.product_slug)) {
        malas.push(MSG.producto(r.product_slug));
      }
      if (
        Number.isInteger(r.kit_legacy_id) &&
        !existen.kits.has(r.kit_legacy_id)
      ) {
        malas.push(MSG.kit(r.kit_legacy_id));
      }
      if (
        def.clave === "kits" &&
        Number.isInteger(r.legacy_id) &&
        !conContenido.has(r.legacy_id)
      ) {
        malas.push(MSG.sinContenido(r.legacy_id));
      }
      for (const m of malas) error(def, [r.fila], m);
    }
    // Repetidos: un error por valor, con todas sus filas, en la primera.
    for (const c of def.ids) {
      const grupos = new Map();
      for (const r of lista) {
        if (r[c] === null || r[c] === undefined) continue;
        grupos.set(r[c], [...(grupos.get(r[c]) ?? []), r.fila]);
      }
      for (const [valor, filasValor] of grupos) {
        if (filasValor.length > 1)
          error(def, filasValor, MSG.repetido(c, valor));
      }
    }
  }

  errores.sort((a, b) => a.orden - b.orden || a.filas[0] - b.filas[0]);
  if (errores.length > 0) {
    return { datos: null, errores: errores.map(({ orden: _o, ...e }) => e) };
  }
  for (const def of HOJAS) {
    datos[def.clave] = datos[def.clave].map(({ fila: _f, ...r }) => r);
  }
  return { datos, errores: [] };
}

// «No se puede importar: 3 filas tienen errores.»: como en los wireframes,
// cuenta las entradas de «Filas con errores» (un repetido en dos filas es una).
function mensajeErrores(errores) {
  const n = errores.length;
  return n === 1
    ? "No se puede importar: 1 fila tiene errores."
    : `No se puede importar: ${n} filas tienen errores.`;
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// El mensaje del Catálogo al terminar (DD-31).
function resumirImportacion({ resumen }) {
  const p = resumen?.productos ?? {};
  const bajas = resumen?.unidades?.bajas ?? 0;
  return (
    `Importaste el catálogo: ${plural(p.nuevos ?? 0, "producto nuevo", "productos nuevos")}, ` +
    `${plural(p.actualizados ?? 0, "actualizado", "actualizados")} y ` +
    `${plural(bajas, "unidad dada de baja", "unidades dadas de baja")}. ` +
    "Las reservas no cambiaron."
  );
}

module.exports = { HOJAS, validarCatalogo, mensajeErrores, resumirImportacion };
