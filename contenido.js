// ─────────────────────────────────────────────────────────────
//  TUS DATOS: este es el archivo que tienes que editar.
//  - Los textos con { es, en } se muestran según el idioma.
//  - Deja un enlace en "" o una lista en [] para ocultarla.
// ─────────────────────────────────────────────────────────────
const CV = {
  nombre: "Patricio Cáceres",
  profesion: { es: "Desarrollador web Python y Django", en: "Python and Django web developer" },
  resumen: {
    es: "Desarrollé en equipo un sistema para un local de comida rápida, con pedidos, cocina, caja e inventario. Estudio Analista Programador, con egreso en 2026, y busco mi primer trabajo como desarrollador: práctica, trainee o junior.",
    en: "I worked in a team to build a system for a fast-food restaurant, covering orders, kitchen, checkout and inventory. I'm studying programming and systems analysis (class of 2026) and looking for my first developer role: internship, trainee or junior.",
  },
  ubicacion: "Porvenir, Chile",

  // Esta página es pública: pon solo lo que quieras que vea cualquiera.
  email: "aftegangsta@gmail.com",
  linkedin: "",   // "https://www.linkedin.com/in/..."
  github: "https://github.com/Patricio0811",

  // Cada trabajo, de más reciente a más antiguo:
  // { fechas: { es, en }, puesto: { es, en }, lugar: "Empresa", logros: [{ es, en }] }
  experiencia: [],

  // Cada proyecto: { nombre, tecnologias, descripcion, aporte, puntos: [{ es, en }], codigo: "https://...", demo: "https://..." }
  // aporte, puntos, codigo y demo son opcionales
  proyectos: [
    {
      nombre: "El Combo Completo",
      descripcion: {
        es: "Sistema web para un local de comida rápida: pedidos, cocina, caja, inventario y reportes. Hecho en equipo.",
        en: "Web system for a fast-food restaurant: orders, kitchen, checkout, inventory and reports. Built as a team.",
      },
      aporte: {
        es: "Me encargué de la seguridad, el front end y la corrección de errores a partir de los comentarios del cliente.",
        en: "I was in charge of security, the front end and fixing bugs based on the client's feedback.",
      },
      puntos: [
        { es: "Cada venta descuenta los insumos de su receta, y no se puede vender sin stock.", en: "Each sale deducts the ingredients in its recipe, and nothing can be sold without stock." },
        { es: "Cada rol entra solo a sus pantallas, y el teléfono y la dirección de los clientes se guardan cifrados.", en: "Each role can only open its own screens, and customers' phone numbers and addresses are stored encrypted." },
        { es: "Más de 200 pruebas automáticas, incluidos ataques de XSS, CSRF e inyección SQL.", en: "More than 200 automated tests, including XSS, CSRF and SQL injection attacks." },
      ],
      tecnologias: "Python, Django, JavaScript, PostgreSQL",
      codigo: "https://github.com/Patricio0811/Combo-Completo-Web",
      demo: "",
    },
    {
      nombre: { es: "Esta página", en: "This website" },
      descripcion: {
        es: "La portada es Porvenir en pixel art, dibujado con código sobre el plano real de la ciudad. El sol sigue la hora local y se puede arrastrar, y el viento y las nubes vienen del clima en vivo.",
        en: "The header is a pixel-art view of Porvenir, drawn in code from the town's real street map. The sun follows local time and can be dragged, and the wind and clouds come from live weather data.",
      },
      tecnologias: "JavaScript, Canvas, HTML, CSS",
      codigo: "https://github.com/Patricio0811/patricio0811.github.io",
    },
  ],

  formacion: [
    {
      fechas: { es: "Egreso: 2026", en: "Class of 2026" },
      puesto: { es: "Analista Programador", en: "Programming and Systems Analysis (Analista Programador)" },
      lugar: "INACAP",
      logros: [],
    },
  ],

  habilidades: [
    { grupo: "Back end", lista: "Python, Django, PostgreSQL, SQLite" },
    { grupo: "Front end", lista: "JavaScript, HTML, CSS" },
    { grupo: { es: "Seguridad y pruebas", en: "Security and testing" }, lista: { es: "Pruebas automáticas, prevención de XSS, CSRF e inyección SQL", en: "Automated testing, preventing XSS, CSRF and SQL injection" } },
    { grupo: { es: "Herramientas", en: "Tools" }, lista: "Git, GitHub Actions, Render" },
    { grupo: { es: "También conozco", en: "Also familiar with" }, lista: "React" },
    { grupo: { es: "Idiomas", en: "Languages" }, lista: { es: "Español nativo, inglés avanzado", en: "Native Spanish, advanced English" } },
  ],
};
