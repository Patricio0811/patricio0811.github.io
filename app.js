const UI = {
  es: { inicio: "Inicio", experiencia: "Experiencia", proyectos: "Proyectos", habilidades: "Habilidades", formacion: "Formación", vision: "Visión a futuro", visionCorta: "Visión",
        pdf: "Guardar en PDF", email: "Escríbeme", saltar: "Saltar al contenido", cambiar: "English", otro: "en", codigo: "Ver código", demo: "Ver demo",
        escena: { hora: "Hora del día", ahora: "Volver a ahora", perro: "Acariciar a Nanai", guau: "¡Guau!",
                  clima: "Clima", climas: { real: "Real", lluvia: "Lluvia", nieve: "Nieve", viento: "Viento", aurora: "Aurora" },
                  lugares: { muelle: "Muelle", plaza: "Plaza Selk'nam", armas: "Plaza de Armas", letras: "Letras de Porvenir", cisne: "Monumento al cisne de cuello negro",
                             nueva: "Iglesia de la Plaza de Armas", sales: "Iglesia San Francisco de Sales",
                             croata: "Parque Croata y Monumento a los Inmigrantes", planta: "Planta Nova Austral", escultura: "Escultura selk'nam del Mirador Hain" }, fuente: "Datos: Open-Meteo",
                  tiempo: (h, t, v) => `Ahora son las ${h}` + (t === null ? "" : `, hay ${t} °C y viento de ${v} km/h`) },
        juego: { abrir: "Juntar ovejas", cerrar: "Cerrar", empezar: "Empezar", otra: "Jugar de nuevo", campo: "Campo con ovejas y un corral",
                 ayuda: (s, tactil) => `Lleva todas las ovejas al corral en ${s} segundos. ${tactil ? "Arrastra el dedo para guiar a Nanai: las ovejas escapan de él." : "Nanai sigue al cursor o a las flechas, y las ovejas escapan de él. Con un clic o la barra espaciadora, ladra."}`,
                 cuenta: (n, total) => `Ovejas: ${n} de ${total}`, tiempo: (s) => `Tiempo: ${s}`,
                 final: (n, total) => n === total ? "¡Todas al corral!" : n ? `Se acabó el tiempo: ${n} de ${total}` : "Se escaparon todas",
                 puntos: (p) => `Puntaje: ${p}`, mejor: (p) => `Tu mejor puntaje: ${p}`, nuevo: "¡Nuevo récord!" } },
  en: { inicio: "Home", experiencia: "Experience", proyectos: "Projects", habilidades: "Skills", formacion: "Education", vision: "Looking ahead", visionCorta: "Future",
        pdf: "Save as PDF", email: "Email me", saltar: "Skip to content", cambiar: "Español", otro: "es", codigo: "View code", demo: "View demo",
        escena: { hora: "Time of day", ahora: "Back to now", perro: "Pet Nanai", guau: "Woof!",
                  clima: "Weather", climas: { real: "Live", lluvia: "Rain", nieve: "Snow", viento: "Wind", aurora: "Aurora" },
                  lugares: { muelle: "Pier", plaza: "Selk'nam Square", armas: "Main square", letras: "Porvenir letters", cisne: "Black-necked swan monument",
                             nueva: "Church on the main square", sales: "San Francisco de Sales Church",
                             croata: "Croatian Park and Immigrants' Monument", planta: "Nova Austral plant", escultura: "Selk'nam sculpture at Mirador Hain" }, fuente: "Data: Open-Meteo",
                  tiempo: (h, t, v) => `It's ${h} here` + (t === null ? "" : `, ${t} °C with ${v} km/h wind`) },
        juego: { abrir: "Herd the sheep", cerrar: "Close", empezar: "Start", otra: "Play again", campo: "Field with sheep and a pen",
                 ayuda: (s, tactil) => `Get every sheep into the pen in ${s} seconds. ${tactil ? "Drag your finger to guide Nanai: the sheep run away from him." : "Nanai follows your cursor or the arrow keys, and the sheep run away from him. Click or press space to bark."}`,
                 cuenta: (n, total) => `Sheep: ${n} of ${total}`, tiempo: (s) => `Time: ${s}`,
                 final: (n, total) => n === total ? "All in the pen!" : n ? `Time's up: ${n} of ${total}` : "They all got away",
                 puntos: (p) => `Score: ${p}`, mejor: (p) => `Your best score: ${p}`, nuevo: "New record!" } },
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

const etapa = (v) => el("li", {}, el("h3", {}, t(v.titulo)), el("p", {}, t(v.texto)));

const SECCIONES = [
  ["experiencia", "ol", "hitos", puesto],
  ["proyectos", "ul", "proyectos", proyecto],
  ["formacion", "ol", "hitos", puesto],
  ["habilidades", "dl", "habilidades", habilidad],
  ["vision", "ol", "vision", etapa],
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
  const piezas = ahora.querySelectorAll(".panel-inicio > div > *, .proyectos > li > div > *, .hito, .habilidades > div, .vision > li");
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

  const boton = document.getElementById("idioma"), chico = matchMedia("(max-width: 899.98px)").matches;
  Escena.control.querySelector(".juguetes")?.remove();
  boton.textContent = chico ? ui.otro.toUpperCase() : ui.cambiar; // en el teléfono, EN o ES
  boton.ariaLabel = ui.cambiar;
  boton.lang = ui.otro;

  document.getElementById("menu").replaceChildren(
    ...["inicio", ...SECCIONES.map(([id]) => id)].map((id) => enlace(`#${id}`, (chico && ui[`${id}Corta`]) || ui[id])));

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
      Escena.perro,
      Escena.control));
  // Clima y juego: en la barra lateral; en el teléfono, sobre el cielo
  const juguetes = el("div", { className: "juguetes" }, Escena.climas, Ovejas.boton);
  document.querySelector(".barra .juguetes")?.remove();
  if (chico) Escena.control.append(juguetes); else boton.before(juguetes);
  mostrar();
  Ovejas.traducir(ui.juego);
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
