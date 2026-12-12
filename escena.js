// Portada en pixel art: Punta Arenas y el estrecho desde el mirador Cerro de la Cruz, mirando al este.
// El cielo depende de la posición real del sol; la bandera y el humo, del viento actual.
const Escena = (() => {
  const LAT = -53.16, LON = -70.91;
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
    return {
      altura: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)) / RAD,
      azimut: Math.atan2(-Math.cos(dec) * Math.sin(h), Math.sin(dec) * Math.cos(f) - Math.cos(dec) * Math.cos(h) * Math.sin(f)) / RAD,
    };
  }

  // El sol cruza la portada de derecha a izquierda (el norte queda a la izquierda): 00:00 en un borde, 24:00 en el otro.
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
  const TARDE = [196, 132, 160]; // Al atardecer el sol queda detrás del mirador: el este se pone rosado

  function colores({ altura, azimut }) {
    let i = PALETA.findIndex((p) => p[0] > altura);
    if (i < 0) i = PALETA.length - 1;
    const b = PALETA[i], a = PALETA[Math.max(0, i - 1)];
    const t = a === b ? 0 : Math.min(1, (altura - a[0]) / (b[0] - a[0]));
    const res = [1, 2, 3, 4].map((k) => mezcla(a[k], b[k], t));
    if (azimut < 0) res[2] = mezcla(res[2], TARDE, Math.max(0, 1 - Math.abs(altura - 2) / 9) * 0.85);
    const gris = nubosidad() * 0.5;
    return res.map((col, k) => {
      const m = (col[0] + col[1] + col[2]) / 3;
      return mezcla(col, [m * 0.94, m, m * 1.06], k === 3 ? gris * 0.3 : gris);
    });
  }

  // ── Ciudad: se genera una vez por tamaño, con sus colores de pleno día ──
  const TECHOS = ["#b8433a", "#c9574a", "#8f2f2f", "#3f7d5a", "#2f6b62", "#3b6ea5", "#4d8ab8", "#d9a441", "#8a929c", "#a9b0b5", "#c46a35", "#6b4a5e"].map(hex);
  const MUROS = ["#efe6d2", "#e3d3a8", "#cfdcdc", "#f3f0e8", "#e0b98f", "#b9d0bd", "#e8c9c0"].map(hex);
  const horizonte = () => H - 90;
  const costa = () => H - 74;
  const cerca = (y) => (y - costa()) / (H - costa()); // 0 en la costa, 1 a los pies del mirador
  const calle = () => Math.round(W * (W < 260 ? 0.4 : 0.57));
  const mediaCalle = (y) => 1 + cerca(y) * 11;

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
    }
    const lado = w > 13 ? 2 : 1;
    for (let k = 2, i = 0; k < w - 2 - lado && hm > 1; k += lado + (w > 13 ? 4 : 2), i++) {
      const vx = Math.round(x + k), vy = y - hm + (hm > 4 ? 2 : 1);
      caja(g, "#3a4a62", vx, vy, lado, lado);
      if (azar(n * 3 + i) > 0.45) luces.push([vx, vy, lado]);
    }
  }

  function edificio(g, x, y, w, h, color) {
    caja(g, color, x, y - h, w, h);
    caja(g, "rgba(20,24,50,.25)", x + w * 0.7, y - h, w * 0.3, h);
    for (let j = 2; j < h - 1; j += 3) for (let i = 1; i < w - 1; i += 2) {
      caja(g, "#4b5d78", x + i, y - h + j, 1, 1);
      if (azar(x + i * 7 + j * 13) > 0.5) luces.push([Math.round(x + i), Math.round(y - h + j), 1]);
    }
  }

  function catedral(g, x, y) {
    caja(g, "#e2c27c", x - 9, y - 9, 12, 9);
    caja(g, "#a8553f", x - 10, y - 12, 13, 3);
    caja(g, "#edd08c", x, y - 20, 6, 20);
    caja(g, "#c79f5c", x + 4, y - 20, 2, 20);
    caja(g, "#c79f5c", x - 1, y - 21, 8, 1);
    caja(g, "#edd08c", x + 1, y - 24, 4, 3);
    caja(g, "#fff4d2", x + 2, y - 28, 1, 4);
    caja(g, "#fff4d2", x + 1, y - 27, 3, 1);
    caja(g, "#54483f", x + 2, y - 17, 1, 3);
    caja(g, "#54483f", x + 2, y - 3, 2, 3);
    luces.push([x + 2, y - 17, 1], [x + 2, y - 12, 1]);
  }

  function arbol(g, x, y, h) { // cipreses
    for (let r = 0; r < h; r++) {
      const a = Math.max(1, Math.round(Math.sin(((r + 1) / h) * 2.6) * h * 0.34));
      caja(g, "#2c5540", x - a / 2, y - h + r, a, 1);
      if (a > 2) caja(g, "#477a52", x - a / 2, y - h + r, 1, 1);
    }
  }

  function construir() {
    const g = ciudad = lienzoNuevo();
    luces = []; humos = [];
    caja(g, "#6c7a62", 0, costa(), W, H);
    caja(g, "#b9b4a0", 0, costa(), W, 1);
    caja(g, "#70757c", 0, costa() + 1, W, 1); // costanera

    const cx = calle(), cosas = [];
    for (let y = costa() + 5, fila = 0; y < H + 8; fila++) {
      const t = 4 + Math.max(0, cerca(y)) * 19;
      for (const lado of [-1, 1]) {
        let d = mediaCalle(y) + 1 + t * 0.12;
        for (let i = 0; d < W; i++) {
          const n = fila * 211 + i * 3.7 + (lado > 0 ? 97 : 0), w = Math.round(t * (0.85 + azar(n) * 0.5));
          const x = Math.round(lado > 0 ? cx + d : cx - d - w), yy = Math.round(y + (azar(n + 5) - 0.5) * t * 0.2);
          if (x < W && x + w > 0) {
            if (azar(n + 9) < 0.1) cosas.push([yy, () => arbol(g, x + w / 2, yy, Math.round(t * 0.95))]);
            else cosas.push([yy, () => casa(g, x, yy, w, n)]);
          }
          d += w + 1 + Math.round(azar(n + 7) * t * 0.22);
        }
      }
      y += t * 0.56;
    }
    const k = costa();
    cosas.push([k + 15, () => catedral(g, cx - Math.round(W < 260 ? 26 : 48), k + 15)]);
    [[0.12, 6, 9, 8, "#d8d2c4"], [0.3, 5, 8, 11, "#c9b79a"], [0.36, 9, 10, 9, "#dfe3e2"], [0.66, 5, 15, 13, "#2f4660"], [0.74, 8, 8, 10, "#d9c7a2"], [0.9, 6, 10, 7, "#cfd4d6"]]
      .forEach(([fx, dy, w, h, color]) => cosas.push([k + dy, () => edificio(g, Math.round(W * fx), k + dy, w, h, color)]));
    cosas.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());

    for (let y = k + 2; y < H; y++) { // la calle que baja al estrecho
      const m = Math.round(mediaCalle(y));
      caja(g, "#a9a79f", cx - m, y, m * 2 + 1, 1);
      caja(g, "#666b74", cx - m + 1, y, Math.max(1, m * 2 - 1), 1);
      if (m > 2 && Math.floor(Math.log(y - k + 4) * 9) % 2) caja(g, "#e6dfc0", cx, y, 1, 1);
    }
    for (let y = k + 8; y < H - 14; y += 3 + cerca(y) * 14) for (const lado of [-1, 1]) { // faroles
      const x = Math.round(cx + lado * mediaCalle(y)), h = Math.round(3 + cerca(y) * 12);
      caja(g, "#3d444e", x, y - h, 1, h);
      luces.push([x, Math.round(y - h), 1]);
    }
    [[0.35, "#c2493d"], [0.75, "#e9e4d6"]].forEach(([p, color]) => { // autos
      const y = Math.round(k + (H - k) * p), m = mediaCalle(y), w = Math.max(2, Math.round(m * 0.55));
      caja(g, color, cx + (p < 0.5 ? 1 : -m * 0.75), y, w, Math.max(2, w * 0.7));
      caja(g, "#33405a", cx + (p < 0.5 ? 1 : -m * 0.75), y + 1, w, 1);
    });
  }

  // ── Cielo con tramado, estrecho y Tierra del Fuego (solo se rehace si cambia la luz) ──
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

    const isla = mezcla(mezcla(medio, hor, 0.35), [40, 60, 90], 0.25);
    for (let x = 0; x < W; x++) {
      const h = Math.round(3 + 1.6 * Math.sin(x / 37 + 1) + 1.1 * Math.sin(x / 13));
      caja(g, rgb(isla), x, hz - h, 1, h);
    }
    const mar = mezcla(mezcla(medio, hor, 0.3), [22, 80, 112].map((v, i) => v * luz[i] / 255), 0.5);
    for (let y = hz; y < costa(); y++) caja(g, rgb(mezcla(mezcla(mar, hor, 0.3), mar, (y - hz) / 10)), 0, y, W, 1);
    // El reflejo crece desde el horizonte a medida que el sol baja, y se apaga cuando se esconde
    const tope = (v) => Math.max(0, Math.min(1, v));
    const bajo = luna ? 0.65 : tope((45 - s.altura) / 42);
    const fuerza = bajo * bajo * (3 - 2 * bajo) * tope((sube + 3) / (luna ? 14 : 5));
    for (let y = hz; y < costa(); y++) {
      const fila = y - hz, a = 2 + fila * 0.4;
      g.globalAlpha = 0.75 * fuerza * tope((fuerza * 22 - fila) / 6);
      for (let i = 0; i < 4; i++) caja(g, luna ? "#c8d4f0" : "#ffe0a0", sx + (azar(y * 9 + i) - 0.5) * a * 2, y, 2, 1);
    }
    g.globalAlpha = 1;

    // La luz del momento tiñe la ciudad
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

  // Bandera de Magallanes: cielo azul con la Cruz del Sur, montañas nevadas y pampa amarilla
  function bandera(x, y, t, f, luz) {
    const l = (h) => rgb(hex(h).map((v, i) => v * luz[i] / 255));
    const azul = l("#2456a8"), blanco = l("#ffffff"), oro = l("#f2bf34"), LARGO = 27;
    const estrellas = ["9,2", "9,6", "7,4", "12,4", "11,5"];
    for (let i = 0; i < LARGO; i++) {
      const px = Math.round(x + i * (0.45 + 0.55 * f));
      const dy = Math.round(i * (1 - f) * 0.75 + Math.sin(i / 3.6 - t * (2 + f * 8)) * (0.6 + f * 1.6) * (i / LARGO));
      const cumbre = 9 + Math.abs((i % 8) - 4) * 0.8;
      for (let j = 0; j < 17; j++) {
        caja(c, estrellas.includes(`${i},${j}`) ? blanco : j < cumbre ? azul : j < cumbre + 2 ? blanco : oro, px, y + j + dy, 1, 1);
      }
    }
  }

  function letrero(x, y, luz) {
    const l = (h) => rgb(hex(h).map((v, i) => v * luz[i] / 255));
    caja(c, l("#2b2024"), x - 1, y - 97, 5, 97);
    caja(c, l("#a5774f"), x, y - 96, 3, 96);
    caja(c, l("#6f4c33"), x + 2, y - 96, 1, 96);
    [["#e9e2cc", 1, 20], ["#d9a441", -1, 18], ["#c9574a", 1, 17], ["#4d8ab8", -1, 21], ["#e9e2cc", 1, 22], ["#3f7d5a", -1, 16]].forEach(([color, lado, w], i) => {
      const ay = y - 93 + i * 7, ax = lado > 0 ? x - 3 : x + 6 - w;
      caja(c, l("#2b2024"), ax - 1, ay - 1, w + 2, 7);
      caja(c, l(color), ax, ay, w, 5);
      const punta = lado > 0 ? ax + w : ax - 1;
      caja(c, l(color), punta, ay + 1, 1, 3);
      caja(c, l(color), punta + lado, ay + 2, 1, 1);
      for (let k = 3; k < w - 3; k += 1 + Math.ceil(azar(i * 9 + k) * 2)) caja(c, l("#2d2a33"), ax + k, ay + 2, 1, 1);
    });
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
      caja(c, rgb(mezcla(cols[2], [255, 255, 255], 0.3)), azar(i + 40) * W, hz + 2 + azar(i + 80) * 12, 2 + azar(i) * 3, 1);
    }
    c.globalAlpha = 1;

    barco((t * 0.9 + W * 0.5) % (W + 60) - 40, hz + 4, 26, "#b8433a", luz, noche);
    barco(W * 0.82, hz + 9, 13, "#2f5f8f", luz, noche);
    barco(W * 0.16, hz + 8, 9, "#d9772f", luz, noche);
    const madera = rgb([122, 104, 92].map((v, i) => v * luz[i] / 255)), mx = Math.round(W * (W < 260 ? 0.09 : 0.24)); // muelle
    caja(c, madera, mx, costa() - 7, 3, 7);
    caja(c, madera, mx - 9, costa() - 8, 14, 2);
    c.drawImage(tenida.canvas, 0, 0); // la ciudad tapa a los barcos

    humos.forEach(([x, y, n]) => {
      for (let k = 0; k < 6; k++) {
        const v = (t * 0.55 + k / 6 + azar(n)) % 1;
        c.globalAlpha = (1 - v) * 0.5;
        caja(c, rgb([226, 228, 232].map((q, i) => q * luz[i] / 255)), x + v * (3 + f * 24), y - v * (14 - f * 9), 1 + v * 2, 1 + v * 2);
      }
    });
    c.globalAlpha = 1;

    // Baranda del mirador; abajo se funde con el fondo de la página
    const chico = W < 260, piso = H - (chico ? 27 : 17);
    const fx = Math.round(W * (chico ? 0.6 : 0.79)), lx = Math.round(W * (chico ? 0.86 : 0.91));
    const metal = rgb([205, 210, 216].map((v, i) => v * luz[i] / 255));
    caja(c, metal, fx, piso - 92, 1, 92);
    caja(c, metal, fx - 1, piso - 93, 3, 1);
    bandera(fx + 1, piso - 91, t, f, luz);
    letrero(lx, piso + (chico ? 38 : 30), luz); // asoma desde abajo para no tapar el sol ni la luna
    caja(c, "#0f1519", 0, piso, W, H - piso);
    caja(c, "#0f1519", 0, piso - 8, W, 1);
    for (let x = 4; x < W; x += 12) caja(c, "#0f1519", x, piso - 8, 1, 8);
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
    estado, tiempo, control, astro, iniciar, actualizar,
    traducir(t) { textos = t; actualizar(); medir(); },
  };
})();
