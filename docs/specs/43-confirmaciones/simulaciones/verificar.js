// Comprobaciones de la Spec 43 en el navegador (foco, 360 px, atrás, salir).
// Se corre desde la raíz del proyecto, con el cliente en :5173.
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require(
  require.resolve("playwright", { paths: [process.cwd()] }),
);

const APP = "http://localhost:5173";
const leer = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const SIM = "docs/specs/43-confirmaciones/simulaciones";
const BASE = "docs/specs/34-importar-catalogo/simulaciones/base-admin.json";
let fallos = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "OK  " : "FALLA"} ${msg}`);
  if (!cond) fallos++;
};

async function pagina(navegador, sims, { ancho = 360, rol = "admin" } = {}) {
  const p = await navegador.newPage({
    viewport: { width: ancho, height: 800 },
  });
  const pedidos = [];
  p.on("request", (r) => {
    if (r.method() !== "GET") pedidos.push(`${r.method()} ${r.url()}`);
  });
  for (const s of sims.flat()) {
    await p.route(
      s.url,
      async (ruta) => {
        if (s.metodo && ruta.request().method() !== s.metodo)
          return ruta.fallback();
        return ruta.fulfill({
          status: s.status ?? 200,
          contentType: s.cuerpo !== undefined ? "application/json" : undefined,
          body: s.cuerpo !== undefined ? JSON.stringify(s.cuerpo) : "",
        });
      },
      s.veces ? { times: s.veces } : undefined,
    );
  }
  await p.clock.setFixedTime("2026-12-20T09:30:00-05:00");
  await p.goto(`${APP}/entrar`);
  await p
    .getByLabel(/^(Correo institucional|University email)$/)
    .fill(
      rol === "admin" ? "santiago@usfq.edu.ec" : "ana.torres@estud.usfq.edu.ec",
    );
  await p.getByLabel(/^(Clave|Password)$/).fill("simulada");
  await p.getByRole("button", { name: /^(Entrar|Sign in)$/ }).click();
  await p.waitForURL((u) => u.pathname !== "/entrar");
  pedidos.length = 0; // el POST del login no cuenta
  return { p, pedidos };
}

const enfocado = (p) =>
  p.evaluate(() => ({
    clase: document.activeElement?.className ?? "",
    texto: document.activeElement?.textContent ?? "",
  }));

(async () => {
  const navegador = await chromium.launch();

  // CA-43.1, 43.3, 43.7: Solicitudes a 360 px.
  {
    const { p, pedidos } = await pagina(navegador, [
      leer(BASE),
      leer(`${SIM}/solicitudes.json`),
    ]);
    await p.goto(`${APP}/admin/solicitudes`);
    await p.getByRole("button", { name: "Rechazar", exact: true }).click();
    const f = await enfocado(p);
    ok(
      f.clase.includes("confirmar__pregunta"),
      "CA-43.7: el foco está en la pregunta",
    );
    const grupo = p.getByRole("group", {
      name: "¿Rechazar la solicitud de Ana?",
    });
    ok(
      (await grupo.count()) === 1,
      "CA-43.7: role=group nombrado por la pregunta",
    );
    const ancho = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    ok(
      ancho[0] === ancho[1],
      `CA-43.7: sin desplazamiento horizontal (${ancho})`,
    );
    const alturas = await grupo
      .getByRole("button")
      .evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
    ok(
      alturas.every((h) => h >= 44),
      `CA-43.7: botones de 44 px o más (${alturas})`,
    );
    ok(pedidos.length === 0, "CA-43.1: no se llamó a la API");
    await p.getByRole("button", { name: "No", exact: true }).click();
    await p.waitForTimeout(100);
    const g = await enfocado(p);
    ok(
      g.texto === "Rechazar",
      `CA-43.3: el foco vuelve a «Rechazar» (${g.texto})`,
    );
    ok(pedidos.length === 0, "CA-43.3: tampoco al decir «No»");
    // CA-43.5: una a la vez.
    await p.getByRole("button", { name: "Rechazar", exact: true }).click();
    await p
      .getByRole("button", { name: "Marcar retirada", exact: true })
      .click();
    const abiertas = await p
      .locator(".confirmar")
      .evaluateAll((es) =>
        es.filter((e) => e.offsetParent).map((e) => e.textContent),
      );
    ok(
      abiertas.length === 1 && abiertas[0].includes("Bruno"),
      `CA-43.5: solo la de Bruno abierta (${abiertas.length})`,
    );
    await p.close();
  }

  // CA-43.9 a 43.11: salir de «Editar Sony FS5».
  {
    const { p } = await pagina(
      navegador,
      [leer(BASE), leer(`${SIM}/producto.json`)],
      {
        ancho: 390,
      },
    );
    // Como en la app: se llega al formulario sin recargar (pushState).
    await p.goto(`${APP}/admin/catalogo/24`);
    await p.evaluate(() => {
      history.pushState({ interno: true }, "", "/admin/catalogo/24/editar");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    const nombre = p.getByLabel("Nombre", { exact: true });
    await nombre.click();
    await nombre.press("End");
    await nombre.pressSequentially(" II");
    await p.getByRole("link", { name: "Solicitudes" }).click();
    ok(
      new URL(p.url()).pathname === "/admin/catalogo/24/editar",
      "CA-43.9: la barra no sale",
    );
    ok(
      await p.getByText("¿Salir sin guardar?").isVisible(),
      "CA-43.9: aparece la pregunta",
    );
    const f = await enfocado(p);
    ok(
      f.clase.includes("confirmar__pregunta"),
      "CA-43.9: el foco pasa a la pregunta",
    );
    await p.getByRole("button", { name: "Seguir editando" }).click();
    ok(
      (await nombre.inputValue()) === "Sony FS5 II",
      "CA-43.9: «Seguir editando» conserva el nombre",
    );
    // Atrás del navegador.
    await p.goBack();
    await p.waitForTimeout(200);
    ok(
      new URL(p.url()).pathname === "/admin/catalogo/24/editar",
      "CA-43.11: atrás deja la URL del formulario",
    );
    ok(
      await p.getByText("¿Salir sin guardar?").isVisible(),
      "CA-43.11: atrás abre la pregunta",
    );
    ok(
      (await nombre.inputValue()) === "Sony FS5 II",
      "CA-43.11: el formulario sigue intacto",
    );
    await p.getByRole("button", { name: "Sí, salir sin guardar" }).click();
    await p.waitForTimeout(200);
    ok(
      new URL(p.url()).pathname === "/admin/catalogo/24",
      `CA-43.9: sale a donde se pidió (${new URL(p.url()).pathname})`,
    );
    await p.close();
  }
  {
    // CA-43.10: cambiado y vuelto, sale sin preguntar.
    const { p } = await pagina(
      navegador,
      [leer(BASE), leer(`${SIM}/producto.json`)],
      {
        ancho: 390,
      },
    );
    await p.goto(`${APP}/admin/catalogo/24/editar`);
    const nombre = p.getByLabel("Nombre", { exact: true });
    await nombre.click();
    await nombre.press("End");
    await nombre.pressSequentially("X");
    await nombre.press("Backspace");
    await p.getByRole("button", { name: "Cancelar" }).click();
    await p.waitForTimeout(200);
    ok(
      new URL(p.url()).pathname === "/admin/catalogo/24",
      "CA-43.10: cambiado y vuelto, sale sin preguntar",
    );
    await p.close();
  }
  {
    // CA-43.11: cerrar con cambios dispara el aviso del navegador.
    const { p } = await pagina(
      navegador,
      [leer(BASE), leer(`${SIM}/producto.json`)],
      {
        ancho: 390,
      },
    );
    await p.goto(`${APP}/admin/catalogo/24/editar`);
    const nombre = p.getByLabel("Nombre", { exact: true });
    await nombre.click();
    await nombre.pressSequentially("Z");
    const prevenido = await p.evaluate(() => {
      const e = new Event("beforeunload", { cancelable: true });
      dispatchEvent(e);
      return e.defaultPrevented;
    });
    ok(
      prevenido,
      "CA-43.11: con cambios, beforeunload llama a preventDefault()",
    );
    let tipo = null;
    p.on("dialog", async (d) => {
      tipo = d.type();
      await d.dismiss();
    });
    await p.reload({ timeout: 3000 }).catch(() => {});
    ok(
      tipo === "beforeunload",
      `CA-43.11: al recargar, el navegador avisa (${tipo})`,
    );
    await p.close();
  }

  // CA-43.12: la reserva del admin con ítems pregunta antes de descartarse.
  {
    const { p } = await pagina(
      navegador,
      [leer(BASE), leer(`${SIM}/solicitudes.json`)],
      {
        ancho: 390,
      },
    );
    const poner = (items) =>
      p.evaluate((items) => {
        sessionStorage.setItem(
          "cocoa.reservaAdmin",
          JSON.stringify({ origen: "solicitudes", items }),
        );
        history.pushState({}, "", "/admin/reservas/nueva");
        dispatchEvent(new PopStateEvent("popstate"));
      }, items);
    await poner([{ tipo: "unidad", id: 241, etiqueta: "Sony PXW-Z90V #4" }]);
    await p.getByRole("button", { name: "Cancelar", exact: true }).click();
    ok(
      await p.getByText("¿Salir sin guardar?").isVisible(),
      "CA-43.12: con ítems pregunta",
    );
    ok(
      (await p.evaluate(() => sessionStorage.getItem("cocoa.reservaAdmin"))) !==
        null,
      "CA-43.12: todavía no se descartó",
    );
    await p.getByRole("button", { name: "Seguir editando" }).click();
    await p.getByRole("button", { name: "Cancelar", exact: true }).click();
    await p.getByRole("button", { name: "Sí, salir sin guardar" }).click();
    await p.waitForTimeout(200);
    ok(
      new URL(p.url()).pathname === "/admin/solicitudes",
      "CA-43.12: «Sí» vuelve a Solicitudes",
    );
    ok(
      (await p.evaluate(() => sessionStorage.getItem("cocoa.reservaAdmin"))) ===
        null,
      "CA-43.12: y descarta la reserva",
    );
    // Sin ítems, sale sin preguntar.
    await poner([]);
    await p.getByRole("button", { name: "Cancelar", exact: true }).click();
    await p.waitForTimeout(200);
    ok(
      new URL(p.url()).pathname === "/admin/solicitudes",
      "CA-43.12: sin ítems sale sin preguntar",
    );
    await p.close();
  }

  // CA-43.8: «Cancelar reserva» del estudiante, igual que antes.
  {
    const { p } = await pagina(
      navegador,
      [
        leer("docs/specs/12-mis-reservas/simulaciones/base-estudiante.json"),
        leer("docs/specs/12-mis-reservas/simulaciones/lista.json"),
      ],
      { ancho: 390, rol: "estudiante" },
    );
    await p.goto(`${APP}/mis-reservas`);
    await p.getByRole("button", { name: "Cancelar reserva" }).first().click();
    ok(
      await p.getByText("¿Cancelar esta reserva?").isVisible(),
      "CA-43.8: Mis reservas pregunta igual",
    );
    ok(
      await p.getByRole("button", { name: "Sí, cancelar" }).isVisible(),
      "CA-43.8: «Sí, cancelar»",
    );
    ok(
      (await p.locator(".confirmar-cancelacion").count()) === 0,
      "CA-43.8: la clase pasó a .confirmar",
    );
    await p.close();
  }

  await navegador.close();
  console.log(fallos ? `${fallos} FALLAS` : "TODO OK");
  process.exit(fallos ? 1 : 0);
})();
