const UI = {
  es: { experiencia: "Experiencia", proyectos: "Proyectos", habilidades: "Habilidades", formacion: "Formación",
        pdf: "Guardar en PDF", email: "Escríbeme", saltar: "Saltar al contenido", cambiar: "English", otro: "en",
        escena: { hora: "Hora del día", sol: "Arrastra el sol para cambiar la hora", luna: "Arrastra la luna para cambiar la hora", ahora: "Volver a ahora",
                  lugares: { muelle: "Muelle", plaza: "Plaza Selk'nam", armas: "Plaza de Armas", letras: "Letras de Porvenir", cisne: "Monumento al cisne de cuello negro",
                             nueva: "Iglesia de la Plaza de Armas", sales: "Iglesia San Francisco de Sales",
                             croata: "Parque Croata y Monumento a los Inmigrantes", planta: "Planta Nova Austral", escultura: "Escultura selk'nam del Mirador Hain" }, fuente: "Datos: Open-Meteo",
                  tiempo: (h, t, v) => `Ahora son las ${h}` + (t === null ? "" : `, hay ${t} °C y viento de ${v} km/h`) } },
  en: { experiencia: "Experience", proyectos: "Projects", habilidades: "Skills", formacion: "Education",
        pdf: "Save as PDF", email: "Email me", saltar: "Skip to content", cambiar: "Español", otro: "es",
        escena: { hora: "Time of day", sol: "Drag the sun to change the time", luna: "Drag the moon to change the time", ahora: "Back to now",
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
    el("h3", {}, p.enlace ? enlace(p.enlace, t(p.nombre)) : t(p.nombre)),
    el("p", {}, t(p.descripcion)));

const habilidad = (h) => el("div", {}, el("dt", {}, t(h.grupo)), el("dd", {}, t(h.lista)));

const SECCIONES = [
  ["experiencia", "ol", "hitos", puesto],
  ["proyectos", "ul", "proyectos", proyecto],
  ["habilidades", "dl", "habilidades", habilidad],
  ["formacion", "ol", "hitos", puesto],
].filter(([id]) => CV[id].length > 0);

function pintar() {
  const ui = UI[idioma];
  document.documentElement.lang = idioma;
  document.title = `${CV.nombre} | ${t(CV.profesion)}`;
  document.getElementById("saltar").textContent = ui.saltar;

  const boton = document.getElementById("idioma");
  boton.textContent = ui.cambiar;
  boton.lang = ui.otro;

  document.getElementById("menu").replaceChildren(
    ...SECCIONES.map(([id]) => enlace(`#${id}`, ui[id])));

  document.getElementById("principal").replaceChildren(
    el("section", { className: "portada" },
      el("div", { className: "texto" },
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
      Escena.marcas,
      Escena.astro,
      Escena.control),
    ...SECCIONES.map(([id, tag, className, pieza]) =>
      el("section", { id }, el("h2", {}, ui[id]), el(tag, { className }, ...CV[id].map(pieza)))));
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
Escena.iniciar();
// Las secciones se crean aquí, así que un enlace como /#proyectos se resuelve a mano
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
