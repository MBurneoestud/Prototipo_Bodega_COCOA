const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

let resolverRuta;
before(async () => {
  const archivo = path.join(__dirname, "..", "..", "client", "src", "rutas.js");
  ({ resolverRuta } = await import(pathToFileURL(archivo).href));
});

const ESTUDIANTE = { rol: "estudiante", avisoPrivacidadPendiente: false };
const NUEVO = { rol: "estudiante", avisoPrivacidadPendiente: true };
const ADMIN = { rol: "admin", avisoPrivacidadPendiente: false };

describe("resolverRuta", () => {
  test("sin sesión, cualquier ruta lleva a /entrar", () => {
    for (const ruta of ["/", "/fechas", "/admin", "/privacidad", "/x"]) {
      assert.deepEqual(
        resolverRuta(ruta, null),
        { redirigir: "/entrar" },
        ruta,
      );
    }
    assert.deepEqual(resolverRuta("/entrar", null), { pantalla: "entrar" });
  });

  test("con sesión, /entrar y / llevan al destino del rol", () => {
    assert.deepEqual(resolverRuta("/entrar", ESTUDIANTE), {
      redirigir: "/fechas",
    });
    assert.deepEqual(resolverRuta("/", ADMIN), { redirigir: "/admin" });
    assert.deepEqual(resolverRuta("/entrar", NUEVO), {
      redirigir: "/privacidad",
    });
  });

  test("CA-1.1.9: un estudiante con el aviso pendiente que abre /fechas va a /privacidad", () => {
    assert.deepEqual(resolverRuta("/fechas", NUEVO), {
      redirigir: "/privacidad",
    });
    assert.deepEqual(resolverRuta("/privacidad", NUEVO), {
      pantalla: "privacidad",
    });
  });

  test("un estudiante que ya vio el aviso no vuelve a verlo", () => {
    assert.deepEqual(resolverRuta("/privacidad", ESTUDIANTE), {
      redirigir: "/fechas",
    });
    assert.deepEqual(resolverRuta("/fechas", ESTUDIANTE), {
      pantalla: "fechas",
    });
  });

  test("CA-1.1.8: un estudiante en una ruta del panel ve «sin acceso»", () => {
    for (const ruta of ["/admin", "/admin/", "/admin/cuentas"]) {
      assert.deepEqual(
        resolverRuta(ruta, ESTUDIANTE),
        { pantalla: "sinAcceso" },
        ruta,
      );
      assert.deepEqual(
        resolverRuta(ruta, NUEVO),
        { pantalla: "sinAcceso" },
        ruta,
      );
    }
  });

  test("/administrar no es una ruta del panel", () => {
    assert.deepEqual(resolverRuta("/administrar", ESTUDIANTE), {
      redirigir: "/fechas",
    });
  });

  test("Spec 10: /admin lleva a /admin/solicitudes, que muestra la bandeja", () => {
    for (const ruta of ["/admin", "/admin/"]) {
      assert.deepEqual(
        resolverRuta(ruta, ADMIN),
        { redirigir: "/admin/solicitudes" },
        ruta,
      );
    }
    assert.deepEqual(resolverRuta("/admin/solicitudes", ADMIN), {
      pantalla: "solicitudes",
    });
  });

  test("Spec 10: un estudiante en /admin/solicitudes ve «sin acceso»", () => {
    assert.deepEqual(resolverRuta("/admin/solicitudes", ESTUDIANTE), {
      pantalla: "sinAcceso",
    });
  });

  test("cualquier ruta fuera del panel lleva al admin a /admin", () => {
    assert.deepEqual(resolverRuta("/fechas", ADMIN), { redirigir: "/admin" });
    assert.deepEqual(resolverRuta("/privacidad", ADMIN), {
      redirigir: "/admin",
    });
  });

  test("Spec 04: el admin ve «Cuentas» en /admin/cuentas", () => {
    assert.deepEqual(resolverRuta("/admin/cuentas", ADMIN), {
      pantalla: "cuentas",
    });
    assert.deepEqual(resolverRuta("/admin/otra", ADMIN), {
      redirigir: "/admin/solicitudes",
    });
  });

  test("Spec 04: un estudiante en /admin/cuentas ve «sin acceso»", () => {
    assert.deepEqual(resolverRuta("/admin/cuentas", ESTUDIANTE), {
      pantalla: "sinAcceso",
    });
  });

  test("Spec 06: el admin ve «Bloquear» y «Confirmar la baja» con el id de la cuenta", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}/bloquear`, ADMIN), {
      pantalla: "bloquear",
      id,
    });
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}/baja`, ADMIN), {
      pantalla: "baja",
      id,
    });
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}/otra`, ADMIN), {
      redirigir: "/admin/solicitudes",
    });
    assert.deepEqual(resolverRuta("/admin/cuentas//bloquear", ADMIN), {
      redirigir: "/admin/solicitudes",
    });
    assert.deepEqual(resolverRuta("/admin/cuentas/%E0%A4%A/bloquear", ADMIN), {
      redirigir: "/admin/solicitudes",
    });
  });

  test("Spec 35: el admin abre «Registrar incidencia»; un estudiante ve «sin acceso»", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}/incidencia`, ADMIN), {
      pantalla: "incidencia",
      id,
    });
    assert.deepEqual(
      resolverRuta(`/admin/cuentas/${id}/incidencia`, ESTUDIANTE),
      { pantalla: "sinAcceso" },
    );
  });

  test("Spec 30: el admin abre el perfil de una cuenta sin romper bloquear ni baja", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}`, ADMIN), {
      pantalla: "perfil",
      id,
    });
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}/bloquear`, ADMIN), {
      pantalla: "bloquear",
      id,
    });
    assert.deepEqual(resolverRuta("/admin/cuentas/%E0%A4%A", ADMIN), {
      redirigir: "/admin/solicitudes",
    });
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}`, ESTUDIANTE), {
      pantalla: "sinAcceso",
    });
  });

  test("Spec 20: el admin edita una reserva y le agrega un ítem", () => {
    assert.deepEqual(resolverRuta("/admin/solicitudes/41/editar", ADMIN), {
      pantalla: "editarReserva",
      id: "41",
    });
    assert.deepEqual(resolverRuta("/admin/solicitudes/41/agregar", ADMIN), {
      pantalla: "agregarItem",
      id: "41",
    });
    for (const ruta of [
      "/admin/solicitudes/abc/editar",
      "/admin/solicitudes/41/otra",
      "/admin/solicitudes//editar",
    ]) {
      assert.deepEqual(resolverRuta(ruta, ADMIN), {
        redirigir: "/admin/solicitudes",
      });
    }
    assert.deepEqual(resolverRuta("/admin/solicitudes/41/editar", ESTUDIANTE), {
      pantalla: "sinAcceso",
    });
  });

  test("Spec 21: las pantallas del catálogo del panel", () => {
    const casos = {
      "/admin/catalogo": { pantalla: "catalogoAdmin" },
      "/admin/catalogo/nuevo": { pantalla: "nuevoProducto" },
      "/admin/catalogo/26": { pantalla: "producto", id: "26" },
      "/admin/catalogo/26/editar": { pantalla: "editarProducto", id: "26" },
      "/admin/unidades/263": { pantalla: "unidad", id: "263" },
      "/admin/unidades/263/baja": { pantalla: "bajaUnidad", id: "263" },
    };
    for (const [ruta, esperado] of Object.entries(casos)) {
      assert.deepEqual(resolverRuta(ruta, ADMIN), esperado, ruta);
      assert.deepEqual(
        resolverRuta(ruta, ESTUDIANTE),
        { pantalla: "sinAcceso" },
        ruta,
      );
    }
    for (const ruta of [
      "/admin/catalogo/0",
      "/admin/catalogo/x/editar",
      "/admin/unidades/2/x",
    ]) {
      assert.deepEqual(resolverRuta(ruta, ADMIN), {
        redirigir: "/admin/solicitudes",
      });
    }
  });

  test("Spec 23: las pantallas de espacios del panel", () => {
    const casos = {
      "/admin/espacios/nuevo": { pantalla: "nuevoEspacio" },
      "/admin/espacios/4": { pantalla: "espacio", id: "4" },
      "/admin/espacios/4/editar": { pantalla: "editarEspacio", id: "4" },
    };
    for (const [ruta, esperado] of Object.entries(casos)) {
      assert.deepEqual(resolverRuta(ruta, ADMIN), esperado, ruta);
      assert.deepEqual(
        resolverRuta(ruta, ESTUDIANTE),
        { pantalla: "sinAcceso" },
        ruta,
      );
    }
    for (const ruta of [
      "/admin/espacios",
      "/admin/espacios/0",
      "/admin/espacios/x/editar",
    ]) {
      assert.deepEqual(
        resolverRuta(ruta, ADMIN),
        { redirigir: "/admin/solicitudes" },
        ruta,
      );
    }
  });

  test("Spec 22: las pantallas de kits del panel", () => {
    const casos = {
      "/admin/kits/nuevo": { pantalla: "nuevoKit" },
      "/admin/kits/1": { pantalla: "kit", id: "1" },
      "/admin/kits/1/editar": { pantalla: "editarKit", id: "1" },
    };
    for (const [ruta, esperado] of Object.entries(casos)) {
      assert.deepEqual(resolverRuta(ruta, ADMIN), esperado, ruta);
      assert.deepEqual(
        resolverRuta(ruta, ESTUDIANTE),
        { pantalla: "sinAcceso" },
        ruta,
      );
    }
    for (const ruta of [
      "/admin/kits",
      "/admin/kits/0",
      "/admin/kits/x/editar",
    ]) {
      assert.deepEqual(resolverRuta(ruta, ADMIN), {
        redirigir: "/admin/solicitudes",
      });
    }
  });

  test("Spec 06: un estudiante en bloquear o baja ve «sin acceso»", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    for (const ruta of [
      `/admin/cuentas/${id}/bloquear`,
      `/admin/cuentas/${id}/baja`,
    ]) {
      assert.deepEqual(resolverRuta(ruta, ESTUDIANTE), {
        pantalla: "sinAcceso",
      });
    }
    assert.deepEqual(resolverRuta(`/admin/cuentas/${id}/baja`, null), {
      redirigir: "/entrar",
    });
  });

  test("Spec 05: /recuperar se muestra sin sesión", () => {
    assert.deepEqual(resolverRuta("/recuperar", null), {
      pantalla: "recuperar",
    });
  });

  test("Spec 05: con sesión, /recuperar lleva al destino del rol", () => {
    assert.deepEqual(resolverRuta("/recuperar", ESTUDIANTE), {
      redirigir: "/fechas",
    });
    assert.deepEqual(resolverRuta("/recuperar", NUEVO), {
      redirigir: "/privacidad",
    });
    assert.deepEqual(resolverRuta("/recuperar", ADMIN), {
      redirigir: "/admin",
    });
  });

  test("Spec 05: /nueva-clave se muestra con o sin sesión, también con el aviso pendiente", () => {
    for (const sesion of [null, NUEVO, ESTUDIANTE, ADMIN]) {
      assert.deepEqual(
        resolverRuta("/nueva-clave", sesion),
        { pantalla: "nuevaClave" },
        JSON.stringify(sesion),
      );
    }
  });

  test("Spec 04: /crear-clave se muestra con o sin sesión, también con el aviso pendiente", () => {
    for (const sesion of [null, NUEVO, ESTUDIANTE, ADMIN]) {
      assert.deepEqual(
        resolverRuta("/crear-clave", sesion),
        { pantalla: "crearClave" },
        JSON.stringify(sesion),
      );
    }
  });
});

describe("Spec 08: /catalogo", () => {
  test("un estudiante abre /catalogo", () => {
    assert.deepEqual(resolverRuta("/catalogo", ESTUDIANTE), {
      pantalla: "catalogo",
    });
  });
  test("con el aviso pendiente, /catalogo va a /privacidad", () => {
    assert.deepEqual(resolverRuta("/catalogo", NUEVO), {
      redirigir: "/privacidad",
    });
  });
  test("un admin en /catalogo va a /admin", () => {
    assert.deepEqual(resolverRuta("/catalogo", ADMIN), { redirigir: "/admin" });
  });
  test("sin sesión, /catalogo va a /entrar", () => {
    assert.deepEqual(resolverRuta("/catalogo", null), { redirigir: "/entrar" });
  });
});

describe("Spec 09: /revisar y /enviada", () => {
  for (const [ruta, pantalla] of [
    ["/revisar", "revisar"],
    ["/enviada", "enviada"],
  ]) {
    test(`un estudiante abre ${ruta}`, () => {
      assert.deepEqual(resolverRuta(ruta, ESTUDIANTE), { pantalla });
    });
    test(`un admin en ${ruta} va a /admin`, () => {
      assert.deepEqual(resolverRuta(ruta, ADMIN), { redirigir: "/admin" });
    });
    test(`sin sesión, ${ruta} va a /entrar`, () => {
      assert.deepEqual(resolverRuta(ruta, null), { redirigir: "/entrar" });
    });
  }
});

describe("Spec 34: /admin/catalogo/importar", () => {
  test("un admin abre «Importar desde Excel»", () => {
    assert.deepEqual(resolverRuta("/admin/catalogo/importar", ADMIN), {
      pantalla: "importarCatalogo",
    });
  });
  test("un estudiante ve «Sin acceso»", () => {
    assert.deepEqual(resolverRuta("/admin/catalogo/importar", ESTUDIANTE), {
      pantalla: "sinAcceso",
    });
  });
});

describe("Spec 33: /politicas (CA-33.5)", () => {
  test("un estudiante abre /politicas", () => {
    assert.deepEqual(resolverRuta("/politicas", ESTUDIANTE), {
      pantalla: "politicas",
    });
  });
  test("un admin en /politicas va a su panel", () => {
    assert.deepEqual(resolverRuta("/politicas", ADMIN), {
      redirigir: "/admin",
    });
  });
  test("sin sesión, /politicas va a /entrar", () => {
    assert.deepEqual(resolverRuta("/politicas", null), {
      redirigir: "/entrar",
    });
  });
  test("con el aviso de privacidad pendiente, primero el aviso", () => {
    assert.deepEqual(resolverRuta("/politicas", NUEVO), {
      redirigir: "/privacidad",
    });
  });
});

describe("Spec 12: /mis-reservas", () => {
  test("un estudiante abre /mis-reservas", () => {
    assert.deepEqual(resolverRuta("/mis-reservas", ESTUDIANTE), {
      pantalla: "misReservas",
    });
  });
  test("un admin en /mis-reservas va a /admin", () => {
    assert.deepEqual(resolverRuta("/mis-reservas", ADMIN), {
      redirigir: "/admin",
    });
  });
  test("sin sesión, /mis-reservas va a /entrar", () => {
    assert.deepEqual(resolverRuta("/mis-reservas", null), {
      redirigir: "/entrar",
    });
  });
});
