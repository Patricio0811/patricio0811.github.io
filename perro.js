// Nanai, el perro del mirador: negro, de orejas grandes y caídas, hocico canoso y una mancha blanca en el pecho.
// Sigue al cursor o al dedo, se sienta al llegar y de noche duerme en su casita; una caricia lo despierta.
// También es el pastor del juego de las ovejas (ovejas.js), que usa solo pintar().
const Perro = (() => {
  // N pelaje, G brillo del pelo, X patas del otro lado, M canas, B blanco, O ojo, K nariz, L lengua. Todos miran a la derecha.
  const TONOS = { N: "#22232b", G: "#4d566b", X: "#14151a", M: "#a8a6a6", B: "#f4f1ea", O: "#b87a45", K: "#08080b", L: "#e0707a" };
  const DE_NOCHE = { ...TONOS, N: "#454a5e", G: "#858da6", X: "#343849", M: "#cfcdd0", K: "#14151c" }; // más claro, para que se distinga en la oscuridad
  const CABEZA = [
    "....NNNN....",
    "..GGGNNNN...",
    ".GNNGNNBON..",
    "GNNNGNNNNNN.",
    "NNNNGNNNNNNK",
    "NNNNNNNMMMMM",
    "NNN..NNNMMM.",
    ".N....NNN...",
  ];
  const OREJA_ARRIBA = [ // cuando algo le llama la atención
    "GN..........",
    "GNN.........",
    "GNNN........",
    ".GNNNNNN....",
    "..GNNNNNN...",
    "..NNNNNBON..",
    "..NNNNNNNNN.",
    "..NNNNNNNNNK",
    "..NNNNNMMMMM",
    "...NNNNNMMM.",
    "......NNN...",
  ];
  const DE_PIE = [
    "..NGGGGGNNNNNNN..",
    ".NNGGGGGGGNNNNNN.",
    "NNNNNNNNNNNNNNNBB",
    "NNNNNNNNNNNNNNNBB",
    "NNNNN.NNNNNNNNNB.",
    ".NNN....NNNNNNN..",
  ];
  const SENTADO = [
    ".....NNNNNN..",
    "....NNNNNNNB.",
    "...GGNNNNNBB.",
    "..GGNNNNNNBB.",
    ".NGNNNNNNNNN.",
    ".NNNNNNNNNNN.",
    "NNNNNNNNN.NN.",
    "NNNNNNNNN.NN.",
    ".NNNNNNMM.NMM",
  ];
  const DORMIDO = [
    ".....GGGGGG...........",
    "...GGNNNNNNGG..GG.....",
    "..GNNNNNNNNNNGGNNNG...",
    ".GNNNGGGNNNNNGNNNNNG..",
    ".GNNGNNNNNNNNGNNNGMNN.",
    "GNNNNNNNNNNNNGNNNGNNNN",
    "GNNNNNNNNNNNNNNNNNMMMK",
    "NNNNNNNNNNNNNNNNNNMMMM",
    ".NNGGGGGGNNNNNNNMMNN..",
  ];
  const PASOS = [[[1, 0], [4, 0], [11, 0], [14, 0]], [[-1, 0], [5, 1], [9, 1], [16, 0]], [[1, 1], [4, 0], [11, 0], [13, 1]], [[4, 0], [1, 1], [14, 1], [11, 0]]]; // [x, cuánto la levanta]; el primero es quieto
  const CORAZON = [".L.L.", "LLLLL", ".LLL.", "..L.."], ZETA = ["BBBB", "..B.", ".B..", "BBBB"];

  // punto(color, x, y, ancho, alto, brilla) pinta en el lienzo; suelo es la fila donde apoya las patas
  function pintar(punto, { x, suelo, lado = 1, pose = "sentado", t = 0, recorrido = 0, noche = false, alegria = 0.4 }) {
    const cx = Math.round(x), tonos = noche ? DE_NOCHE : TONOS;
    const pon = (color, dx, dy, w = 1, h = 1) => punto(tonos[color], lado > 0 ? cx + dx : cx - dx - w + 1, suelo + dy, w, h);
    const mapa = (filas, dx, dy) => filas.forEach((fila, j) => [...fila].forEach((v, i) => { if (tonos[v]) pon(v, dx + i, dy + j); }));
    const dibujo = (filas, color, px, py) => filas.forEach((fila, j) => [...fila].forEach((v, i) => { if (v !== ".") punto(color, px + i, py + j, 1, 1, true); }));
    const cola = (puntos) => puntos.forEach(([dx, dy, n], i) => { pon("N", dx, dy, n, n); if (i) pon("G", dx, dy, 1, 1); }); // esponjosa
    const cabeza = (dx, dy, atento) => atento ? mapa(OREJA_ARRIBA, dx, dy - 3) : mapa(CABEZA, dx, dy);

    if (pose === "dormido") {
      mapa(DORMIDO, -11, -9);
      if (Math.sin(t * 1.6) > 0.3) pon("G", -6, -10, 6); // el lomo sube y baja
      for (let k = 0; k < 2; k++) {
        const v = (t * 0.35 + k / 2) % 1;
        if (v < 0.85) dibujo(ZETA, "#e6ecff", cx + lado * 9 + Math.round(v * 7), suelo - 14 - Math.round(v * 12));
      }
      return;
    }
    const parpadeo = t % 3.7 < 0.16;
    if (pose === "sentado") {
      const mueve = Math.sin(t * 5) > 0 && t % 6 < 3 ? 1 : 0;
      cola([[-9, -3, 3], [-11, -4 - mueve, 3], [-12, -6 - mueve * 2, 3]]);
      mapa(SENTADO, -7, -9);
      cabeza(-3, -15, t % 9 > 7.2);
      if (parpadeo) pon("N", 4, -13, 2);
      return;
    }
    const contento = pose === "feliz", n = contento ? 0 : 1 + Math.floor(recorrido / 5) % 3;
    const salto = contento ? Math.round(Math.abs(Math.sin(t * 9)) * 3) : n === 2 ? 1 : 0, y = -salto;
    const agita = Math.round(Math.sin(t * (contento ? 22 : 9)) * 1.4);
    cola([[-11, -10 + y, 3], [-13, -12 + y, 3], [-14 + agita, -14 + y, 3], [-12 + agita, -15 + y, 2]]);
    PASOS[n].forEach(([dx, sube], i) => { // las patas del otro lado van en sombra
      const color = i === 1 || i === 2 ? "X" : "N", alza = contento ? salto : sube;
      pon(color, dx - 9, -4 - alza, 2, 4);
      if (color === "N") pon("M", dx - 8, -1 - alza);
    });
    mapa(DE_PIE, -10, -9 + y);
    cabeza(3, -15 + y, contento);
    if (contento) {
      pon("L", 12, -8 + y);
      for (let k = 0; k < 2; k++) dibujo(CORAZON, "#ff6b7d", cx - 10 + k * 14, suelo - 22 - Math.round(alegria * 12) - k * 4);
    } else if (parpadeo) pon("N", 10, -13 + y, 2);
  }

  // ── El que vive en la portada ──
  let x = null, meta = 0, lado = 1, anda = false, pose = "sentado", antes = 0, recorrido = 0, deNoche = false, conSueno = false;
  let despierto = 0, feliz = 0; // hasta qué momento
  const ahora = () => performance.now();

  function seguir(a) {
    if (conSueno) return; // va a acostarse o ya duerme
    meta = a;
    despierto = ahora() + 8000;
  }
  function acariciar() {
    feliz = ahora() + 1600;
    despierto = ahora() + 10000;
    meta = x;
  }
  function avanzar({ min, max, casa, noche, quieto }) {
    const ms = ahora(), dt = Math.min(0.15, (ms - antes) / 1000);
    antes = ms; deNoche = noche;
    if (x === null) meta = x = noche ? casa : min + (max - min) * 0.45;
    conSueno = noche && ms > despierto;
    if (conSueno) { meta = casa; if (quieto) x = casa; }
    x = Math.max(min, Math.min(max, x));
    const falta = Math.max(min, Math.min(max, meta)) - x, lejos = Math.abs(falta);
    anda = !quieto && ms > feliz && lejos > (anda || conSueno ? 1 : 12);
    if (anda) {
      const paso = Math.min(lejos, (lejos > 70 ? 110 : 50) * dt);
      lado = Math.sign(falta);
      x += lado * paso;
      recorrido += paso;
    }
    if (conSueno && !anda) lado = 1; // asoma la cabeza por la puerta
    pose = anda ? "camina" : ms < feliz ? "feliz" : conSueno ? "dormido" : "sentado";
  }
  const dibujar = (punto, suelo, quieto) => pintar(punto, {
    x, suelo, lado, pose, recorrido, noche: deNoche,
    t: quieto ? 0.5 : ahora() / 1000, alegria: quieto ? 0.4 : 1 - (feliz - ahora()) / 1600,
  });

  return { seguir, acariciar, avanzar, dibujar, pintar, get x() { return x; }, get pose() { return pose; } };
})();
