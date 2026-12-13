// Portada en pixel art: Porvenir y su bahía desde lo alto del Mirador Hain, el "Pozo del Amor", mirando al norte.
// Las calles, la orilla y los lugares salen del plano real (mapa.js), visto en perspectiva desde arriba.
// El cielo depende de la posición real del sol; el pasto, el humo, las nubes y el agua, del viento actual.
const Escena = (() => {
  const LAT = -53.3, LON = -70.37;
  const UTC = -3; // Magallanes usa UTC-3 todo el año
  const RAD = Math.PI / 180, MIN = 60000, DIA = 1440 * MIN;
  const API = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,wind_speed_10m,cloud_cover`;

  const estado = { minuto: null, clima: null, modo: null }; // minuto null = hora actual; modo null = clima real
  const lienzo = document.getElementById("cielo");
  const c = lienzo.getContext("2d");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let izq = 0; // ancho de la barra lateral: el dibujo empieza donde ella termina
  let PX = 3, estrecha = false; // PX: tamaño de cada píxel del dibujo, cerca de 2 en pantallas angostas
  let W = 0, H = 0, bajo = 160; // bajo: filas desde el horizonte hasta el final
  let visible = true, pausada = false, cuadro = 0, textos = null;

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
  const ORILLA = 14, ULTIMO = 1439;
  const xDe = (m) => W - ORILLA - (W - ORILLA * 2) * m / ULTIMO;
  const minutoEn = (x) => Math.round((W - ORILLA - x) / (W - ORILLA * 2) * ULTIMO);
  function posicion(altura) {
    const luna = altura < -2;
    const sube = luna ? Math.min(estrecha ? 23 : 34, (-altura - 2) * 5 - 7) : altura < 0 ? 4 + altura * 5.5 : 4 + altura * 0.5;
    return { luna, sube, x: Math.round(xDe(minuto())), y: Math.round(horizonte() - sube) };
  }

  // ── Utilidades de pixel art ──
  // Todo se dibuja en un lienzo pequeño que el navegador amplía PX veces.
  const tope = (v) => Math.max(0, Math.min(1, v));
  const mezcla = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = (v) => `rgb(${v.map(Math.round).join(",")})`;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const azar = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const elegir = (lista, n) => lista[Math.floor(azar(n) * lista.length)];
  // Climas que se pueden elegir: viento en km/h, nubes de 0 a 1 y cuánta luz dejan pasar
  const CLIMAS = { lluvia: [38, 0.95, 0.74], nieve: [12, 0.85, 0.95], viento: [95, 0.45, 1], aurora: [8, 0.05, 1] };
  const viento = () => CLIMAS[estado.modo]?.[0] ?? estado.clima?.viento ?? 25;
  const nubosidad = () => CLIMAS[estado.modo]?.[1] ?? (estado.clima?.nubes ?? 30) / 100;
  const caja = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const en = (g, x, y) => (color, dx, dy, w, h) => caja(g, color, x + dx, y + dy, w, h); // dibuja relativo a un punto
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const trama = (x, y) => BAYER[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)] / 16;
  // Ruido suave: manchas irregulares de 0 a 1, para el pasto y la Vía Láctea
  const GRANO = Float32Array.from({ length: 4096 }, (_, i) => azar(i + 0.5));
  const ruido = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const p = (m, n) => GRANO[((i + m) * 157 + (j + n) * 1013) & 4095];
    return (p(0, 0) * (1 - a) + p(1, 0) * a) * (1 - b) + (p(0, 1) * (1 - a) + p(1, 1) * a) * b;
  };
  const manchas = (x, y) => ruido(x, y) * 0.55 + ruido(x * 2.1 + 40, y * 2.1 + 9) * 0.3 + ruido(x * 4.3 + 80, y * 4.3 + 31) * 0.15;
  const lienzoNuevo = (w = W, h = H) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d");

  // ── Colores según la altura del sol: arriba, medio, horizonte, luz sobre el pueblo ──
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
    const gris = nubosidad() * 0.5, deja = CLIMAS[estado.modo]?.[2] ?? 1;
    return [1, 2, 3, 4].map((k) => {
      const col = mezcla(a[k], b[k], t), m = (col[0] + col[1] + col[2]) / 3;
      return mezcla(col, [m * 0.94, m, m * 1.06], k === 4 ? gris * 0.3 : gris).map((v) => v * deja);
    });
  }

  // ── Pueblo y mirador: se genera una vez por tamaño, con sus colores de pleno día ──
  const TECHOS = ["#dfe5e6", "#c3cdd1", "#aab7bd", "#e8ebe6", "#d3dadb", "#b9c4c6", "#4d9ccb", "#3f7fb5", "#c25a52", "#a8433f", "#d98c86", "#5f8f74"].map(hex);
  const MUROS = ["#efe6d2", "#e3cf9a", "#cfdcdc", "#f3f0e8", "#e0b98f", "#b9d0bd", "#d9b04f"].map(hex);
  const SOMBRA = "rgba(50,42,30,.35)";
  const horizonte = () => H - bajo;
  const angosta = () => estrecha;
  // Texto que queda sobre el cielo: en el teléfono, la sección abierta (de la de inicio, solo el nombre y la profesión)
  const titular = () => document.querySelector(!angosta() ? ".paneles" : ".panel-inicio.activo > :first-child, .panel.activo:not(.panel-inicio)").getBoundingClientRect();
  const piso = () => H - (angosta() ? 10 : 0); // en el teléfono, los créditos van sobre las tablas de más abajo
  const loma = () => piso() - Math.max(24, Math.round(bajo * 0.2)); // borde del cerro del mirador
  const cresta = (x) => Math.round(horizonte() - 4 - 2.6 * Math.sin(x / 61 + 0.6) - 1.3 * Math.sin(x / 23) - 3 * x / W);

  // ── Del plano a la pantalla ──
  // El pueblo se ve en perspectiva desde arriba; la bahía, más cerca, se comprime para que quepa hasta la loma.
  const BORDE = 1180; // norte de la costanera, en metros: de ahí hacia el mirador empieza la bahía
  const filas = () => loma() - horizonte();
  const filaBorde = () => Math.round(filas() * 0.66);
  const escalaEn = (y) => Math.max(W * 0.946, 400) / (y + 800); // píxeles por metro
  const filaEn = (y) => {
    const b = filaBorde();
    if (y >= BORDE) return horizonte() + b - (b - 4) * (1 / (BORDE + 800) - 1 / (y + 800)) / 0.0001876;
    return horizonte() + b + (filas() + 3 - b) * (1 - (1 - Math.min(1, (BORDE - y) / 1030)) ** 1.8);
  };
  const proyectar = (x, y) => [W * 0.45 + (x - 250) * escalaEn(y), filaEn(y)];

  // Lugares: x, y en metros; dx: ajuste en píxeles para que no se tapen; alto y ancho del dibujo
  const LUGARES = {
    muelle: { x: -318, y: 1236, alto: 12 },
    plaza: { x: -208, y: 1520, alto: 15, ancho: 36 },
    armas: { x: 521, y: 1601, alto: 9 },
    nueva: { x: 500, y: 1500, dx: -38, alto: 35, ancho: 42 },
    sales: { x: 500, y: 1478, dx: 27, alto: 41, ancho: 25 },
    letras: { x: 290, y: 1128, alto: 14, ancho: 60 },
    cisne: { x: 448, y: 1138, alto: 10, ancho: 14 },
    croata: { x: 551, y: 1225, alto: 22, ancho: 38 },
    planta: { x: 800, y: 880, alto: 14, ancho: 50 },
  };
  const xLugar = (l) => Math.round(Math.max(20, Math.min(W - 27, proyectar(l.x, l.y)[0] + (l.dx ?? 0))));
  const seVe = (l) => proyectar(l.x, l.y)[0] < W - 12; // en el teléfono la planta queda fuera de cuadro
  const yLugar = (l) => Math.round(proyectar(l.x, l.y)[1]);
  const xEscultura = () => Math.round(W * (angosta() ? 0.3 : 0.13));

  const puntos = (lista) => Array.from({ length: lista.length / 2 }, (_, i) => [lista[i * 2], lista[i * 2 + 1]]);
  function recorrer(pts, paso, f) { // camina por una línea del plano: f(x, y, dirección x, dirección y)
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], largo = Math.hypot(x1 - x0, y1 - y0);
      for (let d = 0; d < largo; d += paso) f(x0 + (x1 - x0) * d / largo, y0 + (y1 - y0) * d / largo, (x1 - x0) / largo, (y1 - y0) / largo);
    }
  }
  function rellenar(pts, f) { // recorre por dentro un polígono de la pantalla: f(fila, desde, hasta)
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const cruces = [];
      pts.forEach(([x0, y0], i) => {
        const [x1, y1] = pts[(i + 1) % pts.length], m = y + 0.5;
        if ((y0 <= m) !== (y1 <= m)) cruces.push(x0 + (x1 - x0) * (m - y0) / (y1 - y0));
      });
      cruces.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cruces.length; i += 2) f(y, Math.round(cruces[i]), Math.round(cruces[i + 1]));
    }
  }
  const partido = (pts) => { const res = []; recorrer(pts, 40, (x, y) => res.push(proyectar(x, y))); res.push(proyectar(...pts.at(-1))); return res; };

  let agua = [], orillas = [], paseo = []; // agua: 1 donde hay bahía; orillas: [x, fila] donde empieza; paseo: camino de la costanera
  const hayAgua = (x, y) => agua[Math.round(y) * W + Math.round(x)] === 1;

  let ciudad, luces, humos; // luces: [x, y, ancho, alto, color si es fija] de cada ventana o farol

  function casa(g, x, y, w, n) {
    const d = en(g, x, y), techo = elegir(TECHOS, n), muro = elegir(MUROS, n + 0.3);
    const ht = Math.max(2, Math.round(w * 0.4)), hm = Math.max(2, Math.round(w * 0.36));
    const claro = rgb(mezcla(techo, [255, 255, 255], 0.28)), oscuro = rgb(mezcla(techo, [20, 20, 45], 0.24));
    const lado = Math.round(w * 0.22);
    d(SOMBRA, 0, 0, w + 2, 1);
    d(rgb(muro), 1, -hm, w - 2, hm);
    if (azar(n + 0.2) > 0.5) for (let k = 1; k < hm; k += 2) d(rgb(mezcla(muro, [60, 50, 60], 0.12)), 1, -k, w - 2, 1); // tablas
    d(rgb(mezcla(muro, [40, 40, 70], 0.28)), w - 1 - lado, -hm, lado, hm);
    const cuatroAguas = azar(n + 0.6) > 0.6, vuelo = cuatroAguas ? 0.34 : 0.08;
    for (let f = 0; f < ht; f++) {
      const m = Math.round((1 - f / ht) * w * vuelo);
      d(rgb(techo), m, -hm - ht + f, w - m * 2, 1);
      if (cuatroAguas) d(oscuro, w / 2, -hm - ht + f, w / 2 - m, 1);
      else if (f > ht / 2) d(oscuro, m, -hm - ht + f, w - m * 2, 1); // la parte baja del techo, en sombra
    }
    d(claro, w * vuelo, -hm - ht, w - Math.round(w * vuelo) * 2, 1);
    d(oscuro, 0, -hm, w, 1);
    if (azar(n + 0.8) > 0.5) { // chimenea, a veces con humo
      const cx = Math.round(w * (0.25 + azar(n + 0.8) * 0.4));
      d("#8a5a50", cx, -hm - ht - 1, 1, 2);
      if (azar(n + 0.9) > 0.9) humos.push([x + cx, y - hm - ht - 2, n]);
    }
    if (w > 6) d(rgb(mezcla(techo, [45, 25, 25], 0.55)), Math.round(w * 0.45), -2, 1, 2);
    for (const k of w > 6 ? [2, w - 3] : [2]) {
      d("#34455e", k, -hm + (hm > 2 ? 1 : 0), 1, 1);
      if (azar(n * 3 + k) > 0.35) luces.push([x + k, y - hm + (hm > 2 ? 1 : 0), 1, 1]);
    }
  }

  function cipres(g, x, y, h) {
    for (let f = 0; f < h; f++) {
      const a = Math.max(1, Math.round(Math.sin(((f + 1) / h) * 2.6) * h * 0.36));
      caja(g, "#264b39", x - a / 2, y - h + f, a, 1);
      if (a > 2) caja(g, (f + x) % 3 ? "#3d6c49" : "#558a58", x - a / 2, y - h + f, Math.ceil(a / 3), 1);
    }
  }

  function copa(g, x, y, n) { // árboles redondos, inclinados por el viento del oeste
    const R = 4 + Math.round(azar(n) * 2);
    caja(g, "#4d3b2c", x, y - 4, 1, 4);
    for (let j = -R; j <= R * 0.6; j++) for (let i = -R; i <= R + 2; i++) {
      if (Math.hypot(i - (R - j) * 0.18, j * 1.35) > R - azar(i * 7 + j * 3 + n) * 1.3) continue;
      caja(g, i + j < -R * 0.4 ? "#54804f" : (i * 3 + j * 5) % 4 ? "#2f5740" : "#3f6b48", x + i, y - 3 - R * 0.7 + j, 1, 1);
    }
  }

  // Iglesia San Francisco de Sales: blanca, con torre de techo rojo y reloj
  function iglesiaSales(g, x, y) {
    const d = en(g, x, y), rojo = "#8f3b35", vino = "#6d2d2a";
    d(SOMBRA, -11, 0, 25, 1);
    d("#f3f0e6", -11, -12, 23, 12);
    for (let k = -10; k < 0; k += 2) d("#e2ddce", -11, k, 19, 1);
    d("#d3cebf", 8, -12, 4, 12);
    for (let i = 0; i < 5; i++) { // faldones del techo
      d("#f3f0e6", -10 + i, -13 - i, 21 - i * 2, 1);
      d(rojo, -11 + i, -13 - i, 2, 1);
      d(rojo, 10 - i, -13 - i, 2, 1);
    }
    d("#faf7ee", -4, -31, 9, 31);
    d("#d3cebf", 3, -31, 2, 31);
    d(rojo, -5, -31, 11, 1);
    d(rojo, -4, -23, 9, 1);
    for (let i = 0; i < 6; i++) {
      d("#b8473e", -5 + i, -32 - i, 11 - i * 2, 1);
      d("#8f3630", 1, -32 - i, 5 - i, 1);
      d("#d4705f", -5 + i, -32 - i, 1, 1);
    }
    d("#f4efdf", 0, -41, 1, 4);
    d("#f4efdf", -1, -40, 3, 1);
    d("#7a2f2b", -2, -29, 5, 5); // campanario
    d("#d9a441", -1, -27, 1, 1);
    d("#f3f0e6", 0, -29, 1, 5);
    d("#40556b", -2, -22, 5, 5); // reloj
    d("#eef3f4", -1, -22, 3, 5);
    d("#eef3f4", -2, -21, 5, 3);
    d("#2b3440", 0, -21, 1, 2);
    d("#2b3440", 1, -20, 1, 1);
    d(vino, -1, -15, 3, 4);
    d(rojo, -3, -9, 7, 1);
    d(vino, -2, -8, 5, 8);
    d("#8f4a44", 0, -8, 1, 8);
    for (const dx of [-9, 7]) {
      d(rojo, dx, -11, 3, 1);
      d(vino, dx, -10, 3, 4);
      d(vino, dx, -4, 2, 2);
      luces.push([x + dx, y - 10, 3, 4]);
    }
    d("#8d8a82", -11, -1, 9, 1);
    d("#8d8a82", 3, -1, 9, 1);
    luces.push([x - 2, y - 29, 2, 5], [x + 1, y - 29, 2, 5], [x - 1, y - 15, 3, 4]);
  }

  // Iglesia nueva, frente a la Plaza de Armas: techos celestes y torre gris
  function iglesiaNueva(g, x, y) {
    const d = en(g, x, y);
    d(SOMBRA, -19, 0, 41, 1);
    d("#b9b4a6", -17, -27, 7, 27); // torre
    d("#949083", -12, -27, 2, 27);
    for (const dx of [-16, -14]) { d("#3b4a58", dx, -19, 1, 4); luces.push([x + dx, y - 19, 1, 4]); }
    d("#3b4a58", -16, -25, 3, 3);
    d("#e9edf0", -15, -24, 1, 1);
    d("#b5483f", -18, -29, 9, 3);
    d("#b5483f", -17, -31, 7, 2);
    d("#8f3630", -12, -31, 2, 4);
    d("#d4705f", -17, -31, 5, 1);
    d("#f4efdf", -14, -35, 1, 4);
    d("#f4efdf", -15, -34, 3, 1);
    d("#cbc5b5", -19, -6, 39, 6); // alas
    for (let i = 0; i < 8; i++) d(i ? "#46aedb" : "#9adcf3", -17 - i * 0.4, -13 + i, 35 + i * 0.8, 1);
    for (let k = -15; k < 18; k += 4) d("#3796c4", k, -12, 1, 6);
    for (let i = 0; i < 12; i++) { // frontón, con el techo hacia la derecha
      d(i % 3 ? "#2f93c4" : "#3ba3d2", 1 + i, -24 + i, 9, 1);
      d("#d6d0c0", 1 - i, -24 + i, i * 2 + 1, 1);
      d("#9adcf3", -i, -24 + i, 2, 1);
      d("#9adcf3", 1 + i, -24 + i, 2, 1);
    }
    d("#d6d0c0", -10, -12, 23, 12);
    d("#b7b1a1", 11, -12, 2, 12);
    d("#4a3c31", -2, -17, 7, 1); // vitral
    d("#4a3c31", -3, -16, 9, 14);
    for (let k = 0; k < 13; k += 3) d(k % 2 ? "#6f88a6" : "#8d6a4f", -3, -15 + k, 9, 1);
    d("#f4efe0", 1, -17, 1, 15);
    d("#f4efe0", -3, -11, 9, 1);
    for (const dx of [14, 17]) { d("#3b4a58", dx, -4, 2, 2); luces.push([x + dx, y - 4, 2, 2]); }
    luces.push([x - 3, y - 16, 4, 5], [x + 2, y - 16, 4, 5], [x - 3, y - 10, 4, 8], [x + 2, y - 10, 4, 8]);
    for (let k = -19; k < 21; k += 2) d("#f1eee4", k, -1, 1, 2); // reja blanca
  }

  // Plaza Selk'nam: puntas rojas con franjas blancas y figuras envueltas en mantos
  function plazaSelknam(g, x, y) {
    const d = en(g, x, y);
    d("#cbb981", -18, -5, 36, 7);
    for (let k = 0; k < 26; k++) d(k % 3 ? "#b9a66c" : "#dccb95", -18 + azar(k) * 34, -4 + azar(k + 50) * 5, 2, 1);
    for (let k = -18; k < 18; k += 4) d("#7d6145", k, 0, 1, 2);
    d("#7d6145", -18, 0, 36, 1);
    for (const [dx, h] of [[-6, 11], [6, 11], [0, 14]]) {
      for (let j = 0; j < h; j++) {
        const m = Math.round(Math.sqrt(j / h) * 3.4);
        d("#c8402f", dx - m, -h - 1 + j, m * 2 + 1, 1);
        d("#96291f", dx + m, -h - 1 + j, 1, 1);
      }
      d("#ffffff", dx, -h - 2, 1, h);
      d("#ffffff", dx - 1, -h, 3, 1);
      d("#2e2c30", dx + 2, -3, 1, 1);
      d("#2e2c30", dx - 2, -5, 1, 1);
    }
    d("#2e2c30", -2, -6, 5, 4);
    d("#e8c63c", -2, -6, 5, 3);
    d("#4d7fc0", -1, -5, 3, 1);
    d("#ffffff", -3, -2, 7, 1);
    for (const [dx, dy] of [[-15, 0], [-11, 1], [12, 0], [16, 1]]) {
      d("#8a4a38", dx, -6 + dy, 3, 5);
      d("#a35b45", dx, -8 + dy, 2, 6);
      d("#6b3629", dx + 1, -5 + dy, 1, 4);
      d("#6b3629", dx, -2 + dy, 3, 1);
      d("#54291f", dx, -7 + dy, 1, 1);
    }
  }

  // Parque Croata: obelisco blanco y Monumento a los Inmigrantes
  function parqueCroata(g, x, y) {
    const d = en(g, x, y);
    d("#7db354", -19, -5, 38, 7);
    for (let k = 0; k < 30; k++) d(k % 2 ? "#679c46" : "#92c462", -19 + azar(k + 8) * 36, -5 + azar(k + 90) * 6, 2, 1);
    d("#cfc6ae", -19, 1, 38, 1);
    d("#a9604a", -6, -2, 8, 1);
    for (const dx of [15, 17]) d("#dfe2e3", dx, -18, 1, 15); // astas
    d("#dedbd0", -16, -3, 7, 3);
    d("#cfccc0", -15, -5, 5, 2);
    d("#f7f5ee", -14, -19, 3, 14);
    d("#c9c6bc", -12, -19, 1, 14);
    d("#f7f5ee", -13, -21, 1, 2);
    d("#5b6b88", -13, -12, 1, 2);
    for (let j = 0; j < 8; j++) {
      d("#bcbbb2", 5 - j * 0.35, -8 + j, 6 + j * 0.7, 1);
      d("#92928b", 10, -8 + j, 1 + j * 0.35, 1);
    }
    d("#3b3d42", 5, -5, 2, 2);
    d("#3b3d42", 8, -5, 2, 2);
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (Math.hypot(i, j) < 4.4) d(i + j < -2 ? "#d3d3cb" : i + j > 3 ? "#85857f" : "#aaaaa2", 7 + i, -12 + j, 1, 1);
    d("#77776f", 3, -11, 9, 1);
    d("#d3d3cb", 8, -21, 1, 5);
    d("#c4c4bc", 0, -13, 3, 1);
    d("#c4c4bc", 11, -16, 2, 1);
    d("#c4c4bc", 13, -17, 1, 1);
    for (const dx of [-5, 14]) {
      d("#33383f", dx, -10, 1, 10);
      d("#33383f", dx - 1, -10, 3, 1);
      for (const k of [-1, 1]) { d("#f4f1e2", dx + k, -11, 1, 1); luces.push([x + dx + k, y - 11, 1, 1]); }
    }
  }

  // Planta Nova Austral: galpones blancos de techo azul
  function planta(g, x, y) {
    for (const [dx, w, dy, h] of [[-24, 27, 0, 10], [4, 20, 2, 8]]) {
      const d = en(g, x + dx, y + dy);
      d(SOMBRA, 0, 0, w + 2, 1);
      d("#eef1f0", 0, -h, w, h);
      for (let k = 2; k < w; k += 3) d("#d5dcdc", k, -h, 1, h);
      d("#b9c3c5", w - 3, -h, 3, h);
      d("#dfe5e6", w * 0.5, -h - 5, 3, 2);
      d("#2a64a8", -1, -h - 2, w + 2, 3);
      d("#5796d3", 0, -h - 3, w, 1);
      for (let k = 3; k < w; k += 5) d("#22528b", k, -h - 2, 1, 2);
      for (const k of [3, w - 10]) { d("#56687a", k, -5, 5, 5); d("#6f8293", k, -4, 5, 1); d("#6f8293", k, -2, 5, 1); }
      for (const k of [2, w / 2, w - 4]) luces.push([x + dx + Math.round(k), y + dy - h + 2, 2, 1]);
    }
    const d = en(g, x - 12, y + 4); // camión
    d("#f3f3ef", 0, -5, 8, 4);
    d("#c2493d", 8, -4, 3, 3);
    d("#33455a", 9, -4, 2, 1);
    d("#25282d", 1, -1, 2, 1);
    d("#25282d", 8, -1, 2, 1);
  }

  // Lancha de pesca. tinte adapta los colores a la luz cuando se dibuja en movimiento. Devuelve su ventana.
  function lancha(g, x, y, w, casco, tinte = (h) => h) {
    x = Math.round(x); y = Math.round(y);
    const pieza = en(g, x, y), d = (color, ...r) => pieza(tinte(color), ...r);
    const cab = Math.round(w * 0.3), cx = Math.round(w * 0.58);
    d("#b8483c", 2, 1, w - 4, 1);
    d(casco, 1, -1, w - 2, 2);
    d(casco, 0, -2, w, 1);
    d("#f1eee4", -1, -3, w + 2, 1);
    d(casco, w - 1, -5, 3, 2);
    d("#f3f1ea", cx, -9, cab, 6);
    d("#cfd2cf", cx + cab - 1, -9, 1, 6);
    d("#d9772f", cx - 1, -10, cab + 2, 1);
    d("#33455a", cx + 1, -8, cab - 2, 2);
    d("#57483c", cx - 3, -15, 1, 12);
    d("#57483c", cx - 8, -12, 6, 1);
    d("#d98a3a", 2, -5, 3, 2);
    d("#3f7d5a", 5, -4, 2, 1);
    return [x + cx + 1, y - 8, cab - 2, 2];
  }

  // Letras de acero de la costanera
  function letras(g, x, y) {
    const d = en(g, x, y), fuente = angosta() ? CHICAS : GRANDES, col = angosta() ? 3 : 5, alto = angosta() ? 5 : 7, paso = col + 2, w = 8 * paso;
    const x0 = -Math.round(w / 2);
    d(SOMBRA, x0 - 1, 1, w + 4, 1);
    d("#5f6f42", x0 - 2, -alto - 3, w + 4, alto + 1); // seto detrás, para que resalten
    for (let k = 0; k < w + 4; k += 2) d(k % 3 ? "#6f8150" : "#51603a", x0 - 2 + k, -alto - 4 + azar(k) * 2, 2, 1);
    d("#d9d5c9", x0 - 2, -2, w + 4, 3); // muro bajo de hormigón
    d("#aaa598", x0 - 2, 0, w + 4, 1);
    for (const [tono, corre] of [["#2b3036", 1], ["#f6f8f9", 0]]) [..."PORVENIR"].forEach((l, n) => [...(l === "I" ? "0".repeat(col >> 1) + "1" + "0".repeat(col >> 1) : "").repeat(alto) || fuente[l]].forEach((v, i) => {
      if (v === "1") d(tono, x0 + corre + n * paso + (i % col), -2 - alto + Math.floor(i / col), 1, 1);
    }));
  }

  const CISNE = [".ww..........", ".www.w...bb..", "..wwww..bwbr.", "..wwwww..b...", "...wwwww.b...", "..wwwwwwbb...", ".wwwwwwwwb...", "..wwwwwwww...", "...gggggg....", "..zzzzzzzz..."];
  const PLUMAS = { w: "#fafaf7", g: "#cfd1cd", b: "#1f2126", r: "#c8402f", z: "#2f6fa8" };
  function cisneMonumento(g, x, y) { // monumento al cisne de cuello negro
    CISNE.forEach((fila, j) => [...fila].forEach((k, i) => { if (PLUMAS[k]) caja(g, PLUMAS[k], x - 6 + i, y - 9 + j, 1, 1); }));
  }

  function gradas(g, x, y) { // gradas curvas de la explanada
    for (let j = 0; j < 4; j++) for (let dx = -13 + j * 2; dx <= 13 - j * 2; dx++) {
      const b = y - 5 + j + Math.round(Math.sqrt(Math.max(0, 1 - (dx / 14) ** 2)) * -3);
      caja(g, j % 2 ? "#b9b4a6" : "#e3dfd3", x + dx, b, 1, 2);
    }
    caja(g, "#cdc8ba", x - 6, y - 2, 13, 3);
    caja(g, "#b3ada0", x - 6, y, 13, 1);
    caja(g, "#f5f3ec", x, y - 9, 2, 8); // pilar blanco
    caja(g, "#c9c6bc", x + 1, y - 9, 1, 8);
  }

  function juegos(g, x, y) { // Parque del Oso
    const d = en(g, x, y);
    d("#c98f5a", -9, -2, 18, 3);
    d("#d6402f", -8, -8, 1, 8);
    d("#d6402f", -3, -8, 1, 8);
    d("#d6402f", -8, -8, 6, 1);
    d("#3a3f45", -6, -7, 1, 4);
    d("#e8c63c", -7, -3, 3, 1);
    d("#3f7fb5", 1, -7, 3, 6);
    d("#e8c63c", 0, -8, 5, 1);
    for (let k = 0; k < 4; k++) d("#e8c63c", 4 + k, -6 + k, 2, 1);
    d("#7a4f38", 10, -4, 3, 4); // el oso
    d("#7a4f38", 10, -6, 2, 2);
  }

  // Muelle de pilotes
  function muelle(g, x, y) {
    const d = en(g, x, y);
    for (let k = 0; k < 26; k += 3) { d("#3d3129", -17 + k, -1, 1, 7); d("#57463a", -16 + k, -1, 1, 5); }
    d("#9b8163", -18, -4, 28, 1);
    d("#7a634c", -18, -3, 28, 2);
    for (let k = 0; k < 28; k += 4) d("#5f4c3b", -18 + k, -4, 1, 3);
    d("#4a4038", -13, -15, 1, 11); // grúa
    d("#4a4038", -13, -15, 8, 1);
    d("#8d8378", -6, -14, 1, 5);
    d("#c9b79a", -3, -8, 5, 4);
    d("#8f3b35", -4, -9, 7, 1);
  }

  // Escultura selk'nam del mirador: gorro tejido, pintura blanca, faldón de piel y arco, tallada en madera.
  // Se modela fila por fila en una escala de 62 de alto, más el pedestal.
  const escala = () => (angosta() ? 0.86 : 1);
  const altoEscultura = () => Math.round(escala() * 74);
  function escultura(g, x, y) {
    const k = escala(), N = Math.round(62 * k), ped = Math.round(12 * k), y0 = y - ped - N;
    const pon = (color, dx, j) => caja(g, color, x + Math.round(dx), y0 + Math.round(j), 1, 1);
    const PIEL = ["#e6a75e", "#c67e3a", "#8f5527"], BRAZO = ["#d4934b", "#b36e30", "#7d4820"];
    const barra = (j, centro, medio, tonos) => { // una fila de un volumen redondo, con luz desde la izquierda
      for (let dx = Math.round((centro - medio) * k); dx <= Math.round((centro + medio) * k); dx++) {
        const q = (dx / k - centro) / medio, veta = azar(dx * 5.3 + Math.floor(j / 5) * 1.7) > 0.8;
        pon(q < -0.45 ? tonos[0] : q > 0.4 || veta ? tonos[2] : tonos[1], dx, j);
      }
    };
    for (let j = 0; j < N; j++) {
      const u = j / k;
      if (u < 14) { // gorro
        const h = Math.round(5 * Math.sqrt((u + 0.6) / 14) * k);
        for (let dx = -h; dx <= h; dx++) pon((dx + j) % 2 ? (dx < 0 ? "#b4926a" : "#84643f") : dx > 1 ? "#5a432c" : "#957350", dx, j);
      } else if (u < 22) barra(j, 0, u < 19 ? 3.7 : 2.9, PIEL);
      else if (u < 24.5) barra(j, 0, 2, [PIEL[1], PIEL[1], PIEL[2]]);
      else if (u < 27) barra(j, 0, 5 + (u - 24.5) * 1.8, PIEL);
      if (u >= 27 && u < 46) for (const lado of [-8, 8]) barra(j, lado, 1.7, BRAZO);
      if (u >= 27 && u < 39) barra(j, 0, 5.6 - Math.max(0, u - 30) * 0.12, PIEL);
      if (u >= 38 && u < 50) { // faldón de piel
        const h = Math.round((5.6 + (u - 38) * 0.11) * k);
        for (let dx = -h; dx <= h; dx++) {
          if (u >= 48 && azar(dx * 3 + 4) < (u - 47) / 3) continue;
          const q = azar(dx * 2.7 + j * 1.9);
          pon(u < 39.5 ? "#5d452e" : q > 0.66 ? "#b08d62" : q > 0.3 ? "#8d6b46" : "#64492f", dx, j);
        }
      }
      if (u >= 49 && u < 60) for (const lado of [-3.2, 3.2]) barra(j, lado, u < 53 ? 2.2 : u < 56 ? 2 : 1.6, PIEL);
      if (u >= 60) for (const lado of [-3.6, 3.6]) barra(j, lado, 2.6, BRAZO);
    }
    const blanco = "#fbf3e2";
    for (const lado of [-2, 2]) { // ojos y pintura de la cara
      pon("#7d4820", lado * k, 15 * k);
      pon("#2a1a10", lado * k, 16 * k);
      for (let u = 17; u < 20; u++) pon(blanco, lado * k, u * k);
    }
    for (const u of [17, 18]) pon("#8f5527", 0, u * k);
    for (let dx = -1; dx <= 1; dx++) pon("#5a2f17", dx, 20 * k);
    for (let u = 26; u < 37; u++) for (const dx of [-3.6, 0, 3.6]) pon(blanco, dx * k, u * k); // franjas del pecho
    for (let u = 22; u < 61; u++) { // arco y cuerda
      pon("#4a2f1b", (10 + Math.sin(((u - 22) / 39) * Math.PI) * 2.5) * k, u * k);
      if (u > 22 && u < 60) pon("#d8c7a0", 10 * k, u * k);
    }
    const d = en(g, x, y);
    d("#a85a2a", -11, -ped, 23, ped);
    for (let j = 3; j < ped; j += 3) d("#8c4822", -11, -j, 18, 1);
    d("#7a3d1c", 7, -ped, 5, ped);
    d("#d98a4b", -11, -ped, 23, 1);
  }

  function panel(g, x, y) { // letrero que explica la ceremonia del Hain
    const d = en(g, x, y);
    for (const dx of [3, 24]) { d("#8c2b2e", dx, -10, 2, 10); d("#b23a3a", dx, -10, 1, 10); }
    d("#b23a3a", 0, -24, 30, 14);
    d("#dfe9e6", 1, -23, 28, 12);
    d("#a9cfd0", 1, -23, 11, 12);
    for (const [cx, cy, color] of [[4, -20, "#5f6c78"], [8, -16, "#e08a2c"]]) { d(color, cx - 1, cy, 4, 2); d(color, cx, cy - 1, 2, 4); } // luna y sol
    for (let k = 0; k < 4; k++) { d("#4b5358", 14 + k * 4, -22, 3, 4); d("#d7d2c4", 15 + k * 4, -21, 1, 2); }
    for (let k = 0; k < 3; k++) d("#8d9a9a", 14, -16 + k * 2, 14 - k * 3, 1);
  }

  // Letras, y poste de acero con el nombre del mirador, que se lee de abajo hacia arriba
  const GRANDES = { // letras de 5 × 7
    P: "11110100011000111110100001000010000", V: "10001100011000110001100010101000100", E: "11111100001000011110100001000011111",
    M: "10001110111010110101100011000110001", I: "11111001000010000100001000010011111", R: "11110100011000111110101001001010001", A: "01110100011000111111100011000110001",
    D: "11110100011000110001100011000111110", O: "01110100011000110001100011000101110", H: "10001100011000111111100011000110001", N: "10001110011010110011100011000110001",
  };
  const CHICAS = { P: "110101110100100", V: "101101101101010", E: "111100110100111", M: "101111111101101", I: "111010010010111", R: "110101110101101", A: "010101111101101", D: "110101101101110", O: "111101101101111", H: "101101111101101", N: "110101101101101" }; // 3 × 5
  function poste(g, x, y) {
    const grande = !angosta() && bajo >= 123, col = grande ? 5 : 3, alto = grande ? 84 : 56, an = grande ? 10 : 7;
    const d = en(g, x, y);
    d("#b5622d", 0, -alto, an, alto);
    for (let k = 0; k < alto / 3; k++) d(k % 2 ? "#a65626" : "#c2703a", 1 + azar(k) * (an - 2), -azar(k + 20) * (alto - 3), 1, 2);
    d("#86421c", an, -alto, grande ? 4 : 2, alto);
    d("#c9733a", 0, -alto, 1, alto);
    d("#dc8a4c", 0, -alto, an, 1);
    [..."MIRADOR HAIN"].forEach((l, n) => [...((grande ? GRANDES : CHICAS)[l] ?? "")].forEach((v, i) => {
      if (v === "1") d("#f8f4ea", (grande ? 2 : 1) + Math.floor(i / col), -(grande ? 8 : 6) - n * (col + 1) - (i % col), 1, 1);
    }));
  }

  // La casita de Nanai: de tablas, con techo de zinc, su nombre sobre la puerta y el plato al lado
  const xCasita = () => angosta() ? Math.round(W * 0.6) : xEscultura() + 85;
  function casita(g, x, y) {
    const d = en(g, x, y);
    for (let j = 0; j < 22; j++) for (let dx = -18; dx <= 18; dx++) d(j % 4 === 3 ? "#8f5f33" : azar(dx * 1.7 + j * 9) > 0.85 ? "#ad7740" : dx > 14 ? "#a97240" : "#c48c50", dx, -1 - j, 1, 1);
    for (let j = 0; j < 17; j++) d(j % 4 === 3 ? "#8f5f33" : "#b98148", -17 + j, -23 - j, 35 - j * 2, 1);
    for (let j = 0; j < 22; j++) for (const lado of [-1, 1]) { // techo a dos aguas
      const px = lado * (22 - j), py = -20 - j;
      d(lado < 0 ? "#6fb2dc" : "#3f7fb5", px, py, 1, 1);
      d(lado < 0 ? "#4d9ccb" : "#326894", px, py + 1, 1, 3);
    }
    d("#6fb2dc", -1, -42, 3, 1);
    const puerta = [[-12, 26, 11], [-11, 24, 3], [-9, 20, 2]]; // arco: x, ancho, alto de cada tramo, de abajo hacia arriba
    let base = 0;
    for (const [dx, ancho, alto] of puerta) {
      d("#6f4524", dx - 1, -base - alto - 1, ancho + 2, alto + 1);
      base += alto;
    }
    base = 0;
    for (const [dx, ancho, alto] of puerta) {
      d("#3a2418", dx, -base - alto, ancho, alto);
      luces.push([x + dx, y - base - alto, ancho, alto, base ? "#8a5626" : "#a86a2c"]);
      base += alto;
    }
    d("#a8433f", -12, -2, 26, 2); // manta
    d("#6f4524", -17, -29, 35, 11);
    d("#f3ead2", -16, -28, 33, 9);
    [..."NANAI"].forEach((l, n) => [...GRANDES[l]].forEach((v, i) => { if (v === "1") d("#3a2418", -14 + n * 6 + i % 5, -27 + Math.floor(i / 5), 1, 1); }));
    d("#2f5f8a", 22, -3, 9, 3); d("#4d8fc4", 22, -3, 9, 1); d("#8a5a34", 24, -4, 5, 1); // plato
  }

  function farol(g, x, y, h) { // con panel solar
    const d = en(g, x, y);
    d("#aeb6bb", 0, -h, 2, h);
    d("#7f888e", 1, -h, 1, h);
    d("#dfe3e4", -1, -h + 20, 4, 8);
    d("#aeb6bb", 2, -h + 21, 1, 6);
    d("#aeb6bb", -11, -h + 8, 11, 1);
    d("#e6eaeb", -13, -h + 7, 7, 2);
    luces.push([x - 12, y - h + 9, 5, 1]);
    for (let f = 0; f < 7; f++) {
      d("#33435f", -9 + f, -h - 5 + f, 18 - f, 1);
      d("#c5ced6", -9 + f, -h - 5 + f, 1, 1);
      for (const k of [4, 8, 12]) if (k < 17 - f) d("#5d7496", -9 + f + k, -h - 5 + f, 1, 1);
    }
    d("#c5ced6", -9, -h - 5, 18, 1);
  }

  function pasarela(g, x0, x1, y) { // la pasarela roja que baja por el cerro
    for (let x = x0; x < x1; x++) {
      const b = Math.round(y + (x - x0) * 0.05);
      caja(g, (x - x0) % 3 ? "#8c3429" : "#6d241c", x, b, 1, 3);
      if ((x - x0) % 5 === 0) caja(g, "#a83a2b", x, b - 9, 1, 9);
      caja(g, "#c24a37", x, b - 8, 1, 1);
      caja(g, "#8f3024", x, b - 4, 1, 1);
    }
  }

  function calafate(g, x, y, n) {
    for (let i = -5; i <= 5; i++) for (let j = 0; j < 5; j++) {
      if (Math.hypot(i, (j - 1) * 1.6) > 5.2 - azar(i * 3 + j + n) * 1.8) continue;
      const q = azar(i * 5 + j * 11 + n);
      caja(g, q > 0.86 ? "#e2b93b" : q > 0.5 ? "#4d6b3c" : "#38532f", x + i, y - j, 1, 1);
    }
  }

  // Praderas, matorral y claros secos. x, y: posición en manchas; n: grano de cada píxel
  const PRADOS = [["#41653a", "#4d7341", "#375833"], ["#55803f", "#628c48", "#4a7339"], ["#6b9748", "#78a552", "#5f8a42"], ["#86ac56", "#94b964", "#789d4c"], ["#a3ac5c", "#b3b868", "#8f9c50"], ["#b5a468", "#a3935a", "#97a056"]];
  function prado(x, y, n) {
    const q = manchas(x, y), k = Math.max(0, Math.min(5, Math.floor((q - 0.27) / 0.46 * 6 + (azar(n + 7) - 0.5) * 0.9))), m = azar(n);
    return PRADOS[k][m > 0.84 ? 1 : m > 0.66 ? 2 : 0];
  }

  function dibujarTerreno(g) {
    const hz = horizonte(), fin = loma() + 6, via = new Uint8Array(W * H), verde = new Uint8Array(W * H);
    agua = new Uint8Array(W * H);
    rellenar(partido(puntos(MAPA.costa)), (y, a, b) => { if (y < fin) for (let x = Math.max(0, a); x < Math.min(W, b); x++) agua[y * W + x] = 1; });
    for (let x = 0; x < W; x++) for (let y = cresta(x); y < fin; y++) {
      if (agua[y * W + x]) continue;
      const cerca = 1 + (y - hz) / filas() * 1.4; // las manchas crecen al acercarse
      caja(g, y === cresta(x) ? "#a9bd74" : prado((x - W * 0.45) / (19 * cerca) + 50, Math.log(cerca) * 19 + 8, x * 3.1 + y * 17), x, y, 1, 1);
    }
    for (let i = 0; i < W * 0.8; i++) { // matorral suelto
      const x = Math.floor(azar(i + 0.3) * W), y = Math.floor(hz + 5 + azar(i + 900.3) * (fin - hz - 8)), w = y - hz > filas() * 0.35 ? 3 : 2;
      if (agua[y * W + x] || agua[y * W + x + w]) continue;
      caja(g, "#2f5233", x, y, w, 1);
      caja(g, azar(i + 40.3) > 0.85 ? "#dcc44e" : "#5d8a48", x, y - 1, w - 1, 1); // algunas floridas
    }

    const pinta = (mascara, color, x, y, w, h) => {
      const px = Math.round(x - w / 2), py = Math.round(y - h / 2);
      for (let j = py; j < py + h; j++) for (let i = px; i < px + w; i++) {
        if (i < 0 || i >= W || j < hz + 2 || j >= fin || agua[j * W + i]) continue;
        caja(g, color, i, j, 1, 1);
        if (mascara) mascara[j * W + i] = 1;
      }
    };
    for (const [tipo, ...lista] of MAPA.parques) rellenar(partido([...puntos(lista), lista.slice(0, 2)]), (y, a, b) => {
      for (let x = a; x < b; x++) pinta(verde, tipo ? "#4f9450" : azar(x * 5 + y * 3) > 0.7 ? "#92c462" : "#7db354", x, y, 1, 1);
    });
    const fondoDe = (y) => Math.abs(filaEn(y - 10) - filaEn(y + 10)) / 20; // filas por metro
    for (const [nivel, ancho, borde, color] of [[0, 5, null, "#a3936a"], [1, 11, "#c4bda9", "#a5a196"], [2, 17, "#d0c9b6", "#84827f"]]) {
      const trazos = MAPA.calles.filter(([tipo]) => tipo === nivel).map(([, ...lista]) => puntos(lista));
      for (const extra of borde ? [8, 0] : [0]) for (const pts of trazos) recorrer(pts, 3, (x, y, ux, uy) => {
        if (y < 160) return;
        const [px, py] = proyectar(x, y), w = Math.max(1, Math.round((ancho + extra) * escalaEn(y))), h = Math.max(1, Math.round((ancho + extra) * fondoDe(y)));
        pinta(Math.abs(uy) > Math.abs(ux) ? via : null, extra ? borde : color, px, py, w, h);
      });
    }

    // Plaza de Armas: diagonales, árboles y monumento
    const [ax, ay] = proyectar(521, 1601).map(Math.round);
    for (let k = -10; k <= 10; k++) for (const signo of [-1, 1]) caja(g, "#d8d0ba", ax + k, ay + signo * k * 0.4, 1, 1);
    for (let k = 0; k < 10; k++) cipres(g, ax - 10 + k * 2.3, ay - 3 + (k % 2) * 7, 5);
    caja(g, "#e9e4d4", ax, ay - 5, 2, 5);
    return { via, verde };
  }

  // La costanera: rocas, pasto, paseo de hormigón, ciclovía, faroles y escaños, siguiendo la orilla real
  function dibujarCostanera(g, cosas) {
    const costa = puntos(MAPA.costa), desde = costa.findIndex(([x]) => x > -160), hasta = costa.findIndex(([x, y], i) => i > desde && y < 230);
    const orilla = [], eje = [];
    recorrer(costa.slice(desde, hasta + 1), 4, (x, y) => orilla.push([x, y]));
    for (let i = 0; i < orilla.length; i++) { // promedio móvil: sin esto el paseo haría picos en las esquinas
      const v = orilla.slice(Math.max(0, i - 22), i + 23), n = v.length;
      eje.push([v.reduce((a, p) => a + p[0], 0) / n, v.reduce((a, p) => a + p[1], 0) / n]);
    }
    const seguir = (linea, f) => linea.forEach(([x, y], i) => {
      const [x0, y0] = linea[Math.max(0, i - 3)], [x1, y1] = linea[Math.min(linea.length - 1, i + 3)], l = Math.hypot(x1 - x0, y1 - y0) || 1;
      f((dentro) => proyectar(x - (y1 - y0) / l * dentro, y + (x1 - x0) / l * dentro), i, y);
    });
    const marca = (f) => seguir(eje, f);
    const cada = (paso, inicio, dentro, f) => { // coloca algo cada cierta cantidad de píxeles
      let previo = null, suma = inicio;
      marca((en2, i) => {
        const p = en2(dentro);
        if (previo) suma += Math.hypot(p[0] - previo[0], (p[1] - previo[1]) * 1.6);
        previo = p;
        if (suma >= paso && p[0] < W && p[1] < loma() - 1) { suma -= paso; f(...p.map(Math.round), i); }
      });
    };
    marca((en2, i, y) => { for (let m = 6; m < 92; m += 4) { const [px, py] = en2(m), q = azar(i * 7 + m); if (!hayAgua(px, py)) caja(g, q > 0.93 ? "#b08a50" : q > 0.6 ? "#83ad52" : q > 0.28 ? "#6c9a48" : "#57853f", px, py, 2, 1); } });
    seguir(orilla, (en2, i) => { // playa y enrocado
      const [ax, ay] = en2(-4), [bx, by] = en2(3);
      caja(g, i % 3 ? "#8b7a5c" : "#a39067", ax, ay, 2, 1);
      if (i % 2) caja(g, ["#8f8d88", "#b9b6ae", "#6c6a66"][Math.floor(azar(i) * 3)], bx, by, 2, azar(i + 3) > 0.5 ? 2 : 1);
      if (azar(i + 5) > 0.7) caja(g, "#d0cdc5", bx, by, 1, 1);
    });
    paseo = [];
    marca((en2, i) => { const [x, y] = en2(44); caja(g, "#aaa497", x - 1, y, 4, 3); });
    marca((en2, i) => { const [x, y] = en2(44); caja(g, i % 5 ? "#dad5c8" : "#bfb9ab", x - 1, y, 4, 2); paseo.push([Math.round(x), Math.round(y)]); });
    marca((en2, i, y) => { if (y < 960) { const [x, py] = en2(68); caja(g, "#b5574a", x, py, 2, 1); if (i % 6 === 0) caja(g, "#f1ece0", x, py, 1, 1); } }); // ciclovía
    const monumentos = ["letras", "cisne"].map((id) => [xLugar(LUGARES[id]), LUGARES[id].ancho / 2 + 2]);
    const despejado = (x) => !monumentos.some(([mx, m]) => Math.abs(x - mx) < m);
    cada(30, 12, 54, (x, y) => { // farol doble
      if (!despejado(x)) return;
      cosas.push([y, () => { const d = en(g, x, y); d("#2f343a", 0, -9, 1, 9); d("#2f343a", -2, -9, 5, 1); d("#f4f1e2", -2, -8, 1, 1); d("#f4f1e2", 2, -8, 1, 1); luces.push([x - 2, y - 8, 1, 1], [x + 2, y - 8, 1, 1]); }]);
    });
    cada(30, 27, 57, (x, y) => { // escaño
      if (!despejado(x)) return;
      cosas.push([y, () => { const d = en(g, x, y); d("#9a5140", -2, -2, 5, 1); d("#7a3f32", -2, -1, 5, 1); d("#4a4038", -2, 0, 1, 1); d("#4a4038", 2, 0, 1, 1); }]);
    });
    cada(13, 5, 82, (x, y, i) => { // arbustos
      if (!despejado(x)) return;
      cosas.push([y, () => { const d = en(g, x, y); d("#3f6b48", -2, -2, 4, 2); d("#54804f", -1, -3, 3, 1); if (azar(i + 2) > 0.5) d("#c8503f", 0, -2, 1, 1); }]);
    });
    for (const [f, x, y] of [[gradas, -60, 1135], [juegos, 112, 1135]]) {
      const [px, py] = proyectar(x, y).map(Math.round);
      if (px > 12) cosas.push([py, () => f(g, px, py)]);
    }
  }

  function dibujarPueblo(g) {
    const { via, verde } = dibujarTerreno(g), hz = horizonte(), cosas = []; // [base, función]: se dibuja de atrás hacia adelante
    const sitios = Object.values(LUGARES).filter((l) => l.ancho && seVe(l)).map((l) => [xLugar(l) - l.ancho / 2 - 1, xLugar(l) + l.ancho / 2 + 1, yLugar(l)]);
    const tapa = (x, y, w) => sitios.some(([a, b, base]) => x < b && x + w > a && y > base - 8 && y < base + 9); // nada delante de los lugares
    const puestas = [];
    const libre = (x, y, w) => !puestas.some(([a, b, v]) => Math.abs(y - b) < 3 && x < a + v && x + w > a);

    for (const [x, y, ancho, fondo] of MAPA.edificios) { // escuelas, hospital, regimiento…
      const [px, py] = proyectar(x, y).map(Math.round), w = Math.max(6, Math.round(ancho * escalaEn(y))), x0 = px - Math.round(w / 2);
      if (y < 1000 || y > 2300 || x0 + w < 0 || x0 > W || hayAgua(px, py) || tapa(x0, py, w) || !libre(x0, py, w)) continue;
      puestas.push([x0, py, w]);
      const techo = elegir(TECHOS, x + y), ht = Math.max(2, Math.min(7, Math.round(py - filaEn(y + fondo))));
      cosas.push([py, () => {
        const d = en(g, x0, py);
        d(SOMBRA, 0, 0, w + 1, 1);
        d("#e9e4d6", 0, -3, w, 3);
        d(rgb(techo), 0, -3 - ht, w, ht);
        d(rgb(mezcla(techo, [20, 20, 45], 0.25)), 0, -3 - Math.floor(ht / 2), w, Math.floor(ht / 2));
        d(rgb(mezcla(techo, [255, 255, 255], 0.3)), 0, -3 - ht, w, 1);
        for (let k = 1; k < w - 1; k += 2) { d("#3f506a", k, -2, 1, 1); if (azar(x + k) > 0.5) luces.push([x0 + k, py - 2, 1, 1]); }
      }]);
    }
    for (const [tipo, ...lista] of MAPA.calles) if (tipo) recorrer(puntos(lista), 31, (x, y, ux, uy) => { // casas a ambos lados de cada calle
      if (Math.abs(uy) > Math.abs(ux) && !(x > 755 && y < 1000)) return;
      for (const lado of [-1, 1]) {
        const cx = x - uy * lado * 18, cy = y + Math.abs(ux) * (lado > 0 ? 13 : -33), n = Math.round(cx * 0.7) + Math.round(cy) * 0.37;
        const [px, py] = proyectar(cx, cy).map(Math.round), w = Math.max(5, Math.round((25 + azar(n) * 7) * escalaEn(cy))), x0 = px - Math.round(w / 2);
        if (cy > 2450 || cy < 330 || cy < 1235 && x < 700 || x0 + w < 0 || x0 > W || py < hz + 3) continue;
        let mal = tapa(x0, py, w) || !libre(x0, py, w);
        for (let k = 0; k < w && !mal; k++) { const i = py * W + x0 + k; mal = via[i] || verde[i] || agua[i]; }
        if (mal || azar(n + 4) > (x < -260 ? 0.5 : 0.94)) continue;
        puestas.push([x0, py, w]);
        const q = azar(n + 2);
        cosas.push([py, () => (q < 0.07 ? cipres(g, px, py, 7 + Math.round(azar(n) * 3)) : q < 0.1 ? copa(g, px, py, n) : casa(g, x0, py, w, n))]);
      }
      if (y > 450 && azar(x + y) > 0.55) { const [px, py] = proyectar(x, y).map(Math.round); luces.push([px, py, 1, 1]); } // alumbrado
    });
    for (const [tipo, ...lista] of MAPA.calles) if (tipo === 2) recorrer(puntos(lista), 46, (x, y) => { // autos
      const [px, py] = proyectar(x, y).map(Math.round);
      if (azar(x * 3 + y) < 0.72 || y > 2200 || tapa(px, py, 4) || hayAgua(px, py)) return;
      cosas.push([py, () => { const d = en(g, px, py), color = rgb(elegir([[200, 72, 60], [240, 240, 236], [70, 120, 180], [60, 64, 72], [220, 180, 80]], x)); d(color, -2, -1, 4, 2); d("#2b3440", -1, -1, 2, 1); }]);
    });

    const ex = Math.round(W * 0.6), e = en(g, ex, cresta(ex)); // estanque de agua en lo alto
    e("#f2f3ef", 0, -10, 6, 11);
    e("#dfe2df", 0, -5, 4, 1);
    e("#c3c9c9", 4, -10, 2, 11);
    e("#9aa3a5", 0, -10, 6, 1);
    for (let i = 0; i < 9; i++) { // ovejas en la pampa
      const d = en(g, Math.round(W * (0.9 + azar(i + 3) * 0.09)), hz + filaBorde() + Math.round(azar(i + 30) * 24));
      d("#f1eddf", 0, 0, 3, 2);
      d("#4a4038", -1, 0, 1, 1);
    }
    dibujarCostanera(g, cosas);
    const dibujos = { muelle, plaza: plazaSelknam, nueva: iglesiaNueva, sales: iglesiaSales, letras, cisne: cisneMonumento, croata: parqueCroata, planta };
    for (const [id, f] of Object.entries(dibujos)) { const l = LUGARES[id]; if (seVe(l)) cosas.push([yLugar(l), () => f(g, xLugar(l), yLugar(l))]); }
    cosas.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());

    orillas = [];
    for (let x = 0; x < W; x++) for (let y = hz + 4; y < loma(); y++) if (agua[y * W + x] && !agua[(y - 1) * W + x]) orillas.push([x, y]);
  }

  function dibujarMirador(g) {
    const p = piso(), k = loma(), chico = angosta();
    for (let x = 0; x < W; x++) {
      const a = k + Math.round(1.8 * Math.sin(x / 37) + 1.1 * Math.sin(x / 13));
      for (let y = a + 1; y < p; y++) caja(g, prado(x / 17 + 9, (y - k) / 7 + 70, x * 7.3 + y * 31), x, y, 1, 1);
      caja(g, "#a3bf68", x, a, 1, 1);
    }
    for (let i = 0; i < W / 5; i++) caja(g, elegir(["#f1eee4", "#e6c94a", "#c98fc0"], i + 0.7), azar(i + 0.2) * W, k + 5 + azar(i + 60.2) * (p - k - 14), 1, 1); // flores
    for (let i = 0; i < W / 45; i++) calafate(g, Math.round(i * 45 + azar(i + 11) * 30), k + 8 + Math.round(azar(i + 70) * 7), i * 3);
    pasarela(g, Math.round(W * (chico ? 0.5 : 0.7)), Math.round(W * (chico ? 0.84 : 0.88)), k + 10);
    farol(g, Math.round(W * (chico ? 0.55 : 0.4)), p - 3, Math.max(34, p - horizonte() - filaBorde() - 24));

    const alto = chico ? 19 : 23; // piso de tablas y baranda
    for (let y = p - 7; y < H; y++) caja(g, (H - y) % 3 ? "#93372b" : "#6d241c", 0, y, W, 1);
    for (let i = 0; i < W / 6; i++) caja(g, "#a9493a", azar(i) * W, H - 1 - Math.floor(azar(i + 40) * (H - p + 6)), 3 + azar(i + 9) * 7, 1);
    for (let x = 4; x < W; x += 12) {
      caja(g, "#c24a37", x, p - alto, 1, alto - 3);
      caja(g, "#a83a2b", x + 1, p - alto, 1, alto - 3);
      caja(g, "#701f18", x + 2, p - alto, 1, alto - 3);
    }
    caja(g, "#d9624b", 0, p - alto - 2, W, 1);
    caja(g, "#b23f2e", 0, p - alto - 1, W, 2);
    caja(g, "#6f231d", 0, p - alto + 1, W, 1);
    if (!chico) panel(g, xEscultura() + 22, p - 1);
    escultura(g, xEscultura(), p - 1);
    casita(g, xCasita(), p - 2);
    poste(g, Math.round(chico ? W * 0.86 : Math.min(W * 0.9, W - 54)), p - 1); // a su derecha van los créditos
  }

  function construir() {
    ciudad = lienzoNuevo();
    luces = []; humos = [];
    dibujarPueblo(ciudad);
    dibujarMirador(ciudad);
  }

  // La Vía Láctea y las Nubes de Magallanes, como se ven desde el sur: brillo y tono de cada píxel del cielo
  const galaxias = new Map(); // una por tamaño de cielo: en el teléfono cambia con cada sección
  function galaxiaDe(hz) {
    const id = `${W},${hz}`;
    if (!galaxias.has(id)) {
      if (galaxias.size > 5) galaxias.clear();
      galaxias.set(id, crearGalaxia(hz));
    }
    return galaxias.get(id);
  }
  function crearGalaxia(hz) {
    const luz = new Float32Array(W * hz), tono = new Float32Array(W * hz);
    const l = Math.hypot(W, hz * 0.8), ux = W / l, uy = -hz * 0.8 / l, ancho = Math.min(W * 0.36, hz * 0.34, 84);
    const hebra = (x, y) => 1 - Math.abs(manchas(x, y) * 2 - 1) * 2.4; // cerca de 1 en líneas finas y sinuosas
    const bola = (x, y, cx, cy, rad) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (rad * rad));
    const nebulosas = [[-1.9, 0.35, 0.13], [-1.15, -0.42, 0.17], [-0.55, 0.5, 0.12], [0.35, -0.55, 0.15], [0.95, 0.4, 0.19], [1.7, -0.25, 0.13], [2.4, 0.3, 0.16], [-2.7, -0.2, 0.15]];
    for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) {
      const tuerce = (manchas(x / 34 + 11, y / 34 + 4) - 0.5) * 30, riza = (manchas(x / 13 + 60, y / 13 + 22) - 0.5) * 9;
      const dx = x - W * 0.56, dy = y - hz * 0.52, a = dx * ux + dy * uy + riza, b = dx * uy - dy * ux + tuerce + riza; // a lo largo y a lo ancho
      const centro = Math.exp(-((a / (ancho * 1.6)) ** 2)), d = b / (ancho * (0.6 + centro * 0.45));
      const cuerpo = Math.exp(-d * d * 1.2), halo = Math.exp(-((b / (ancho * 2)) ** 2));
      const nubes = manchas(a / 20 + 5, b / 14 + 60), hilo = tope(hebra(a / 24 + 33, b / 13 + 8)), fino = ruido(x / 2.2, y / 2.2);
      let v = halo * (0.05 + nubes * 0.2) + cuerpo * (nubes * 0.72 + hilo ** 3 * 0.24 + (fino - 0.5) * 0.17 + centro * 0.34 - 0.04);
      let color = centro * 1.9 + (manchas(x / 21 + 70, y / 21) - 0.45) * 3.2;
      for (const [p, q, rad] of nebulosas) { // nebulosas rosadas, con el borde deshilachado
        const n = bola(a, b, p * ancho, q * ancho, rad * ancho) * (0.25 + hilo * 0.55 + nubes * 0.45);
        v += n * 0.3;
        if (n > 0.2 + azar(x * 3.7 + y * 59) * 0.5) color = 4; // el rosado se mezcla de a píxeles con lo que la rodea
      }
      // Polvo oscuro: la franja que la parte en dos y las ramas que salen de ella
      const franja = (b - ancho * 0.08 + (manchas(a / 17 + 7, 90) - 0.5) * 26) / (ancho * 0.17), rama = tope(hebra(a / 30 + 90, b / 22 + 51)) ** 5;
      v *= 1 - tope(0.82 * Math.exp(-franja * franja) * (0.55 + nubes * 0.8) + 0.62 * rama * cuerpo);
      for (const [cx, cy, rad] of [[0.16, 0.34, 11], [0.07, 0.58, 6.5]]) { // Nubes de Magallanes
        const n = bola(x / 1.5, y, W * cx / 1.5, hz * cy, rad * Math.min(1, hz / 190));
        if (n > 0.02) { v += n * (0.12 + manchas(x / 5, y / 5) * 0.75); if (n > 0.3) color = 0.4 + fino; }
      }
      luz[y * W + x] = tope(v);
      tono[y * W + x] = Math.max(0, Math.min(4, color));
    }
    return { luz, tono };
  }
  // De fría a cálida: brazos azules, violeta, rosado, centro dorado; la última es de las nebulosas
  const GAMAS = [
    [[0, 0, 0], [10, 20, 44], [22, 44, 88], [44, 80, 138], [92, 134, 186], [170, 204, 234]],
    [[0, 0, 0], [16, 16, 48], [42, 36, 96], [78, 66, 146], [128, 114, 194], [194, 186, 240]],
    [[0, 0, 0], [26, 14, 46], [66, 32, 88], [120, 60, 124], [184, 106, 148], [240, 178, 186]],
    [[0, 0, 0], [28, 16, 38], [74, 40, 68], [138, 80, 88], [204, 142, 116], [250, 216, 172]],
    [[0, 0, 0], [36, 10, 36], [94, 24, 70], [164, 46, 98], [222, 92, 130], [255, 176, 190]],
  ];

  // ── Cielo con tramado y bahía (solo se rehace si cambia la luz) ──
  let previo = null, inicioFundido = 0, fundir = false; // cielo anterior, mientras se funde con el de la sección nueva
  let fondo, tenida, clave = "", nubes = []; // nubes: [x, base, dibujo, opacidad, velocidad]

  // Cada nube es un dibujo propio: varios bultos sobre una base plana, más clara arriba
  function nube(w, n, luz, sombra) {
    const h = Math.round(w * 0.2) + 4, g = lienzoNuevo(w, h);
    const bultos = Array.from({ length: 3 + Math.floor(w / 14) }, (_, i) => [w * (0.15 + 0.7 * azar(n + i * 3)), w * (0.1 + 0.1 * azar(n + i * 5)), h * (0.45 + 0.55 * azar(n + i * 7))]);
    const brillo = rgb(mezcla(luz, [255, 255, 255], 0.2)), claro = rgb(luz), oscuro = rgb(mezcla(sombra, luz, 0.4));
    for (let x = 0; x < w; x++) {
      let y = 0;
      for (const [bx, br, bh] of bultos) { const q = Math.abs(x - bx) / br; y = Math.max(y, q < 1 ? Math.max(2, bh * Math.sqrt(1 - q * q)) : q < 1.3 ? 2 - (q > 1.15) : 0); }
      y = Math.round(y);
      for (let j = 0; j < y; j++) caja(g, j === y - 1 ? brillo : j / h + trama(x, j) * 0.3 > 0.4 ? claro : oscuro, x, h - 1 - j, 1, 1);
    }
    return g.canvas;
  }

  function pintarCielo(g, s, [arriba, medio, hor]) {
    const textos = [...document.querySelectorAll(`.panel.activo :is(h1, h3, p, li, dt, dd, a, button)${angosta() ? ", #menu a, #idioma" : ""}`)].map((e) => e.getBoundingClientRect())
      .map((r) => [(r.left - izq) / PX - 4, (r.right - izq) / PX + 4, (r.top + scrollY) / PX - 3, (r.bottom + scrollY) / PX + 3]);
    const hz = horizonte(), via = tope((-s.altura - 4) / 8) * (1 - nubosidad() * 0.5), velo = new Float32Array(via ? W * hz : 0).fill(1);
    const galaxia = via && galaxiaDe(hz);
    if (via) {
      for (const [x0, x1, y0, y1] of textos) for (let y = Math.max(0, Math.floor(y0 - 12)); y < Math.min(hz, y1 + 12); y++) for (let x = Math.max(0, Math.floor(x0 - 12)); x < Math.min(W, x1 + 12); x++) {
        const lejos = tope(Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) / 12), i = y * W + x; // se apaga detrás del texto
        velo[i] = Math.min(velo[i], 0.4 + 0.6 * lejos);
      }
    }
    const corte = hz - 56, img = g.createImageData(W, hz), tonos = [];
    for (let i = 0; i <= 8; i++) tonos.push(mezcla(arriba, medio, i / 8));
    for (let i = 1; i <= 7; i++) tonos.push(mezcla(medio, hor, i / 7));
    for (let y = 0, k = 0; y < hz; y++) {
      const v = y < corte ? (y / corte) * 8 : 8 + ((y - corte) / (hz - corte)) * 7;
      for (let x = 0; x < W; x++) {
        let col = tonos[Math.min(15, Math.floor(v + trama(x, y) + 0.03))];
        if (via) {
          const i = y * W + x, q = Math.floor(galaxia.luz[i] * velo[i] * via * tope((hz - y) / 40) * 10 + trama(x, y)) / 2;
          if (q) {
            const gama = GAMAS[Math.min(4, Math.floor(galaxia.tono[i] + trama(x + 2, y + 1) * 0.95))], a = gama[Math.min(5, Math.floor(q))], b = gama[Math.min(5, Math.ceil(q))];
            col = [col[0] + (a[0] + b[0]) / 2, col[1] + (a[1] + b[1]) / 2, col[2] + (a[2] + b[2]) / 2];
          }
        }
        img.data[k++] = col[0]; img.data[k++] = col[1]; img.data[k++] = col[2]; img.data[k++] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    const noche = tope((-s.altura - 5) / 9) * (1 - nubosidad() * 0.8);
    if (!noche) return;
    for (let i = 0; i < W * 9; i++) { // polvo de estrellas: solo donde brilla la galaxia
      const x = Math.floor(azar(i + 0.4) * W), y = Math.floor(azar(i + 9000.4) * (hz - 12)), k = y * W + x;
      if (!via || galaxia.luz[k] * 0.8 < azar(i + 18000.4) || velo[k] < 1) continue;
      const brillo = azar(i + 27000.4) ** 2, color = elegir(["#ffffff", "#cfe0ff", "#a9c6ff", "#ffd9ea", "#fff0c8"], i + 0.6);
      g.globalAlpha = noche * (0.2 + 0.8 * brillo);
      caja(g, color, x, y, 1, 1);
      if (brillo > 0.93) { g.globalAlpha = noche * 0.4; caja(g, color, x - 1, y, 3, 1); caja(g, color, x, y - 1, 1, 3); }
    }
    for (let i = 0; i < W / 1.6; i++) {
      const x = azar(i) * W, y = azar(i + 300) * (hz - 6);
      if (textos.some(([x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) continue; // sin estrellas detrás del texto
      g.globalAlpha = noche * (0.25 + 0.6 * azar(i + 500));
      caja(g, i % 7 ? "#dfe8ff" : "#ffe3c0", x, y, 1, 1);
      if (i % 19 === 0) { g.globalAlpha *= 0.45; caja(g, "#dfe8ff", x - 1, y, 3, 1); caja(g, "#dfe8ff", x, y - 1, 1, 3); }
    }
    const borde = Math.max(...textos.map((r) => r[1]));
    if (W - borde > 26) { // Cruz del Sur, si hay espacio al lado del texto
      g.globalAlpha = noche;
      const d = en(g, Math.round(borde + 14), 26);
      for (const [dx, dy, t] of [[0, -11, 2], [1, 13, 2], [-9, 1, 2], [8, -2, 2], [5, 5, 1]]) d("#ffffff", dx, dy, t, t);
    }
    g.globalAlpha = 1;
  }

  function pintarSol(g, { luna, x, y }) {
    for (let dy = -16; dy <= 16; dy++) for (let dx = -16; dx <= 16; dx++) {
      const d = Math.hypot(dx, dy), q = trama(dx, dy);
      if (y + dy >= horizonte()) continue;
      let color;
      if (luna) {
        if (d < 8.4) color = Math.hypot(dx - 4, dy + 2.4) >= 7 && (azar(dx * 3 + dy * 7) > 0.82 ? "#cdd6ee" : "#f1f4ff");
      } else if (d < 8.4) color = d < 6 ? "#fffbe6" : "#fff0bd";
      else if (d < 16 && q < (16 - d) / 11) color = d < 11 ? "#ffe29c" : "#ffd27f";
      if (color) caja(g, color, x + dx, y + dy, 1, 1);
    }
  }

  function pintarFondo(s, cols) {
    const [, medio, hor, luz] = cols, hz = horizonte(), astroPos = posicion(s.altura), { luna, sube, x: sx } = astroPos;
    const g = fondo = lienzoNuevo();
    pintarCielo(g, s, cols);
    pintarSol(g, astroPos);
    for (const [lejos, desde, base, n] of [[0.6, 0.3, 8, 0], [0.4, 0.5, 5, 40]]) for (let x = Math.round(W * desde); x < W; x++) { // cordón Baquedano, a lo lejos
      const alto = Math.round(Math.min(1, (x / W - desde) * 4) * (base + base * 0.35 * Math.sin((x + n) / 27) + 1.4 * Math.sin((x + n) / 9)));
      caja(g, rgb(mezcla(medio, hor, lejos)), x, cresta(x) - alto, 1, alto);
    }

    const mar = mezcla(mezcla(medio, hor, 0.3), [34, 92, 128].map((v, i) => v * luz[i] / 255), 0.55);
    const fondoAgua = loma() + 6, desde = (orillas.find(([x, y]) => x === Math.max(0, Math.min(W - 1, sx)) && y > hz + 8) ?? [0, hz + filaBorde()])[1];
    for (let y = hz; y < fondoAgua; y++) caja(g, rgb(mezcla(mezcla(mar, hor, 0.4), mar, tope((y - hz - 30) / (filas() - 30)))), 0, y, W, 1);
    const costa = rgb(mezcla(mar, [70, 62, 44].map((v, i) => v * luz[i] / 255), 0.35)); // la costa se refleja en el agua
    for (const [x, y] of orillas) for (let j = 0; j < 7; j++) if (trama(x, j) < (7 - j) / 8) caja(g, costa, x, y + j, 1, 1);

    // El reflejo crece desde la otra orilla a medida que el sol baja, y se apaga cuando se esconde
    const cae = luna ? 0.65 : tope((45 - s.altura) / 42);
    const fuerza = cae * cae * (3 - 2 * cae) * tope((sube + 7) / (luna ? 26 : 10));
    for (let y = desde; y < fondoAgua; y++) {
      const fila = y - desde, a = 3 + fila * 0.28;
      g.globalAlpha = 0.75 * fuerza * tope((fuerza * 80 - fila) / 16);
      for (let i = 0; i < 5; i++) caja(g, luna ? "#c8d4f0" : "#ffe0a0", sx + (azar(y * 9 + i) - 0.5) * a * 2, y, 2 + azar(y + i) * 3, 1);
    }

    const prendidas = tope((3 - s.altura) / 8);
    for (const [x, y] of orillas) if (x % 9 === 0) for (let j = 0; j < 10; j++) if (azar(x + j * 3) > 0.35) { // los faroles también se reflejan
      g.globalAlpha = prendidas * 0.5 * (1 - j / 10);
      caja(g, "#ffd27a", x + (azar(x + j) - 0.5) * 3, y + 2 + j, 2, 1);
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
    luces.forEach(([x, y, w, h, color], i) => { if (color ? prendidas > 0.3 : azar(i + 33) < prendidas) caja(tenida, color ?? (i % 5 ? "#ffd27a" : "#fff0c4"), x, y, w, h); });

    if (estado.modo === "nieve" || nevado) nevar(luz);

    const tono = mezcla(hor, luz, 0.3), sombra = mezcla(tono, medio, 0.4);
    nubes = [];
    const poner = (n, w, base, opacidad, paso) => nubes.push([azar(n + 700) * (W + 160), Math.round(base), nube(Math.round(w), n * 13.7, tono, sombra), opacidad, paso]);
    for (let i = 0; i < 2 + nubosidad() * W / 70; i++) poner(i + 400, 60 + azar(i + 810) * 90, 24 + azar(i + 840) * Math.max(10, hz - 100), 0.12, 0.6); // altas y tenues, detrás del texto
    for (let i = 0; i < 1 + nubosidad() * W / 38; i++) poner(i, 24 + azar(i + 780) * 44, hz - 13 - azar(i + 740) * 18, 0.8, 1);
  }

  // ── Clima elegido: nieve que se acumula, lluvia, viento y aurora austral ──
  let nevada = null, nevado = 0, anterior = 0; // nevado: de 0 a 1, cuánta nieve hay en el suelo
  function nevar(luz) { // cubre el pasto y el borde de arriba de techos, barandas y postes
    const g = nevada = lienzoNuevo(), de = ciudad.getImageData(0, 0, W, H).data, a = g.createImageData(W, H), p = a.data;
    const lx = xLugar(LUGARES.letras), ly = yLugar(LUGARES.letras);
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = de[i], v = de[i + 1], b = de[i + 2];
      if (!de[i + 3] || (Math.abs(x - lx) < 32 && y <= ly && y > ly - 12)) continue; // las letras quedan despejadas
      const pasto = v > r * 0.86 && b < v * 0.82, j = i - W * 4, arriba = !de[j + 3] || (de[j + 1] > de[j] * 0.86 && de[j + 2] < de[j + 1] * 0.82);
      if (pasto ? manchas(x / 15 + 30, y / 8 + 12) < 0.3 + azar(x * 3 + y * 11) * 0.06 : !arriba) continue;
      const blanco = pasto ? 186 + (r + v + b) / 3 * 0.36 : 246;
      [0.94, 0.97, 1.03].forEach((q, k) => { p[i + k] = Math.min(255, blanco * q) * luz[k] / 255; });
      p[i + 3] = pasto ? 225 : 255;
    }
    g.putImageData(a, 0, 0);
  }

  const CORTINAS = [["#b8ffd0", "#5cf0a0", "#2fb98a", "#3f7fb0", "#7a4fb0"], ["#8dffd8", "#3fdca8", "#2a9d94", "#4a62b0", "#a04fa8"]].map((tonos) => { // cada columna de luz, de abajo hacia arriba
    const g = lienzoNuevo(1, 40);
    for (let y = 0; y < 40; y++) {
      const q = 1 - y / 39;
      g.globalAlpha = q < 0.08 ? q * 10 : Math.round((1 - q) ** 1.3 * 10) / 10;
      caja(g, tonos[Math.min(4, Math.floor(q * 5))], 0, y, 1, 1);
    }
    return g.canvas;
  });
  function aurora(t, altura) {
    const fuerza = tope((-altura - 4) / 6), hz = horizonte();
    for (let k = 0; k < 3 && fuerza; k++) for (let x = 0; x < W; x += 2) {
      const brillo = tope((ruido(x / 30 - t * 0.22 + k * 50, t * 0.12 + k * 9) - 0.22) * 1.7) * (0.6 + ruido(x / 3.4 + t * 0.9, k * 7) * 0.4);
      const base = hz - 8 - k * hz * 0.1 + Math.sin(x / 47 + t * 0.2 + k * 2) * 9 + Math.sin(x / 17 - t * 0.31 + k) * 3, alto = hz * (0.26 + ruido(x / 11 + t * 0.4, k * 13) * 0.24);
      c.globalAlpha = Math.round(brillo * fuerza * (0.8 - k * 0.16) * 12) / 12;
      if (c.globalAlpha) c.drawImage(CORTINAS[k % 2], x, Math.round(base - alto), 2, Math.round(alto));
    }
    c.globalAlpha = 1;
  }
  function precipitar(t, tinte) { // lo que cae o vuela delante de todo
    const { modo } = estado, gira = (v, n) => ((v % n) + n) % n;
    if (modo === "lluvia") {
      c.globalAlpha = 0.42;
      const gota = tinte("#d3e6f2");
      for (let i = 0; i < W * H / 420; i++) {
        const y = gira(azar(i) * H + t * (230 + azar(i + 9) * 120), H + 10) - 10, x = gira(azar(i + 0.5) * W - y * 0.35, W);
        caja(c, gota, x, y, 1, 3);
        caja(c, gota, x - 1, y + 3, 1, 3);
      }
      const k = Math.floor(t * 10); // salpicaduras
      for (let i = 0; i < W / 9; i++) {
        const x = azar(i * 3.7 + k) * W, y = horizonte() + filaBorde() + azar(i * 5.1 + k) * (H - horizonte() - filaBorde());
        caja(c, gota, x - 1, y, 1, 1); caja(c, gota, x + 1, y, 1, 1); caja(c, gota, x, y - 1, 1, 1);
      }
    } else if (modo === "nieve") {
      c.globalAlpha = 0.9;
      const copo = tinte("#ffffff");
      for (let i = 0; i < W * H / 520; i++) {
        const cerca = azar(i + 3) > 0.75 ? 2 : 1;
        caja(c, copo, gira(azar(i + 0.5) * W + Math.sin(t * 0.9 + i) * 5 + t * 5 * cerca, W), gira(azar(i) * H + t * (13 + azar(i + 9) * 12) * cerca, H), cerca, cerca);
      }
    } else if (modo === "viento") {
      c.globalAlpha = 0.28;
      const racha = tinte("#ffffff");
      for (let i = 0; i < 12 + W / 30; i++) {
        const x = gira(azar(i) * W + t * (190 + azar(i + 4) * 150), W + 70) - 60, y = horizonte() - 40 + azar(i + 20) * (bajo + 30), largo = 12 + azar(i + 40) * 26;
        for (let n = 0; n < largo; n += 4) caja(c, racha, x + n, y + Math.sin((x + n) / 24 + i) * 2, 4, 1);
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 10 + W / 24; i++) { // hojas y pasto seco
        const x = gira(azar(i + 60) * W + t * (110 + azar(i + 64) * 90), W + 10) - 5, y = horizonte() + azar(i + 80) * bajo * 0.9 + Math.sin(t * 5 + i * 2) * 5;
        caja(c, tinte(elegir(["#d9b85a", "#8fae4e", "#b5793c", "#e6d089"], i + 0.3)), x, y, Math.sin(t * 11 + i) > 0 ? 2 : 1, Math.sin(t * 11 + i) > 0 ? 1 : 2);
      }
    }
    c.globalAlpha = 1;
  }

  // ── Lo que se mueve ──
  function dibujar(ms) {
    if (!W) return;
    const s = sol(), cols = colores(s), luz = cols[3], noche = s.altura < 0;
    const t = ms / 1000, f = Math.min(viento() / 60, 1), hz = horizonte(), b0 = hz + filaBorde(), aguas = loma() - b0;
    const tinte = (h) => rgb(hex(h).map((v, i) => v * luz[i] / 255));
    const nueva = `${W},${H},${minuto()},${nubosidad()},${estado.modo}`, cae = estado.modo === "nieve" ? 1 : 0;
    nevado = quieto.matches ? cae : tope(nevado + (cae ? 1 : -1) * Math.min(0.2, (ms - anterior) / 1000) / 5);
    anterior = ms;
    if (nueva !== clave) {
      previo = fundir && !quieto.matches && s.altura < -4 && fondo?.canvas.width === W && fondo.canvas.height === H ? fondo.canvas : null;
      inicioFundido = ms; fundir = false;
      pintarFondo(s, cols); clave = nueva;
    }
    c.drawImage(fondo.canvas, 0, 0);
    if (previo) {
      c.globalAlpha = tope(1 - (ms - inicioFundido) / 500);
      if (c.globalAlpha) c.drawImage(previo, 0, 0); else previo = null;
      c.globalAlpha = 1;
    }

    if (estado.modo === "aurora") aurora(t, s.altura);
    for (const [x, base, dibujo, opacidad, paso] of nubes) {
      c.globalAlpha = opacidad;
      c.drawImage(dibujo, Math.round((x + t * (0.3 + f * 2) * paso) % (W + 160) - 155), base - dibujo.height);
    }
    if (s.altura > -2) for (let i = 0; i < 7; i++) { // gaviotas
      const x = (azar(i + 5) * W + t * (3 + azar(i) * 3)) % (W + 20) - 10, y = hz - 14 - azar(i + 15) * 34 + Math.sin(t * 0.7 + i) * 3;
      const ala = Math.round(Math.sin(t * 5 + i * 2)), d = en(c, Math.round(x), Math.round(y));
      c.globalAlpha = 0.85;
      d(tinte("#f4f6f6"), 0, 0, 2, 1);
      d(tinte("#f4f6f6"), -2, -ala, 2, 1);
      d(tinte("#f4f6f6"), 2, -ala, 2, 1);
      d(tinte("#4a5560"), -3, -ala * 2, 1, 1);
      d(tinte("#4a5560"), 4, -ala * 2, 1, 1);
    }

    c.globalAlpha = 0.3 + f * 0.3;
    const brillo = rgb(mezcla(cols[2], [255, 255, 255], 0.3)), espuma = rgb(mezcla(luz, cols[2], 0.35));
    for (let i = 0; i < W * filas() / 260; i++) if (Math.sin(t * (0.8 + f * 2) + i * 2.4) > 0.1) {
      caja(c, brillo, azar(i + 40) * W, hz + 22 + azar(i + 80) * (filas() - 20), 2 + azar(i + 80) * 5 + azar(i) * 2, 1);
    }
    for (let k = 0; k < 3; k++) { // oleaje que llega a la costanera
      const v = (t * 0.09 + k / 3) % 1;
      c.globalAlpha = Math.sin(v * Math.PI) * 0.55;
      for (const [x, y] of orillas) if (x > W * 0.2 && azar(x + k * 90) > 0.3) caja(c, espuma, x, y + 1 + (1 - v) * 9 + Math.sin(x / 11 + k) * 1.2, 1, 1);
    }
    c.globalAlpha = 1;

    const ventana = lancha(c, W * (0.5 + 0.08 * Math.sin(t / 60)), b0 + aguas * 0.72 + Math.sin(t * 1.1) * 0.7, angosta() ? 20 : 28, "#c2493d", tinte);
    if (noche) caja(c, "#ffd27a", ...ventana);
    for (let i = 0; i < 5; i++) { // cisnes de cuello negro
      const d = en(c, Math.round(W * (angosta() ? 0.02 : 0.24) + i * 12 + Math.sin(t / 14 + i) * 4), Math.round(b0 + aguas * 0.35 + (i % 3) * 5 + Math.sin(t + i) * 0.5));
      d(tinte("#f7f6f0"), 0, -3, 6, 2);
      d(tinte("#f7f6f0"), 0, -4, 2, 1);
      d(tinte("#dcdcd6"), 1, -1, 5, 1);
      d(tinte("#24262c"), 6, -7, 1, 5);
      d(tinte("#24262c"), 7, -7, 1, 1);
      d(tinte("#c8402f"), 8, -7, 1, 1);
    }
    c.drawImage(tenida.canvas, 0, 0);
    if (nevado && nevada?.canvas.width === W && nevada.canvas.height === H) {
      c.globalAlpha = Math.ceil(nevado * 12) / 12;
      c.drawImage(nevada.canvas, 0, 0);
      c.globalAlpha = 1;
    }
    if (paseo.length) for (let i = 0; i < (noche ? 4 : 12); i++) { // gente paseando por la costanera
      const vuelta = (azar(i + 21) * 2 * paseo.length + t * (0.9 + azar(i) * 0.8)) % (2 * paseo.length - 2);
      const [x, y] = paseo[Math.floor(vuelta < paseo.length ? vuelta : 2 * paseo.length - 2 - vuelta)], d = en(c, x, y + (i % 2));
      d(tinte(["#2b3440", "#3a4a66", "#5a4636"][i % 3]), 0, -1, 1, 2);
      d(tinte(["#d6402f", "#3f7fb5", "#e8c63c", "#f1eee4", "#3f7d5a"][i % 5]), 0, -3, 1, 2);
      d(tinte("#d9a27a"), 0, -4, 1, 1);
    }

    const humo = rgb([226, 228, 232].map((q, i) => q * luz[i] / 255));
    for (const [x, y, n] of humos) for (let k = 0; k < 6; k++) {
      const v = (t * 0.55 + k / 6 + azar(n)) % 1;
      c.globalAlpha = (1 - v) * 0.5;
      caja(c, humo, x + v * (3 + f * 20), y - v * (13 - f * 8), 1 + v * 2, 1 + v * 2);
    }
    c.globalAlpha = 1;

    // Coirones: se inclinan con el viento, detrás de la baranda
    const pastos = [["#7fa850", "#648f42", "#a3c26a"], ["#5f8c48", "#4c763b", "#86ad5c"], ["#b9b765", "#93a050", "#d8cd86"]].map((p) => p.map((h) => rgb(mezcla(hex(h), [236, 242, 250], nevado * 0.6).map((v, i) => v * luz[i] / 255)))), arriba = loma() + 9, base = piso() - (angosta() ? 22 : 27);
    for (let i = 0; i < W / 12; i++) {
      const x = i * 12 + azar(i + 60) * 10, y = base - azar(i + 90) * Math.max(0, base - arriba), alto = 7 + azar(i + 120) * 5;
      if (Math.abs(x - xEscultura()) < 18 || Math.abs(x - xCasita()) < 30 || x / W > (angosta() ? 0.82 : 0.88) && x / W < 0.95) continue;
      const pasto = pastos[Math.floor(azar(i + 150) * 3)], viene = f * 6 + Math.sin(t * (1.5 + f * 6) - x / 14) * (0.5 + f * 1.8);
      for (let b = -4; b <= 4; b++) for (let k = 0; k < alto - Math.abs(b) * 0.8; k++) {
        const q = k / alto;
        caja(c, pasto[(b + 4 + i) % 3], x + b * (0.25 + q * 0.75) + viene * q * q, y - k, 1, 1);
      }
    }

    // El perro camina sobre las tablas, sin meterse detrás de los botones ni de los créditos
    const suelo = piso() - 2, chico = angosta();
    Perro.avanzar({ min: chico ? 16 : 60, max: W - (chico ? 16 : 72), casa: xCasita() + 4, noche: s.altura < -2, quieto: quieto.matches });
    c.globalAlpha = 0.35;
    caja(c, "#1a0c0a", Perro.x - 10, suelo - 1, 21, 2);
    c.globalAlpha = 1;
    Perro.dibujar((color, x, y, w, h, brilla) => caja(c, brilla ? color : tinte(color), x, y, w, h), suelo, quieto.matches);
    perro.style.transform = `translate(${Math.round(Perro.x * PX + izq - perro.parentNode.offsetLeft)}px, ${Math.round(suelo * PX - perro.parentNode.offsetTop)}px)`;
    precipitar(t, tinte);
  }

  // 12 cuadros por segundo: se ve más pixel art y gasta menos batería
  let ultimo = 0;
  function ciclo(ms) {
    if (ms - ultimo > 80 || agarre !== null || quieto.matches || !visible) { dibujar(quieto.matches ? 0 : ms); ultimo = ms; }
    cuadro = visible && !pausada && !quieto.matches ? requestAnimationFrame(ciclo) : 0;
  }
  const refrescar = () => { if (!cuadro && !pausada) cuadro = requestAnimationFrame(ciclo); };

  function medir() {
    const p = document.querySelector(".portada");
    if (!p || matchMedia("print").matches) return; // al imprimir la escena está oculta y no tiene tamaño
    const ancho = document.documentElement.clientWidth, dpr = devicePixelRatio || 1, antes = PX;
    estrecha = ancho < 900;
    // En el teléfono cada píxel del dibujo ocupa un número entero de píxeles de la pantalla, para que se vea nítido
    const px = estrecha ? Math.max(1, Math.round(2 * dpr)) / dpr : 3, fila = (y) => (y + scrollY) / px;
    PX = px;
    const nuevo = estrecha ? 0 : document.querySelector(".barra").offsetWidth, movido = nuevo !== izq;
    izq = nuevo;
    const w = Math.ceil((ancho - izq) / px);
    // En el teléfono, en inicio, la escena termina antes que la portada: debajo sigue el resumen
    const fondoPagina = fila((estrecha ? control : p).getBoundingClientRect().bottom), h = Math.ceil(fondoPagina);
    const b = Math.round(Math.max(estrecha ? 80 : 103, Math.min(estrecha ? 245 : 173, h - fila(titular().bottom) - 54))); // el sol pasa por debajo del texto
    if (w === W && h === H && b === bajo && px === antes && !movido) return;
    bajo = b; clave = "";
    W = lienzo.width = w;
    H = lienzo.height = h;
    lienzo.style.left = `${izq}px`;
    lienzo.style.width = `${w * PX}px`;
    lienzo.style.height = `${fondoPagina * PX}px`; // recorta la última fila: si sobresaliera, aparecería una barra de desplazamiento
    construir();
    ubicar();
    dibujar(quieto.matches ? 0 : performance.now());
  }

  // ── Textos, marcas de los lugares y sol arrastrable (se conservan al cambiar de idioma) ──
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

  const ahora = crear("button", { type: "button" });
  const fuente = crear("a", { href: "https://open-meteo.com/", className: "fuente" });
  const plano = crear("a", { href: "https://www.openstreetmap.org/copyright", textContent: "© OpenStreetMap" });
  control.append(ahora, fuente, plano);
  ahora.addEventListener("click", () => { mover(null); astro.focus(); });

  // El sol está dibujado en el lienzo; este elemento invisible va encima y recibe el arrastre y el teclado
  const astro = crear("div", { className: "astro", tabIndex: 0 });
  Object.entries({ role: "slider", "aria-valuemin": 0, "aria-valuemax": ULTIMO }).forEach(([k, v]) => astro.setAttribute(k, v));
  let agarre = null; // distancia entre el puntero y el centro del sol mientras se arrastra

  function mover(m) {
    anochecio = false;
    estado.minuto = m === null ? null : Math.max(0, Math.min(ULTIMO, m));
    actualizar();
  }
  function ubicar() {
    const p = document.querySelector(".portada");
    if (!W || !p) return;
    const { x, y } = posicion(sol().altura);
    for (const [id, b] of botones) {
      const l = LUGARES[id], bx = l ? xLugar(l) : xEscultura(), by = l ? yLugar(l) - l.alto : piso() - altoEscultura() - 1;
      b.hidden = Boolean(l) && !seVe(l);
      b.style.left = `${(bx + 0.5) * PX + izq - p.offsetLeft}px`;
      b.style.top = `${(by - 3) * PX - p.offsetTop}px`;
      b.dataset.lado = bx < W * 0.3 ? "izq" : bx > W * 0.7 ? "der" : ""; // la etiqueta no se sale de la pantalla
    }
    astro.style.left = `${(x + 0.5) * PX + izq - p.offsetLeft}px`;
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

  // El perro también está en el lienzo; este botón lo acompaña y recibe las caricias
  const perro = crear("button", { type: "button", className: "perro" }), ladrido = crear("span", {});
  perro.append(ladrido);
  let callar = 0;
  perro.addEventListener("click", () => {
    Perro.acariciar();
    perro.classList.add("ladra");
    clearTimeout(callar);
    callar = setTimeout(() => { perro.classList.remove("ladra"); refrescar(); }, 1650);
    refrescar();
  });
  const llamar = (e) => !pausada && Perro.seguir((e.pageX - izq) / PX);
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") llamar(e); });
  addEventListener("pointerdown", llamar);

  // Botones del clima: en el teléfono se despliegan desde uno solo
  const climas = crear("div", { className: "climas" }), lista = crear("div", { className: "opciones" }), desplegar = crear("button", { type: "button", className: "desplegar" });
  const rotulo = crear("p", {}), opciones = [null, ...Object.keys(CLIMAS)].map((modo) => {
    const b = crear("button", { type: "button" });
    b.addEventListener("click", () => { elegirClima(modo); abrir(false); });
    lista.append(b);
    return [modo, b];
  });
  climas.append(rotulo, desplegar, lista);
  climas.setAttribute("role", "group");
  function abrir(si) {
    climas.classList.toggle("abierto", si);
    desplegar.setAttribute("aria-expanded", si);
  }
  abrir(false);
  desplegar.addEventListener("click", () => abrir(!climas.classList.contains("abierto")));
  addEventListener("pointerdown", (e) => { if (!climas.contains(e.target)) abrir(false); });
  climas.addEventListener("keydown", (e) => { if (e.key === "Escape" && climas.classList.contains("abierto")) { abrir(false); desplegar.focus(); } });

  let anochecio = false; // la aurora solo se ve de noche: si es de día, se adelanta la hora y después se devuelve
  function elegirClima(modo) {
    if (modo === "aurora" && sol().altura > -10) { estado.minuto = 100; anochecio = true; }
    else if (modo !== "aurora" && anochecio) { estado.minuto = null; anochecio = false; }
    estado.modo = modo;
    actualizar();
  }

  function actualizar() {
    if (!textos) return;
    const k = estado.clima, m = minuto();
    tiempo.textContent = textos.tiempo(reloj(minutoActual()), k && Math.round(k.temp), k && Math.round(k.viento));
    for (const [id, b] of botones) b.firstChild.textContent = textos.lugares[id];
    ahora.textContent = textos.ahora;
    ahora.hidden = estado.minuto === null;
    fuente.textContent = textos.fuente;
    fuente.hidden = !k;
    perro.setAttribute("aria-label", textos.perro);
    ladrido.textContent = textos.guau;
    rotulo.textContent = textos.clima;
    climas.setAttribute("aria-label", textos.clima);
    desplegar.textContent = estado.modo ? textos.climas[estado.modo] : textos.clima;
    for (const [modo, b] of opciones) { b.textContent = textos.climas[modo ?? "real"]; b.setAttribute("aria-pressed", modo === estado.modo); }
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
    estado, tiempo, control, astro, marcas, perro, climas, arte: { prado, caja, azar },
    pausar(si) { pausada = si; refrescar(); }, iniciar, actualizar,
    repintar() { clave = ""; fundir = true; medir(); refrescar(); }, // al cambiar de sección: las estrellas esquivan el texto nuevo
    traducir(t) { textos = t; actualizar(); medir(); },
  };
})();
