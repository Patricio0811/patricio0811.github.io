// ─────────────────────────────────────────────────────────────
//  TUS DATOS: este es el archivo que tienes que editar.
//  - Los textos con { es, en } se muestran según el idioma.
//  - Deja un enlace en "" o una lista en [] para ocultarla.
// ─────────────────────────────────────────────────────────────
const CV = {
  nombre: "Patricio Cáceres",
  profesion: { es: "Desarrollador web en formación", en: "Web developer in training" },
  resumen: {
    es: "Estudio Analista Programador y desarrollo aplicaciones web con Python, Django y React. Busco mi primera oportunidad como desarrollador: práctica, trainee o junior.",
    en: "I'm studying programming and systems analysis, and I build web applications with Python, Django and React. I'm looking for my first developer role: internship, trainee or junior.",
  },
  ubicacion: "Punta Arenas, Chile",

  // Esta página es pública: pon solo lo que quieras que vea cualquiera.
  email: "",      // "nombre@ejemplo.com"
  linkedin: "",   // "https://www.linkedin.com/in/..."
  github: "https://github.com/Patricio0811",

  // Cada trabajo, de más reciente a más antiguo:
  // { fechas: { es, en }, puesto: { es, en }, lugar: "Empresa", logros: [{ es, en }] }
  experiencia: [],

  // Cada proyecto: { nombre: { es, en }, descripcion: { es, en }, enlace: "https://..." }
  proyectos: [
    {
      nombre: { es: "El Combo Completo", en: "El Combo Completo" },
      descripcion: {
        es: "Sistema web para un local de comida rápida: pedidos, cocina, caja, inventario y reportes. Cada venta descuenta los insumos de su receta. Incluye roles, datos de clientes cifrados y 71 pruebas automáticas. Hecho en equipo con Django y PostgreSQL.",
        en: "Web system for a fast-food restaurant: orders, kitchen, checkout, inventory and reports. Each sale deducts the ingredients in its recipe. Includes user roles, encrypted customer data and 71 automated tests. Built as a team with Django and PostgreSQL.",
      },
      enlace: "https://github.com/Patricio0811/Combo-Completo-Web",
    },
    {
      nombre: { es: "TechStore", en: "TechStore" },
      descripcion: {
        es: "Tienda web con carrito, inicio de sesión y conversor de UF, UTM, dólar y euro con datos de mindicador.cl. Proyecto del ramo Programación Front End.",
        en: "Online store with a shopping cart, login and a converter for Chilean pesos, UF, UTM, US dollars and euros using live data from mindicador.cl. Coursework for Front End Programming.",
      },
      enlace: "",
    },
  ],

  habilidades: [
    { grupo: { es: "Lenguajes", en: "Programming" }, lista: "Python, JavaScript, HTML, CSS" },
    { grupo: { es: "Frameworks", en: "Frameworks" }, lista: "Django, React" },
    { grupo: { es: "Bases de datos", en: "Databases" }, lista: "PostgreSQL, SQLite" },
    { grupo: { es: "Herramientas", en: "Tools" }, lista: "Git, Render" },
    { grupo: { es: "Idiomas", en: "Languages" }, lista: { es: "Español nativo, inglés avanzado", en: "Native Spanish, advanced English" } },
  ],

  formacion: [
    {
      fechas: { es: "Egreso: 2026", en: "Class of 2026" },
      puesto: { es: "Analista Programador", en: "Programming and Systems Analysis (Analista Programador)" },
      lugar: "INACAP",
      logros: [],
    },
  ],
};
