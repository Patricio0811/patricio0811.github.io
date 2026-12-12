// Portada en pixel art: Porvenir y su bahía desde el Mirador Hain, el "Pozo del Amor", mirando al norte.
// El cielo depende de la posición real del sol; el pasto, el humo y el agua, del viento actual.
const Escena = (() => {
  const LAT = -53.3, LON = -70.37;
  const UTC = -3; // Magallanes usa UTC-3 todo el año
  const RAD = Math.PI / 180, MIN = 60000, DIA = 1440 * MIN;
  const API = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,wind_speed_10m,cloud_cover`;

  const estado = { minuto: null, clima: null }; // minuto null = hora actual
  const lienzo = document.getElementById("cielo");
  const c = lienzo.getContext("2d");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  const PX = 3; // tamaño de cada píxel del dibujo
  let W = 0, H = 0, visible = true, cuadro = 0, textos = null;

  // ── Hora y sol ──
  const minutoActual = () => Math.floor((((Date.now() + UTC * 60 * MIN) % DIA) + DIA) % DIA / MIN);
  const minuto = () => estado.minuto ?? minutoActual();
  const reloj = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

  function sol() {
    const ms = Date.now() + (minuto() - minutoActual()) * MIN;
    const n = ms / DIA - 10957.5; // días desde J2000
    const g = (357.528 + 0.9856003 * n) * RAD;
    const l = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
    const dec = Math.asin(Math.sin(23.439 * RAD) * Math.sin(l));
    const ar = Math.atan2(Math.cos(23.439 * RAD) * Math.sin(l), Math.cos(l));
    const h = ((18.697374558 + 24.06570982441908 * n) * 15 + LON) * RAD - ar;
    const f = LAT * RAD;
    return { altura: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)) / RAD };
  }

  // El sol cruza la portada de derecha a izquierda, de este a oeste: 00:00 en un borde, 24:00 en el otro.
  // La altura es la real; de noche lo reemplaza la luna, que es solo decorativa.
  const ORILLA = 12, ULTIMO = 1439;
  const xDe = (m) => W - ORILLA - (W - ORILLA * 2) * m / ULTIMO;
  const minutoEn = (x) => Math.round((W - ORILLA - x) / (W - ORILLA * 2) * ULTIMO);
  function posicion(altura) {
    const luna = altura < -2;
    const sube = luna ? Math.min(22, (-altura - 2) * 3 - 3) : altura < 0 ? 3 + altura * 3 : 3 + altura * 0.45;
    return { luna, sube, x: Math.round(xDe(minuto())), y: Math.round(horizonte() - sube) };
  }

  // ── Utilidades de pixel art ──
  // Todo se dibuja en un lienzo pequeño que el navegador amplía PX veces.
  const mezcla = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = (v) => `rgb(${v.map(Math.round).join(",")})`;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const azar = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const elegir = (lista, n) => lista[Math.floor(azar(n) * lista.length)];
  const viento = () => estado.clima?.viento ?? 25;
  const nubosidad = () => (estado.clima?.nubes ?? 30) / 100;
  const caja = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const lienzoNuevo = () => Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d");

  // ── Colores según la altura del sol: arriba, medio, horizonte, luz sobre la ciudad ──
  // Arriba y medio son siempre oscuros para que el texto se lea.
  const PALETA = [
    [-16, [9, 13, 28], [14, 21, 42], [26, 38, 66], [70, 82, 132]],
    [-7, [16, 23, 50], [36, 38, 76], [112, 78, 118], [104, 98, 148]],
    [-1, [26, 38, 72], [62, 54, 94], [240, 132, 92], [186, 146, 150]],
    [5, [27, 54, 88], [50, 78, 112], [250, 192, 128], [250, 212, 180]],
    [14, [24, 66, 104], [38, 88, 126], [150, 200, 220], [255, 248, 236]],
    [60, [20, 70, 114], [32, 94, 138], [146, 206, 230], [255, 255, 255]],
  ];

  function colores({ altura }) {
    let i = PALETA.findIndex((p) => p[0] > altura);
    if (i < 0) i = PALETA.length - 1;
    const b = PALETA[i], a = PALETA[Math.max(0, i - 1)];
    const t = a === b ? 0 : Math.min(1, (altura - a[0]) / (b[0] - a[0]));
    const res = [1, 2, 3, 4].map((k) => mezcla(a[k], b[k], t));
    const gris = nubosidad() * 0.5;
    return res.map((col, k) => {
      const m = (col[0] + col[1] + col[2]) / 3;
      return mezcla(col, [m * 0.94, m, m * 1.06], k === 3 ? gris * 0.3 : gris);
    });
  }

  // ── Pueblo y mirador: se genera una vez por tamaño, con sus colores de pleno día ──
  const TECHOS = ["#dfe5e6", "#c3cdd1", "#aab7bd", "#e8ebe6", "#d3dadb", "#b9c4c6", "#4d9ccb", "#3f7fb5", "#c25a52", "#a8433f", "#d98c86", "#5f8f74"].map(hex);
  const MUROS = ["#efe6d2", "#e3cf9a", "#cfdcdc", "#f3f0e8", "#e0b98f", "#b9d0bd", "#d9b04f"].map(hex);
  const horizonte = () => H - 106;
  const angosta = () => W < 260;
  const piso = () => H - (angosta() ? 27 : 17); // abajo quedan los textos
  const loma = () => H - 54; // borde del cerro del mirador
  // Orilla del pueblo: casi recta, y a la derecha la playa baja hacia el mirador
  const orilla = (x) => { const u = Math.max(0, (x / W - 0.7) / 0.3); return Math.round(horizonte() + 25 + u * u * 14 + Math.sin(x / 23) * 0.8); };
  const cresta = (x) => Math.round(horizonte() - 3 - 2.2 * Math.sin(x / 47 + 0.6) - Math.sin(x / 17) - 2 * x / W);

  // Lugares reales. u: posición a lo ancho según su dirección desde el mirador; movil: la misma en pantallas
  // angostas, algo separada; dy: base bajo el horizonte; alto: altura del dibujo, para poner la marca encima
  const LUGARES = {
    muelle: { u: 0.12, movil: 0.1, dy: 27, alto: 13 },
    plaza: { u: 0.22, movil: 0.18, dy: 22, alto: 8, ancho: 22 },
    nueva: { u: 0.5, movil: 0.445, dx: -12, dy: 15, alto: 17, ancho: 24 },
    sales: { u: 0.5, movil: 0.445, dx: 8, dy: 19, alto: 23, ancho: 15 },
    croata: { u: 0.635, movil: 0.655, dy: 22, alto: 13, ancho: 22 },
    planta: { u: 0.78, movil: 0.84, dy: 21, alto: 10, ancho: 30 },
  };
  const xEscultura = () => Math.round(W * (angosta() ? 0.34 : 0.2));
  const xLugar = (l) => Math.round(W * (angosta() ? l.movil : l.u) + (l.dx ?? 0));

  let ciudad, luces, humos;

  function casa(g, x, y, w, n) {
    const techo = elegir(TECHOS, n), muro = elegir(MUROS, n + 0.3);
    const ht = Math.max(2, Math.round(w * 0.42)), hm = Math.max(1, Math.round(w * 0.36));
    const y0 = y - hm - ht, claro = rgb(mezcla(techo, [255, 255, 255], 0.22)), oscuro = rgb(mezcla(techo, [20, 20, 45], 0.25));
    caja(g, rgb(muro), x + 1, y - hm, w - 2, hm);
    caja(g, rgb(mezcla(muro, [40, 40, 70], 0.3)), x + w - 1 - Math.round(w * 0.2), y - hm, Math.round(w * 0.2), hm);
    const cuatroAguas = azar(n + 0.6) > 0.65;
    for (let r = 0; r < ht; r++) {
      const margen = Math.round((1 - r / ht) * w * (cuatroAguas ? 0.42 : 0.1));
      caja(g, rgb(techo), x + margen, y0 + r, w - margen * 2, 1);
      if (cuatroAguas) caja(g, oscuro, x + w / 2, y0 + r, w / 2 - margen, 1);
      else if (w > 8) for (let k = margen + 2; k < w - margen; k += 3) caja(g, oscuro, x + k, y0 + r, 1, 1); // zinc acanalado
    }
    const m = Math.round(w * (cuatroAguas ? 0.42 : 0.1));
    caja(g, claro, x + m, y0, w - m * 2, 1);
    if (w > 6) caja(g, oscuro, x, y - hm, w, 1);
    if (w > 9) {
      const cx = Math.round(x + w * (0.25 + azar(n + 0.8) * 0.4));
      caja(g, "#6d4b45", cx, y0 - 2, 2, 4);
      if (azar(n + 0.9) > 0.72) humos.push([cx, y0 - 3, n]);
    } else if (azar(n + 0.9) > 0.9) {
      humos.push([Math.round(x + w / 2), y0 - 1, n]);
    }
    if (w > 7) caja(g, rgb(mezcla(techo, [40, 25, 25], 0.5)), x + w - 4, y - 2, 1, 2);
    const lado = w > 13 ? 2 : 1;
    for (let k = 2, i = 0; k < w - 2 - lado && hm > 1; k += lado + (w > 13 ? 4 : 2), i++) {
      const vx = Math.round(x + k), vy = y - hm + (hm > 4 ? 2 : 1);
      caja(g, "#3a4a62", vx, vy, lado, lado);
      if (azar(n * 3 + i) > 0.45) luces.push([vx, vy, lado]);
    }
  }

  function arbol(g, x, y, h) { // cipreses
    for (let r = 0; r < h; r++) {
      const a = Math.max(1, Math.round(Math.sin(((r + 1) / h) * 2.6) * h * 0.34));
      caja(g, "#2c5540", x - a / 2, y - h + r, a, 1);
      if (a > 2) caja(g, "#477a52", x - a / 2, y - h + r, 1, 1);
    }
  }

  // Iglesia San Francisco de Sales: blanca, con torre de techo rojo y reloj
  function iglesiaSales(g, x, y) {
    caja(g, "#f3f0e6", x - 6, y - 7, 13, 7);
    caja(g, "#f3f0e6", x - 4, y - 10, 9, 4);
    caja(g, "#cfcabd", x + 4, y - 7, 3, 7);
    [[-6, 8], [-5, 8], [-4, 11], [-3, 12], [3, 12], [4, 11], [5, 8], [6, 8]].forEach(([dx, h]) => caja(g, "#8f3b35", x + dx, y - h, 1, 1));
    caja(g, "#faf7ee", x - 2, y - 18, 5, 18);
    caja(g, "#cfcabd", x + 2, y - 18, 1, 18);
    caja(g, "#8f3b35", x - 3, y - 18, 7, 1);
    [[2, 5], [1, 3], [0, 1]].forEach(([d, w], i) => caja(g, "#b8473e", x - d, y - 19 - i, w, 1));
    caja(g, "#e9e4d4", x, y - 23, 1, 2);
    caja(g, "#7a2f2b", x - 1, y - 16, 3, 2);
    caja(g, "#40556b", x - 1, y - 13, 3, 2); // reloj
    caja(g, "#e8eef0", x, y - 13, 1, 1);
    caja(g, "#6d2d2a", x - 1, y - 4, 3, 4);
    for (const dx of [-4, 4]) { caja(g, "#6d2d2a", x + dx, y - 7, 1, 2); luces.push([x + dx, y - 7, 1]); }
    luces.push([x, y - 16, 1], [x, y - 13, 1]);
  }

  // Iglesia nueva, frente a la Plaza de Armas: techos celestes y torre gris
  function iglesiaNueva(g, x, y) {
    caja(g, "#b9b4a6", x - 10, y - 14, 4, 14);
    caja(g, "#949083", x - 7, y - 14, 1, 14);
    caja(g, "#b5483f", x - 11, y - 15, 6, 2);
    caja(g, "#b5483f", x - 10, y - 16, 4, 1);
    caja(g, "#e9e4d4", x - 8, y - 18, 1, 2);
    caja(g, "#3b4a58", x - 9, y - 12, 2, 2);
    caja(g, "#cbc5b5", x - 11, y - 3, 23, 3);
    for (let i = 0; i < 4; i++) caja(g, i ? "#46aedb" : "#7fcdec", x - 10 + i * -0.4, y - 7 + i, 21 + i * 0.8, 1);
    for (let i = 0; i < 7; i++) { // frontón, con el techo hacia la derecha
      caja(g, i % 2 ? "#2f93c4" : "#3aa0d0", x - 1 + i, y - 12 + i, 8, 1);
      caja(g, "#d6d0c0", x - 1 - i, y - 12 + i, i * 2 + 1, 1);
      caja(g, "#7fcdec", x - 1 - i, y - 12 + i, 1, 1);
      caja(g, "#7fcdec", x - 1 + i, y - 12 + i, 1, 1);
    }
    caja(g, "#d6d0c0", x - 6, y - 5, 11, 5);
    caja(g, "#5b4a3a", x - 2, y - 7, 3, 6);
    caja(g, "#e8e2d2", x - 1, y - 7, 1, 6);
    for (const dx of [5, 8]) { caja(g, "#3b4a58", x + dx, y - 2, 2, 1); luces.push([x + dx, y - 2, 1]); }
    luces.push([x - 2, y - 5, 1], [x, y - 5, 1]);
  }

  // Plaza Selk'nam: puntas rojas con franjas blancas y figuras envueltas en mantos
  function plazaSelknam(g, x, y) {
    caja(g, "#c9b67e", x - 11, y - 3, 22, 4);
    [[-4, 6], [0, 8], [4, 6]].forEach(([dx, h]) => {
      for (let j = 0; j < h; j++) { const m = Math.round((j / h) * 2); caja(g, "#c8402f", x + dx - m, y - h + j, m * 2 + 1, 1); }
      caja(g, "#ffffff", x + dx, y - h, 1, h - 1);
    });
    caja(g, "#2e2c30", x - 1, y - 3, 3, 1);
    [-10, -7, 8].forEach((dx, i) => {
      caja(g, "#8a4a38", x + dx, y - 4 + (i % 2), 2, 4);
      caja(g, "#6b3629", x + dx + 1, y - 3 + (i % 2), 1, 3);
      caja(g, "#a35b45", x + dx, y - 5 + (i % 2), 1, 1);
    });
  }

  // Parque Croata: obelisco blanco y Monumento a los Inmigrantes
  function parqueCroata(g, x, y) {
    caja(g, "#7f9a58", x - 11, y - 3, 22, 4);
    caja(g, "#c9c0a8", x - 11, y, 22, 1);
    caja(g, "#f7f5ee", x - 7, y - 11, 2, 10);
    caja(g, "#c9c6bc", x - 6, y - 10, 1, 9);
    caja(g, "#f7f5ee", x - 7, y - 12, 1, 1);
    caja(g, "#dedbd0", x - 8, y - 2, 4, 2);
    for (let j = 0; j < 4; j++) caja(g, "#b4b3ab", x + 3 - j * 0.5, y - 4 + j, 3 + j, 1);
    caja(g, "#a3a39c", x + 2, y - 9, 5, 5);
    caja(g, "#c4c4bc", x + 3, y - 10, 3, 1);
    caja(g, "#c4c4bc", x + 2, y - 9, 2, 2);
    caja(g, "#85857f", x + 2, y - 7, 5, 1);
    caja(g, "#c4c4bc", x + 4, y - 13, 1, 3);
    caja(g, "#c4c4bc", x, y - 8, 2, 1);
    caja(g, "#c4c4bc", x + 7, y - 9, 2, 1);
    for (const dx of [-2, 10]) { caja(g, "#3d444e", x + dx, y - 6, 1, 6); caja(g, "#f4f1e2", x + dx, y - 7, 1, 1); luces.push([x + dx, y - 7, 1]); }
  }

  // Planta Nova Austral: galpones blancos de techo azul
  function planta(g, x, y) {
    [[-14, 16, 0, 7], [3, 12, 1, 5]].forEach(([dx, w, dy, h]) => {
      const b = y + dy;
      caja(g, "#eef1f0", x + dx, b - h, w, h);
      for (let k = 2; k < w; k += 3) caja(g, "#d3dada", x + dx + k, b - h, 1, h);
      caja(g, "#2a64a8", x + dx - 1, b - h - 1, w + 2, 2);
      caja(g, "#4c8bcc", x + dx, b - h - 2, w, 1);
      caja(g, "#4f606e", x + dx + 2, b - 3, 3, 3);
      caja(g, "#4f606e", x + dx + w - 5, b - 3, 3, 3);
      luces.push([x + dx + 1, b - h + 2, 1], [x + dx + w - 2, b - h + 2, 1]);
    });
  }

  // Muelle de pilotes con lanchas de pesca
  function muelle(g, x, y) {
    caja(g, "#8b7358", x - 9, y - 3, 15, 1);
    caja(g, "#5f4c3b", x - 9, y - 2, 15, 1);
    for (let k = 0; k < 15; k += 2) caja(g, "#3d3129", x - 9 + k, y - 1, 1, 4);
    caja(g, "#4a4038", x - 6, y - 10, 1, 7); // grúa
    caja(g, "#4a4038", x - 6, y - 10, 4, 1);
    [[4, 2, 13], [-4, 6, 11]].forEach(([dx, dy, w], i) => {
      const b = y + dy;
      caja(g, "#1f6aa5", x + dx, b - 1, w, 2);
      caja(g, "#3b8ac6", x + dx - 1, b - 2, w + 2, 1);
      caja(g, "#b8483c", x + dx + 1, b + 1, w - 2, 1);
      caja(g, "#f3f1ea", x + dx + w - 6, b - 6, 4, 4);
      caja(g, "#33455a", x + dx + w - 5, b - 5, 2, 1);
      caja(g, "#d98a3a", x + dx + 2, b - 4, 3, 2);
      caja(g, "#57483c", x + dx + w - 8, b - 10, 1, 8);
      luces.push([x + dx + w - 5, b - 5, 1 + i % 1]);
    });
  }

  // Escultura selk'nam del mirador: gorro tejido, pintura blanca, faldón de piel y arco, tallada en madera
  const FIGURA = [
    "k", "kcC", "kcC", "kckcC", "kcckC", "kckccCC", "kcckccC", "CkccCcC", "lsssd", "lbsbd", "lwdwd", "lwswd", "lsCsd", "ssd", "lsd",
    "llsssssdd", "llwsswsswdd", "lsdwsswsswdsd", "lsdwlswslwdsd", "lsdwsdwdswdsd", "lsdwsswsswdsd", "ls.wlswswd.sd", "ls.wsswswd.sd", "ls.wsdwsWd.sd", "ls.wsswswd.sd",
    "ls.fFffFfF.sd", "lsfFffFffFfsd", "lsFffFffFfFsd", "sdffFfFffFfdd", "ffFffFffFfF", "FfFffFfFffF", "fFfFffFfFfF", "F.fF.Ff.F",
    "lssd.lssd", "lssd.lssd", "lsd...lsd", "lsd...lsd", "ldd...ldd", "lsd...lsd", "lsd...lsd", "lsd...lsd", "lsd...lsd", "llssd.llssd",
  ];
  const MADERA = { c: "#8a6a48", C: "#5d452e", k: "#b08d62", l: "#e0a055", s: "#c27a36", d: "#8c5124", w: "#fbf3e2", W: "#fbf3e2", f: "#9c7850", F: "#6b4e33", b: "#3a2416" };
  function escultura(g, x, y) {
    const alto = FIGURA.length;
    caja(g, "#a85a2a", x - 8, y - 8, 17, 8);
    caja(g, "#d08044", x - 8, y - 8, 17, 1);
    caja(g, "#7a3d1c", x + 5, y - 7, 4, 7);
    for (const j of [5, 3]) caja(g, "#8c4822", x - 8, y - j, 13, 1);
    FIGURA.forEach((fila, j) => [...fila].forEach((k, i) => { if (MADERA[k]) caja(g, MADERA[k], x - Math.floor(fila.length / 2) + i, y - 8 - alto + j, 1, 1); }));
    caja(g, "#54371f", x + 7, y - 8 - 20, 1, 20); // arco
    caja(g, "#3a2416", x + 8, y - 8 - 17, 1, 14);
  }

  function panel(g, x, y) { // letrero que explica la ceremonia del Hain
    caja(g, "#b23a3a", x, y - 14, 19, 8);
    caja(g, "#dfe9e6", x + 1, y - 13, 17, 6);
    caja(g, "#6f8f96", x + 2, y - 12, 5, 4);
    for (let j = 0; j < 4; j += 2) caja(g, "#8d9a9a", x + 9, y - 12 + j, 8 - j, 1);
    caja(g, "#8c2b2e", x + 2, y - 6, 2, 6);
    caja(g, "#8c2b2e", x + 15, y - 6, 2, 6);
  }

  // Poste de acero con el nombre del mirador, que se lee de abajo hacia arriba
  const LETRAS = { M: "101111111101101", I: "111010010010111", R: "110101110101101", A: "010101111101101", D: "110101101101110", O: "111101101101111", H: "101101111101101", N: "110101101101101" };
  function poste(g, x, y) {
    caja(g, "#b5622d", x, y - 56, 9, 56);
    caja(g, "#8a441d", x + 7, y - 56, 2, 56);
    caja(g, "#d07b3f", x, y - 56, 9, 1);
    [..."MIRADOR HAIN"].forEach((l, n) => [...(LETRAS[l] ?? "")].forEach((v, i) => {
      if (v === "1") caja(g, "#f6f1e6", x + 1 + Math.floor(i / 3), y - 6 - n * 4 - (i % 3), 1, 1);
    }));
  }

  function farol(g, x, y, h) { // con panel solar
    caja(g, "#aeb6bb", x, y - h, 1, h);
    caja(g, "#d5dadc", x - 1, y - h + 14, 3, 5);
    caja(g, "#aeb6bb", x - 7, y - h + 5, 7, 1);
    caja(g, "#e6eaeb", x - 8, y - h + 5, 4, 1);
    luces.push([x - 8, y - h + 6, 2]);
    for (let r = 0; r < 4; r++) {
      caja(g, "#3a4a66", x - 5 + r * 0.5, y - h - 3 + r, 11 - r, 1);
      caja(g, "#8ea0b5", x, y - h - 3 + r, 1, 1);
    }
  }

  function construir() {
    const g = ciudad = lienzoNuevo(), hz = horizonte(), cosas = [];
    luces = []; humos = [];
    for (let x = 0; x < W; x++) { // la pampa baja hasta la orilla
      const a = cresta(x), b = orilla(x);
      caja(g, "#b3a273", x, a, 1, b - a);
      caja(g, "#c4b488", x, a, 1, 1);
      for (let y = a + 1; y < b; y++) if (azar(x * 3.1 + y * 17) > 0.78) caja(g, azar(x + y * 5) > 0.5 ? "#8f8a58" : "#c2b07c", x, y, 1, 1);
      caja(g, "#7d6c50", x, b - 2, 1, 1);
      caja(g, "#5e5344", x, b - 1, 1, x > W * 0.7 ? 2 : 1); // arena oscura
    }
    for (const [u, cae] of [[0.33, 9], [0.57, -7], [0.71, 6]]) for (let y = hz; y < hz + 24; y++) { // calles que bajan a la bahía
      const q = (y - hz) / 24, m = 1 + Math.round(q * 2);
      caja(g, "#a29c8d", W * u + cae * q, y, m, 1);
    }
    for (let x = 0; x < W; x++) caja(g, "#8d8a84", x, orilla(x) - 4, 1, 1); // costanera
    const ex = Math.round(W * 0.56); // estanque de agua en lo alto
    caja(g, "#f2f3ef", ex, cresta(ex) - 6, 4, 7);
    caja(g, "#c3c9c9", ex + 3, cresta(ex) - 6, 1, 7);
    caja(g, "#9aa3a5", ex, cresta(ex) - 6, 4, 1);

    const sitios = Object.values(LUGARES).filter((l) => l.ancho).map((l) => [xLugar(l) - l.ancho / 2, xLugar(l) + l.ancho / 2, hz + l.dy]);
    for (let fila = 0; fila < 5; fila++) {
      for (let x = -4, i = 0; x < W; i++) {
        const n = fila * 211 + i * 3.7, w = Math.round(5 + fila * 0.9 + azar(n) * 2), u = x / W;
        const y = Math.round(hz + 2 + fila * 4.4 + (azar(n + 5) - 0.5) * 1.6), px = Math.round(x);
        const lleno = u < 0.06 ? 0.45 : u < 0.72 ? 0.9 : u < 0.9 ? 0.5 : 0.25; // el pueblo se ralea en los bordes
        const tapa = sitios.some(([a, b, base]) => px < b && px + w > a && y > base - 5); // nada delante de los lugares
        if (!tapa && azar(n + 9) < lleno) {
          if (azar(n + 2) < 0.12) cosas.push([y, () => arbol(g, px + 3, y, 6 + Math.round(azar(n) * 3))]);
          else cosas.push([y, () => casa(g, px, y, w, n)]);
        }
        x += w + Math.round(azar(n + 7) * 2);
      }
    }
    const dibujos = { plaza: plazaSelknam, nueva: iglesiaNueva, sales: iglesiaSales, croata: parqueCroata, planta };
    for (const [id, f] of Object.entries(dibujos)) cosas.push([hz + LUGARES[id].dy, () => f(g, xLugar(LUGARES[id]), hz + LUGARES[id].dy)]);
    cosas.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
    for (let x = 5; x < W; x += 13) { // faroles y autos de la costanera
      const y = orilla(x) - 4;
      caja(g, "#5a5f66", x, y - 3, 1, 3);
      luces.push([x, y - 4, 1]);
      if (azar(x) > 0.75) { caja(g, elegir(TECHOS, x + 2), x + 4, y - 1, 3, 1); caja(g, "#33405a", x + 5, y - 2, 1, 1); }
    }
    muelle(g, xLugar(LUGARES.muelle), hz + LUGARES.muelle.dy);
    for (let i = 0; i < 4; i++) { // flamencos en la orilla
      const x = Math.round(W * 0.83 + i * 4 + azar(i) * 2), y = orilla(x) + 3;
      caja(g, "#f08fa0", x, y - 2, 2, 1);
      caja(g, "#f5b3bd", x + (i % 2 ? 2 : -1), y - 3, 1, 1);
      caja(g, "#b56472", x, y - 1, 1, 1);
    }

    // Cerro del mirador: pasto seco, farol, escultura y baranda roja
    const p = piso(), k = loma(), chico = angosta();
    for (let x = 0; x < W; x++) {
      const a = k + Math.round(1.2 * Math.sin(x / 29) + 0.8 * Math.sin(x / 11));
      caja(g, "#8f8253", x, a, 1, H - a);
      caja(g, "#a89a66", x, a, 1, 1);
      for (let y = a + 1; y < p; y++) { const q = azar(x * 7.3 + y * 31); if (q > 0.72) caja(g, q > 0.9 ? "#6f7346" : q > 0.82 ? "#b3a46c" : "#7d7048", x, y, 1, 1); }
    }
    farol(g, Math.round(W * 0.66), p - 2, chico ? 38 : 46);
    const alto = chico ? 13 : 15;
    for (let y = p - 4; y < p; y++) caja(g, y % 2 ? "#93372b" : "#7a2b23", 0, y, W, 1); // tablas
    for (let x = 3; x < W; x += 8) {
      caja(g, "#b23f2e", x, p - alto, 1, alto - 2);
      caja(g, "#7a2820", x + 1, p - alto, 1, alto - 2);
    }
    caja(g, "#c9503b", 0, p - alto - 1, W, 1);
    caja(g, "#a3382a", 0, p - alto, W, 1);
    caja(g, "#6f231d", 0, p - alto + 1, W, 1);
    if (!chico) panel(g, xEscultura() + 16, p);
    escultura(g, xEscultura(), p);
    poste(g, Math.round(W * (chico ? 0.86 : 0.9)), p - 1);
  }

  // ── Cielo con tramado y bahía (solo se rehace si cambia la luz) ──
  let fondo, tenida, clave = "", sitioNubes = [];

  function pintarFondo(s, [arriba, medio, hor, luz]) {
    const g = fondo = lienzoNuevo(), hz = horizonte(), corte = hz - 40;
    const img = g.createImageData(W, hz);
    const tonos = [];
    for (let i = 0; i <= 8; i++) tonos.push(mezcla(arriba, medio, i / 8));
    for (let i = 1; i <= 7; i++) tonos.push(mezcla(medio, hor, i / 7));
    for (let y = 0; y < hz; y++) {
      const v = y < corte ? (y / corte) * 8 : 8 + ((y - corte) / (hz - corte)) * 7;
      for (let x = 0; x < W; x++) {
        const col = tonos[Math.min(15, Math.floor(v + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16))];
        img.data.set([col[0], col[1], col[2], 255], (y * W + x) * 4);
      }
    }
    g.putImageData(img, 0, 0);

    const noche = Math.max(0, Math.min(1, (-s.altura - 5) / 9)) * (1 - nubosidad() * 0.8);
    const r = document.querySelector(".resumen").getBoundingClientRect(); // sin estrellas detrás del texto
    for (let i = 0; i < W / 3 && noche > 0; i++) {
      const ex = azar(i) * W, ey = azar(i + 300) * (hz - 6);
      if (ex > r.left / PX - 4 && ex < r.right / PX + 8 && ey < hz - 34) continue;
      g.globalAlpha = noche * (0.25 + 0.6 * azar(i + 500));
      caja(g, "#dfe8ff", ex, ey, 1, 1);
    }
    g.globalAlpha = 1;

    const { luna, sube, x: sx, y: sy } = posicion(s.altura);
    for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) {
      const d = Math.hypot(dx, dy);
      if (sy + dy >= hz) continue;
      if (luna) { if (d < 5.4 && Math.hypot(dx - 2.5, dy + 1.5) >= 4.4) caja(g, "#eef2ff", sx + dx, sy + dy, 1, 1); }
      else if (d < 5.4) caja(g, "#fff3c9", sx + dx, sy + dy, 1, 1);
      else if (d < 10 && BAYER[((dy + 12) % 4) * 4 + ((dx + 12) % 4)] / 16 < (10 - d) / 7) caja(g, "#ffdf9a", sx + dx, sy + dy, 1, 1);
    }

    for (let x = Math.round(W * 0.5); x < W; x++) { // cordón Baquedano, a lo lejos
      const alto = Math.round(Math.min(1, (x / W - 0.5) * 5) * (4 + 1.5 * Math.sin(x / 19) + Math.sin(x / 7) * 0.6));
      caja(g, rgb(mezcla(medio, hor, 0.45)), x, cresta(x) - alto, 1, alto);
    }
    const mar = mezcla(mezcla(medio, hor, 0.3), [34, 92, 128].map((v, i) => v * luz[i] / 255), 0.55);
    const agua = hz + 23, fondoAgua = loma() + 3;
    for (let y = hz; y < fondoAgua; y++) caja(g, rgb(mezcla(mezcla(mar, hor, 0.4), mar, Math.max(0, Math.min(1, (y - agua) / 16)))), 0, y, W, 1);
    // El reflejo crece desde la otra orilla a medida que el sol baja, y se apaga cuando se esconde
    const tope = (v) => Math.max(0, Math.min(1, v));
    const bajo = luna ? 0.65 : tope((45 - s.altura) / 42);
    const fuerza = bajo * bajo * (3 - 2 * bajo) * tope((sube + 3) / (luna ? 14 : 5));
    for (let y = agua; y < fondoAgua; y++) {
      const fila = y - agua, a = 2 + fila * 0.35;
      g.globalAlpha = 0.75 * fuerza * tope((fuerza * 32 - fila) / 8);
      for (let i = 0; i < 4; i++) caja(g, luna ? "#c8d4f0" : "#ffe0a0", sx + (azar(y * 9 + i) - 0.5) * a * 2, y, 2, 1);
    }
    g.globalAlpha = 1;

    // La luz del momento tiñe el pueblo y el mirador
    tenida = lienzoNuevo();
    tenida.drawImage(ciudad.canvas, 0, 0);
    tenida.globalCompositeOperation = "multiply";
    caja(tenida, rgb(luz), 0, 0, W, H);
    tenida.globalCompositeOperation = "destination-in";
    tenida.drawImage(ciudad.canvas, 0, 0);
    tenida.globalCompositeOperation = "source-over";

    const prendidas = Math.max(0, Math.min(1, (3 - s.altura) / 8));
    luces.forEach(([x, y, l], i) => { if (azar(i + 33) < prendidas) caja(tenida, i % 5 ? "#ffd27a" : "#fff0c4", x, y, l, l); });

    sitioNubes = [];
    for (let i = 0; i < nubosidad() * W / 26; i++) sitioNubes.push([azar(i + 700) * (W + 60), hz - 13 - azar(i + 740) * 20, 14 + azar(i + 780) * 24]);
  }

  // ── Lo que se mueve ──
  function barco(x, y, largo, casco, luz, noche) {
    const l = (h) => rgb(hex(h).map((v, i) => v * luz[i] / 255));
    caja(c, l(casco), x, y - 2, largo, 2);
    caja(c, l(casco), x - 1, y - 3, 2, 1);
    caja(c, l(casco), x + largo - 1, y - 3, 2, 1);
    caja(c, l("#f1eee4"), x + largo * 0.15, y - 5, largo * 0.3, 3);
    caja(c, l("#d9a441"), x + largo * 0.25, y - 7, 1, 2);
    if (noche) { caja(c, "#ffd27a", x + largo * 0.2, y - 4, 1, 1); caja(c, "#ffd27a", x + largo * 0.36, y - 4, 1, 1); }
  }

  function dibujar(ms) {
    if (!W) return;
    const s = sol(), cols = colores(s), luz = cols[3], noche = s.altura < 0;
    const t = ms / 1000, f = Math.min(viento() / 60, 1), hz = horizonte();
    const nueva = `${W},${H},${minuto()},${nubosidad()}`;
    if (nueva !== clave) { pintarFondo(s, cols); clave = nueva; }
    c.drawImage(fondo.canvas, 0, 0);

    const nube = mezcla(cols[2], luz, 0.3);
    c.globalAlpha = 0.75;
    sitioNubes.forEach(([x, y, w]) => {
      const nx = (x + t * (0.3 + f * 2)) % (W + 60) - 50;
      caja(c, rgb(mezcla(nube, cols[1], 0.25)), nx, y + 2, w, 2);
      caja(c, rgb(nube), nx + w * 0.12, y, w * 0.6, 2);
      caja(c, rgb(nube), nx + w * 0.28, y - 1, w * 0.28, 1);
    });
    c.globalAlpha = 0.3 + f * 0.3;
    for (let i = 0; i < W / 7; i++) if (Math.sin(t * (0.8 + f * 2) + i * 2.4) > 0.1) {
      caja(c, rgb(mezcla(cols[2], [255, 255, 255], 0.3)), azar(i + 40) * W, hz + 28 + azar(i + 80) * 22, 2 + azar(i) * 3, 1);
    }
    for (let k = 0; k < 4; k++) { // oleaje que llega a la playa de la derecha
      const v = (t * 0.08 + k / 4) % 1;
      c.globalAlpha = Math.sin(v * Math.PI) * 0.6;
      for (let x = Math.round(W * (0.66 + 0.05 * azar(k))); x < W; x++) if (azar(x + k * 90) > 0.2) caja(c, rgb(mezcla(luz, cols[2], 0.35)), x, orilla(x) + 1 + (1 - v) * 10, 1, 1);
    }
    c.globalAlpha = 1;

    barco(W * (0.42 + 0.12 * Math.sin(t / 45)), hz + 41, 15, "#c2493d", luz, noche);
    barco(W * 0.6, hz + 35 + Math.sin(t * 0.9 + 2) * 0.6, 9, "#d9772f", luz, noche);
    c.drawImage(tenida.canvas, 0, 0);

    humos.forEach(([x, y, n]) => {
      for (let k = 0; k < 6; k++) {
        const v = (t * 0.55 + k / 6 + azar(n)) % 1;
        c.globalAlpha = (1 - v) * 0.5;
        caja(c, rgb([226, 228, 232].map((q, i) => q * luz[i] / 255)), x + v * (2 + f * 14), y - v * (9 - f * 5), 1 + v, 1 + v);
      }
    });
    c.globalAlpha = 1;

    // Coirones: se inclinan con el viento, detrás de la baranda
    const pasto = ["#d8bd72", "#c2a55c", "#e6cf8c"].map((h) => rgb(hex(h).map((v, i) => v * luz[i] / 255)));
    const base = piso() - (angosta() ? 15 : 17);
    for (let i = 0; i < W / 10; i++) {
      const x = i * 10 + azar(i + 60) * 8, u = x / W;
      if (Math.abs(x - xEscultura()) < 13 || u > (angosta() ? 0.82 : 0.885) && u < 0.95) continue;
      const y = base - azar(i + 90) * (base - loma() - 6), alto = 4 + azar(i + 120) * 3;
      const viene = f * 4 + Math.sin(t * (1.5 + f * 6) - x / 14) * (0.4 + f * 1.4);
      for (let b = -2; b <= 2; b++) for (let k = 0; k < alto - Math.abs(b) * 0.7; k++) {
        const q = k / alto;
        caja(c, pasto[(b + 2 + i) % 3], x + b * (0.4 + q * 0.8) + viene * q * q, y - k, 1, 1);
      }
    }
    caja(c, "#0f1519", 0, piso(), W, H - piso()); // abajo se funde con el fondo de la página
  }

  // 12 cuadros por segundo: se ve más pixel art y gasta menos batería
  let ultimo = 0;
  function ciclo(ms) {
    if (ms - ultimo > 80 || agarre !== null || quieto.matches || !visible) { dibujar(quieto.matches ? 0 : ms); ultimo = ms; }
    cuadro = visible && !quieto.matches ? requestAnimationFrame(ciclo) : 0;
  }
  const refrescar = () => { if (!cuadro) cuadro = requestAnimationFrame(ciclo); };

  function medir() {
    const p = document.querySelector(".portada");
    if (!p) return;
    const w = Math.ceil(document.documentElement.clientWidth / PX), h = Math.ceil((p.getBoundingClientRect().bottom + scrollY) / PX);
    if (w === W && h === H) return;
    W = lienzo.width = w;
    H = lienzo.height = h;
    lienzo.style.width = `${w * PX}px`;
    lienzo.style.height = `${h * PX}px`;
    construir();
    ubicar();
    dibujar(quieto.matches ? 0 : performance.now());
  }

  // ── Textos y sol arrastrable (se conservan al cambiar de idioma) ──
  const crear = (tag, props) => Object.assign(document.createElement(tag), props);
  const tiempo = crear("p", { className: "tiempo" });
  const control = crear("div", { className: "control-hora" });
  const marcas = crear("div", { className: "marcas" });
  const botones = [...Object.keys(LUGARES), "escultura"].map((id) => {
    const b = crear("button", { type: "button", className: "marca" });
    b.append(crear("span", {}));
    marcas.append(b);
    return [id, b];
  });

  const ayuda = crear("span", {});
  const ahora = crear("button", { type: "button" });
  const fuente = crear("a", { href: "https://open-meteo.com/", className: "fuente" });
  control.append(ayuda, ahora, fuente);
  ahora.addEventListener("click", () => { mover(null); astro.focus(); });

  // El sol está dibujado en el lienzo; este elemento invisible va encima y recibe el arrastre y el teclado
  const astro = crear("div", { className: "astro", tabIndex: 0 });
  Object.entries({ role: "slider", "aria-valuemin": 0, "aria-valuemax": ULTIMO }).forEach(([k, v]) => astro.setAttribute(k, v));
  let agarre = null; // distancia entre el puntero y el centro del sol mientras se arrastra

  function mover(m) {
    estado.minuto = m === null ? null : Math.max(0, Math.min(ULTIMO, m));
    actualizar();
  }
  function ubicar() {
    const p = document.querySelector(".portada");
    if (!W || !p) return;
    const { x, y } = posicion(sol().altura);
    botones.forEach(([id, b]) => {
      const l = LUGARES[id], bx = l ? xLugar(l) : xEscultura(), by = l ? horizonte() + l.dy - l.alto : piso() - FIGURA.length - 8;
      b.style.left = `${(bx + 0.5) * PX - p.offsetLeft}px`;
      b.style.top = `${(by - 3) * PX - p.offsetTop}px`;
      b.dataset.lado = bx < W * 0.3 ? "izq" : bx > W * 0.7 ? "der" : ""; // la etiqueta no se sale de la pantalla
    });
    astro.style.left = `${(x + 0.5) * PX - p.offsetLeft}px`;
    astro.style.top = `${(Math.min(y, horizonte() - 4) + 0.5) * PX - p.offsetTop}px`;
  }

  astro.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    agarre = e.pageX / PX - xDe(minuto());
    astro.setPointerCapture(e.pointerId);
    astro.classList.add("agarrado");
  });
  astro.addEventListener("pointermove", (e) => { if (agarre !== null) mover(minutoEn(e.pageX / PX - agarre)); });
  astro.addEventListener("lostpointercapture", () => { agarre = null; astro.classList.remove("agarrado"); });
  // Las flechas siguen al sol en pantalla: hacia la izquierda avanza el día
  const TECLAS = { ArrowLeft: 10, ArrowUp: 10, ArrowRight: -10, ArrowDown: -10, PageUp: 60, PageDown: -60, Home: -ULTIMO, End: ULTIMO };
  astro.addEventListener("keydown", (e) => {
    if (!TECLAS[e.key] || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    mover(minuto() + TECLAS[e.key]);
  });

  function actualizar() {
    if (!textos) return;
    const k = estado.clima, m = minuto();
    tiempo.textContent = textos.tiempo(reloj(minutoActual()), k && Math.round(k.temp), k && Math.round(k.viento));
    ayuda.textContent = sol().altura < -2 ? textos.luna : textos.sol;
    botones.forEach(([id, b]) => { b.firstChild.textContent = textos.lugares[id]; });
    ahora.textContent = textos.ahora;
    ahora.hidden = estado.minuto === null;
    fuente.textContent = textos.fuente;
    fuente.hidden = !k;
    astro.setAttribute("aria-label", textos.hora);
    astro.setAttribute("aria-valuenow", m);
    astro.setAttribute("aria-valuetext", reloj(m));
    ubicar();
    refrescar();
  }

  async function pedirClima() {
    try {
      const r = await fetch(API, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return;
      const { current: a } = await r.json();
      estado.clima = { temp: a.temperature_2m, viento: a.wind_speed_10m, nubes: a.cloud_cover };
      actualizar();
    } catch { /* Sin datos del tiempo se muestra solo la hora */ }
  }

  function iniciar() {
    new ResizeObserver(medir).observe(document.body);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) refrescar(); }).observe(lienzo);
    quieto.addEventListener("change", refrescar);
    setInterval(actualizar, MIN);
    setInterval(pedirClima, 15 * MIN);
    pedirClima();
  }

  return {
    estado, tiempo, control, astro, marcas, iniciar, actualizar,
    traducir(t) { textos = t; actualizar(); medir(); },
  };
})();
