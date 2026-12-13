const UI = {
  es: { inicio: "Inicio", experiencia: "Experiencia", proyectos: "Proyectos", habilidades: "Habilidades", formacion: "Formación",
        pdf: "Guardar en PDF", email: "Escríbeme", saltar: "Saltar al contenido", cambiar: "English", otro: "en", codigo: "Ver código", demo: "Ver demo",
        escena: { hora: "Hora del día", ahora: "Volver a ahora",
                  lugares: { muelle: "Muelle", plaza: "Plaza Selk'nam", armas: "Plaza de Armas", letras: "Letras de Porvenir", cisne: "Monumento al cisne de cuello negro",
                             nueva: "Iglesia de la Plaza de Armas", sales: "Iglesia San Francisco de Sales",
                             croata: "Parque Croata y Monumento a los Inmigrantes", planta: "Planta Nova Austral", escultura: "Escultura selk'nam del Mirador Hain" }, fuente: "Datos: Open-Meteo",
                  tiempo: (h, t, v) => `Ahora son las ${h}` + (t === null ? "" : `, hay ${t} °C y viento de ${v} km/h`) } },
  en: { inicio: "Home", experiencia: "Experience", proyectos: "Projects", habilidades: "Skills", formacion: "Education",
        pdf: "Save as PDF", email: "Email me", saltar: "Skip to content", cambiar: "Español", otro: "es", codigo: "View code", demo: "View demo",
        escena: { hora: "Time of day", ahora: "Back to now",
                  lugares: { muelle: "Pier", plaza: "Selk'nam Square", armas: "Main square", letras: "Porvenir letters", cisne: "Black-necked swan monument",
                             nueva: "Church on the main square", sales: "San Francisco de Sales Church",
                             croata: "Croatian Park and Immigrants' Monument", planta: "Nova Austral plant", escultura: "Selk'nam sculpture at Mirador Hain" }, fuente: "Data: Open-Meteo",
                  tiempo: (h, t, v) => `It's ${h} here` + (t === null ? "" : `, ${t} °C with ${v} km/h wind`) } },
};

// Idioma: ?lang=en en la URL, después el del navegador
const pedido = new URLSearchParams(location.search).get("lang");
let idioma = UI[pedido] ? pedido : navigator.language.startsWith("es") ? "es" : "en";

const t = (v) => (v && typeof v === "object" ? v[idioma] : v);

function el(tag, props = {}, ...hijos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos.filter(Boolean));
  return n;
}

const enlace = (href, texto, className = "") => href && el("a", { href, className }, texto);

const puesto = (p) =>
  el("li", { className: "hito" },
    el("p", { className: "fechas" }, t(p.fechas)),
    el("div", {},
      el("h3", {}, t(p.puesto)),
      el("p", { className: "lugar" }, t(p.lugar)),
      p.logros.length > 0 && el("ul", { className: "logros" }, ...p.logros.map((l) => el("li", {}, t(l))))));

const proyecto = (p) =>
  el("li", {},
    el("div", {},
      el("h3", {}, t(p.nombre)),
      el("p", { className: "tecnologias" }, t(p.tecnologias))),
    el("div", {},
      el("p", {}, t(p.descripcion)),
      p.aporte && el("p", { className: "aporte" }, t(p.aporte)),
      p.puntos && el("ul", { className: "logros" }, ...p.puntos.map((x) => el("li", {}, t(x)))),
      (p.demo || p.codigo) && el("p", { className: "enlaces" },
        ...["demo", "codigo"].map((k) => p[k] && el("a", { href: p[k], ariaLabel: `${UI[idioma][k]}: ${t(p.nombre)}` }, UI[idioma][k])))));

const habilidad = (h) => el("div", {}, el("dt", {}, t(h.grupo)), el("dd", {}, t(h.lista)));

const SECCIONES = [
  ["experiencia", "ol", "hitos", puesto],
  ["proyectos", "ul", "proyectos", proyecto],
  ["formacion", "ol", "hitos", puesto],
  ["habilidades", "dl", "habilidades", habilidad],
].filter(([id]) => CV[id].length > 0);

// Todas las secciones ocupan el mismo lugar sobre el cielo; el menú elige cuál se ve.
// Sin id propio, para que un enlace como /#proyectos cambie de sección sin mover la página.
const panel = (id, ...hijos) => {
  const s = el("section", { className: `panel panel-${id}` }, ...hijos);
  s.dataset.seccion = id;
  return s;
};
let activa = "inicio";
function mostrar() {
  const pedida = location.hash.slice(1) || "inicio", paneles = [...document.querySelectorAll(".panel")];
  if (paneles.some((p) => p.dataset.seccion === pedida)) activa = pedida;
  for (const p of paneles) p.inert = !p.classList.toggle("activo", p.dataset.seccion === activa); // inert: fuera del teclado y de los lectores de pantalla
  for (const a of document.querySelectorAll("#menu a")) {
    if (a.hash === `#${activa}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

// Al cambiar de sección, la anterior se apaga y la nueva aparece con un barrido tramado, como el cielo.
// El barrido es una máscara: opaca a la izquierda y cada vez con menos píxeles hacia la derecha.
const BORDE_BARRIDO = 168, LARGO_BARRIDO = 2400;
const barrido = (() => {
  const px = 3, orden = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const lienzo = Object.assign(document.createElement("canvas"), { width: LARGO_BARRIDO, height: px * 4 }), g = lienzo.getContext("2d");
  g.fillRect(0, 0, LARGO_BARRIDO - BORDE_BARRIDO, px * 4);
  for (let i = 0; i < BORDE_BARRIDO / px; i++) for (let j = 0; j < 4; j++)
    if ((orden[j * 4 + i % 4] + 0.5) / 16 > i * px / BORDE_BARRIDO) g.fillRect(LARGO_BARRIDO - BORDE_BARRIDO + i * px, j * px, px, px);
  return `url(${lienzo.toDataURL()})`;
})();
let animaciones = [];
function animar(antes, ahora) {
  for (const a of animaciones) a.cancel();
  animaciones = [];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const apilados = getComputedStyle(antes).display !== "none"; // en el teléfono la anterior ya no está
  if (apilados) animaciones.push(antes.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "steps(4)" }));
  const piezas = ahora.querySelectorAll(".panel-inicio > div > *, .proyectos > li > div > *, .hito, .habilidades > div");
  piezas.forEach((pieza, i) => {
    const mascara = { maskImage: barrido, maskRepeat: "repeat-y" };
    animaciones.push(pieza.animate([
      { ...mascara, maskPosition: `${-LARGO_BARRIDO}px 0` },
      { ...mascara, maskPosition: `${Math.min(0, pieza.offsetWidth + BORDE_BARRIDO - LARGO_BARRIDO)}px 0` },
    ], { duration: 480, delay: (apilados ? 120 : 0) + i * 45, easing: "steps(16)", fill: "backwards" }));
  });
}

function pintar() {
  const ui = UI[idioma];
  document.documentElement.lang = idioma;
  document.title = `${CV.nombre} | ${t(CV.profesion)}`;
  document.getElementById("saltar").textContent = ui.saltar;

  const boton = document.getElementById("idioma");
  boton.textContent = matchMedia("(max-width: 899.98px)").matches ? ui.otro.toUpperCase() : ui.cambiar; // en el teléfono, EN o ES
  boton.ariaLabel = ui.cambiar;
  boton.lang = ui.otro;

  document.getElementById("menu").replaceChildren(
    ...["inicio", ...SECCIONES.map(([id]) => id)].map((id) => enlace(`#${id}`, ui[id])));

  document.getElementById("principal").replaceChildren(
    el("div", { className: "portada" },
      el("div", { className: "paneles" },
        panel("inicio",
          el("div", {},
            el("h1", {}, CV.nombre),
            el("p", { className: "profesion" }, t(CV.profesion))),
          el("div", {},
            el("p", { className: "resumen" }, t(CV.resumen)),
            el("p", { className: "ubicacion" }, t(CV.ubicacion)),
            Escena.tiempo,
            el("p", { className: "solo-papel" }, [CV.email, CV.linkedin, CV.github].filter(Boolean).join("  ·  ")),
            el("div", { className: "acciones" },
              CV.email && enlace(`mailto:${CV.email}`, ui.email, "boton principal"),
              el("button", { type: "button", className: "boton", onclick: () => window.print() }, ui.pdf),
              enlace(CV.linkedin, "LinkedIn"),
              enlace(CV.github, "GitHub")))),
        ...SECCIONES.map(([id, tag, className, pieza]) =>
          panel(id, el("h2", {}, ui[id]), el(tag, { className }, ...CV[id].map(pieza))))),
      Escena.marcas,
      Escena.astro,
      Escena.control));
  mostrar();
  Escena.traducir(ui.escena);
}

document.getElementById("idioma").addEventListener("click", () => {
  idioma = UI[idioma].otro;
  const url = new URL(location.href);
  url.searchParams.set("lang", idioma);
  history.replaceState(null, "", url);
  pintar();
});

pintar();
matchMedia("(max-width: 899.98px)").addEventListener("change", pintar);
Escena.iniciar();
// popstate cubre tanto el menú como los botones atrás y adelante
window.addEventListener("popstate", () => {
  const antes = activa;
  mostrar();
  if (activa === antes) return;
  window.scrollTo(0, 0);
  animar(...[antes, activa].map((id) => document.querySelector(`.panel-${id}`)));
  Escena.repintar();
});
