// Captura de pantalla de la app con Playwright, para comparar con los wireframes.
//
// Uso:
//   npm run captura -- --salida capturas/login-movil.png --ancho 390 --url http://localhost:5173/login
//   npm run captura -- --salida capturas/catalogo-movil.png --rol estudiante --clic "Audio"
//   npm run captura -- --salida capturas/error.png --rellenar "Correo institucional=ana@gmail.com" --clic "Entrar"
//
// Las acciones --clic (por texto o nombre accesible) y --rellenar ("Etiqueta=valor")
// se ejecutan en el orden en que se escriben. En una lista (<select>), --rellenar
// elige la opción con ese texto: --rellenar "Nivel=Nivel 2" (Spec 21). Con « @n»
// tras la etiqueta rellena el n-ésimo campo: --rellenar "Inicio @2=09:00" (Spec 24).
// También cuando una sección se llama como su campo: en el perfil del estudiante
// (Spec 30), --clic "Editar semestre" --rellenar "Semestre @2=4".
// Un campo de búsqueda se rellena igual y filtra al momento (Spec 31):
// --rellenar "Buscar en el catálogo=sony" --clic "Borrar la búsqueda".
// --local con JSON (cocoa.reserva) pierde las comillas en PowerShell: córrelo
// desde un script de node con execFileSync.
// --esperar <ms> espera antes del siguiente paso o de la captura, por ejemplo
// la búsqueda del catálogo del panel, que pregunta a la API 300 ms después de
// la última pulsación (Spec 32): --rellenar "Buscar en el catálogo=#3" --esperar 800.
// --tecla <tecla> pulsa una tecla, para recorrer con el teclado (Spec 32):
// --tecla Tab --tecla Enter borra la búsqueda con el «×».
//
// --rol admin|estudiante entra por /entrar antes de abrir --url, con las cuentas
// de prueba del .env (CAPTURA_ADMIN_CORREO y CAPTURA_ADMIN_CLAVE,
// CAPTURA_ESTUDIANTE_CORREO y CAPTURA_ESTUDIANTE_CLAVE). --rol estudiante2 usa una
// segunda cuenta de estudiante (CAPTURA_ESTUDIANTE2_*), para los recorridos con
// dos estudiantes (Spec 25, CA-25.12). Entra en cada corrida:
// una sesión guardada se vence porque Supabase usa cada token de renovación una
// sola vez. Comprueba que el rol coincide (el admin cae en /admin).
//
// --sesion carga una sesión guardada (storageState de Playwright), por ejemplo de
//   npx playwright codegen --save-storage=.auth/admin.json http://localhost:5173
// La carpeta .auth/ tiene tokens de sesión: está en .gitignore y nunca se sube.
//
// --simular <archivo.json> responde con page.route las peticiones que coinciden, sin
// red ni cuentas reales. El archivo es una lista de respuestas:
//   [{ "url": "**/api/sesion", "metodo": "GET", "status": 200, "cuerpo": {...}, "retraso": 0 }]
// `url` es un patrón de Playwright; `metodo` y `retraso` (ms) son opcionales.
// Se puede repetir --simular; si dos respuestas coinciden, gana la última.
// `veces` (opcional) limita cuántas peticiones responde; después responde la
// anterior que coincida. Sirve para una lista que cambia al recargarla (Spec 10).
//
// --ir <ruta> navega dentro de la app sin recargar (pushState + popstate), por
// ejemplo para abrir /admin con la sesión que se acaba de iniciar.
//
// --idioma <locale> es el idioma del navegador (por defecto es-EC). Cambia, por
// ejemplo, el formato del campo de fecha (dd/mm/aaaa) (Spec 06).
//
// --local "<clave>=<valor>" guarda un valor en localStorage antes de abrir la
// página, por ejemplo el rango de la reserva (Spec 08):
//   --local 'cocoa.reserva={"rango":{"inicio":"…","fin":"…"}}'
// Solo en la primera carga: al recargar no pisa lo que la página guardó (Spec 09).
// --temporal "<clave>=<valor>" hace lo mismo en sessionStorage, por ejemplo la
// reserva que arma el admin (Spec 29): --temporal 'cocoa.reservaAdmin={…}'.
//
// --recargar (sin valor) recarga la página, por ejemplo para comprobar que el
// carrito sigue igual (Spec 09, CA-3.3.5).
//
// --clic busca primero un botón, enlace, pestaña u opción de un radiogroup
// (Spec 28) con ese nombre exacto y, si no
// hay, uno cuyo nombre lo contenga: «jue 3 dic» elige el día y no el campo
// «Retiro jue 3 dic · 13:00» (Spec 08). Con « @n» al final elige la n-ésima
// coincidencia: --clic "Cancelar reserva @2" toca el segundo botón (Spec 12).
// --archivo <ruta> elige ese archivo en el primer campo de archivo de la página,
// por ejemplo el Excel del catálogo (Spec 34):
// --archivo docs/specs/34-importar-catalogo/catalogo-ejemplo.xlsx --clic "Revisar el archivo".
// El ida y vuelta a las políticas (Spec 33), desde /revisar con el carrito en
// --local: --rellenar "Nota para la bodega (opcional)=…"
// --clic "Ver políticas de la bodega" --clic "Volver a tu reserva".
// Un radio de un fieldset se elige igual, por su nombre: en «Registrar
// incidencia» (Spec 35), --clic "Daño" --rellenar "Reserva (opcional)=vie 4 dic · 14:00 – 17:00".
// Las capturas de esa spec se sacan todas con
// node docs/specs/35-incidencias/simulaciones/capturar.js. Las de la Spec 36
// (score en el perfil y en Solicitudes), con generar.js y capturar.js de
// docs/specs/36-score/simulaciones/. Solicitudes pide los cuatro estados de la
// bandeja: simula «**/api/admin/reservas?estado=…» para cada uno.
// Las de «Reporte de uso» (Spec 40), con
// node docs/specs/40-reporte-uso/simulaciones/capturar.js: «armando» responde
// dos veces rápido (`veces: 2`, StrictMode pide el reporte dos veces al abrir)
// y deja colgada la de «Ver reporte».
//
// --sin-desplazamiento (sin valor, Spec 41) compara, antes de la captura,
// document.documentElement.scrollWidth con --ancho: si la página es más ancha,
// escribe los dos números y termina con código 1, sin guardar la captura.
//
// --reloj <ISO 8601> fija la hora del navegador (page.clock), por ejemplo
// --reloj 2026-12-01T10:00:00-05:00, para que «hoy» y los límites de
// cancelación salgan como en los wireframes (Spec 12).

require("dotenv").config({ quiet: true });
const fs = require("node:fs");
const { chromium } = require("playwright");
const { revisarDesplazamiento } = require("./desplazamiento");

const args = process.argv.slice(2);
const opciones = {
  url: "http://localhost:5173",
  ancho: 390,
  alto: 844,
  salida: null,
  sesion: undefined,
  rol: null,
  idioma: "es-EC",
  simulaciones: [],
  locales: [],
  pasos: [],
  reloj: null,
};
for (let i = 0; i < args.length; i += 2) {
  const [clave, valor] = [args[i], args[i + 1]];
  if (clave === "--recargar") {
    opciones.pasos.push({ tipo: "recargar" });
    i -= 1; // no lleva valor
  } else if (clave === "--sin-desplazamiento") {
    opciones.sinDesplazamiento = true;
    i -= 1; // no lleva valor
  } else if (clave === "--url") opciones.url = valor;
  else if (clave === "--sesion") opciones.sesion = valor;
  else if (clave === "--rol") opciones.rol = valor;
  else if (clave === "--idioma") opciones.idioma = valor;
  else if (clave === "--reloj") opciones.reloj = new Date(valor);
  else if (clave === "--ancho") opciones.ancho = Number(valor);
  else if (clave === "--alto") opciones.alto = Number(valor);
  else if (clave === "--salida") opciones.salida = valor;
  else if (clave === "--simular")
    opciones.simulaciones.push(...JSON.parse(fs.readFileSync(valor, "utf8")));
  else if (clave === "--local" || clave === "--temporal") {
    const [nombre, ...resto] = valor.split("=");
    opciones.locales.push([nombre, resto.join("="), clave === "--temporal"]);
  } else if (clave === "--ir") opciones.pasos.push({ tipo: "ir", valor });
  else if (clave === "--clic") opciones.pasos.push({ tipo: "clic", valor });
  else if (clave === "--tecla") opciones.pasos.push({ tipo: "tecla", valor });
  else if (clave === "--archivo")
    opciones.pasos.push({ tipo: "archivo", valor });
  else if (clave === "--esperar")
    opciones.pasos.push({ tipo: "esperar", valor: Number(valor) });
  else if (clave === "--rellenar")
    opciones.pasos.push({ tipo: "rellenar", valor });
  else throw new Error(`Opción desconocida: ${clave}`);
}
if (!opciones.salida) throw new Error("Falta --salida <archivo.png>");
if (
  opciones.rol &&
  !["admin", "estudiante", "estudiante2"].includes(opciones.rol)
) {
  throw new Error("--rol debe ser admin, estudiante o estudiante2");
}

async function entrarComo(pagina, rol) {
  const prefijo = `CAPTURA_${rol.toUpperCase()}_`;
  const correo = process.env[prefijo + "CORREO"];
  const clave = process.env[prefijo + "CLAVE"];
  if (!correo || !clave) {
    throw new Error(`Faltan ${prefijo}CORREO y ${prefijo}CLAVE en el .env`);
  }
  await pagina.goto(new URL("/entrar", opciones.url).href);
  // En español o en inglés (--local "cocoa.idioma=en", Spec 25).
  await pagina
    .getByLabel(/^(Correo institucional|University email)$/)
    .fill(correo);
  await pagina.getByLabel(/^(Clave|Password)$/).fill(clave);
  await pagina.getByRole("button", { name: /^(Entrar|Sign in)$/ }).click();
  try {
    await pagina.waitForURL((u) => u.pathname !== "/entrar", {
      timeout: 15000,
    });
  } catch {
    throw new Error(
      `No se pudo entrar como ${rol}: revisa ${prefijo}* en el .env`,
    );
  }
  const enPanel = new URL(pagina.url()).pathname.startsWith("/admin");
  if (enPanel !== (rol === "admin")) {
    throw new Error(`La cuenta de ${prefijo}CORREO no es de ${rol}`);
  }
}

(async () => {
  const navegador = await chromium.launch({
    args: [`--lang=${opciones.idioma}`],
  });
  const pagina = await navegador.newPage({
    viewport: { width: opciones.ancho, height: opciones.alto },
    storageState: opciones.sesion,
    locale: opciones.idioma,
  });
  // Playwright prueba primero la última ruta registrada: así gana la última simulación.
  for (const simulada of opciones.simulaciones) {
    await pagina.route(
      simulada.url,
      async (ruta) => {
        const metodo = simulada.metodo ?? ruta.request().method();
        if (ruta.request().method() !== metodo) return ruta.fallback();
        if (simulada.retraso) {
          await new Promise((r) => setTimeout(r, simulada.retraso));
        }
        const conCuerpo = simulada.cuerpo !== undefined;
        return ruta.fulfill({
          status: simulada.status ?? 200,
          contentType: conCuerpo ? "application/json" : undefined,
          body: conCuerpo ? JSON.stringify(simulada.cuerpo) : "",
        });
      },
      simulada.veces ? { times: simulada.veces } : undefined,
    );
  }
  if (opciones.reloj) await pagina.clock.setFixedTime(opciones.reloj);
  if (opciones.locales.length > 0) {
    await pagina.addInitScript((pares) => {
      if (sessionStorage.getItem("captura.local")) return;
      sessionStorage.setItem("captura.local", "1");
      for (const [nombre, valor, temporal] of pares) {
        (temporal ? sessionStorage : localStorage).setItem(nombre, valor);
      }
    }, opciones.locales);
  }
  if (opciones.rol) await entrarComo(pagina, opciones.rol);
  await pagina.goto(opciones.url);
  await pagina.waitForLoadState("networkidle");
  for (const paso of opciones.pasos) {
    if (paso.tipo === "recargar") {
      await pagina.reload();
      await pagina.waitForLoadState("networkidle");
    } else if (paso.tipo === "tecla") {
      await pagina.keyboard.press(paso.valor);
    } else if (paso.tipo === "esperar") {
      await pagina.waitForTimeout(paso.valor);
    } else if (paso.tipo === "archivo") {
      // El primer campo de archivo de la página, aunque esté oculto (Spec 34).
      await pagina
        .locator('input[type="file"]')
        .first()
        .setInputFiles(paso.valor);
    } else if (paso.tipo === "ir") {
      await pagina.evaluate((ruta) => {
        window.history.pushState(null, "", ruta);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }, paso.valor);
    } else if (paso.tipo === "clic") {
      const conIndice = / @(\d+)$/.exec(paso.valor);
      const nombre = conIndice
        ? paso.valor.slice(0, conIndice.index)
        : paso.valor;
      const indice = conIndice ? Number(conIndice[1]) - 1 : 0;
      const porRol = (exact) =>
        pagina
          .getByRole("button", { name: nombre, exact })
          .or(pagina.getByRole("link", { name: nombre, exact }))
          .or(pagina.getByRole("tab", { name: nombre, exact }))
          // Opciones de un radiogroup, como el nivel de Cine (Spec 28).
          .or(pagina.getByRole("radio", { name: nombre, exact }));
      const exacto = porRol(true);
      const parecido = porRol(false);
      const objetivo =
        (await exacto.count()) > 0
          ? exacto.nth(indice)
          : (await parecido.count()) > 0
            ? parecido.nth(indice)
            : pagina.getByText(nombre).nth(indice);
      await objetivo.click();
    } else {
      const [conIndice, ...resto] = paso.valor.split("=");
      // « @n» elige el n-ésimo campo con esa etiqueta: «Inicio @2» es el del
      // tramo 2 (Spec 24).
      const n = / @(\d+)$/.exec(conIndice);
      const etiqueta = n ? conIndice.slice(0, n.index) : conIndice;
      // Etiqueta exacta: «Clave» no debe coincidir con «Repite la clave».
      // En un <select>, el valor es el texto de la opción (Spec 21).
      const campo = pagina
        .getByLabel(etiqueta, { exact: true })
        .nth(n ? Number(n[1]) - 1 : 0);
      if ((await campo.evaluate((e) => e.tagName)) === "SELECT") {
        await campo.selectOption({ label: resto.join("=") });
      } else {
        await campo.fill(resto.join("="));
      }
    }
    await pagina.waitForTimeout(300);
  }
  if (opciones.sinDesplazamiento) {
    const ancho = await pagina.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const error = revisarDesplazamiento(ancho, opciones.ancho);
    if (error) {
      await navegador.close();
      throw new Error(error); // sin guardar la captura; termina con código 1
    }
  }
  await pagina.screenshot({ path: opciones.salida, fullPage: true });
  await navegador.close();
  console.log(`Captura guardada en ${opciones.salida} (${opciones.ancho} px)`);
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
