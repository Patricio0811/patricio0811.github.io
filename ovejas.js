// Juego: el perro junta las ovejas y las lleva al corral antes de que se acabe el tiempo.
// Las ovejas huyen del perro, se agrupan entre ellas y entran solas si pasan cerca de la puerta.
const Ovejas = (() => {
  const TOTAL = 10, SEGUNDOS = 60, GUARDADO = "ovejas-mejor", PUERTA = 21;
  const { prado, caja, azar } = Escena.arte;
  const crear = (tag, props, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
  const OVEJA = [
    "....WWWWWW.......",
    "..WWWWWWWWWW.....",
    ".WWWWSWWWWWWWDD..",
    ".WWWWWWWWSWWWDDD.",
    "WWSWWWWWWWWWDDEDD",
    "WWWWWWSWWWWWWDDDD",
    "WWWWWWWWWWWWW.DD.",
    ".WWSSWWWSSSWW....",
    "..SSSSSSSSSS.....",
  ];
  const LANA = { W: "#f3efe4", S: "#cfc8b8", D: "#3a3436", E: "#f3efe4" };

  const boton = crear("button", { type: "button", className: "jugar" });
  const cuenta = crear("p", {}), reloj = crear("p", {}), cerrar = crear("button", { type: "button", className: "boton" });
  const lienzo = crear("canvas", { tabIndex: 0 }), c = lienzo.getContext("2d");
  const titulo = crear("h2", { id: "titulo-ovejas" }), texto = crear("p", {}), mejor = crear("p", {}), empezar = crear("button", { type: "button", className: "boton principal" });
  const cartel = crear("div", { className: "cartel" }, titulo, texto, mejor, empezar);
  const ventana = crear("dialog", { className: "juego" }, crear("div", { className: "marcador" }, cuenta, reloj, cerrar), crear("div", { className: "campo" }, lienzo, cartel));
  ventana.setAttribute("aria-labelledby", titulo.id);
  document.body.append(ventana);

  let textos = null, W = 0, H = 0, PX = 3, campo = null, corral = null;
  let perro = null, rebano = [], meta = null, teclas = new Set(), queda = 0, jugando = false, resultado = null, ladra = 0, cuadro = 0, antes = 0;
  const record = () => { try { return Number(localStorage.getItem(GUARDADO)) || 0; } catch { return 0; } };
  const adentro = () => rebano.filter((o) => o.dentro).length;
  const limite = (v, a, b) => Math.max(a, Math.min(b, v));

  // ── Campo y corral ──
  function medir() {
    const ancho = Math.min(innerWidth - 24, 1500), alto = innerHeight - 100, dpr = devicePixelRatio || 1;
    PX = Math.max(1, Math.round(Math.sqrt(ancho * alto / 62000) * dpr)) / dpr; // el campo mide parecido en cualquier pantalla
    W = lienzo.width = Math.floor(ancho / PX);
    H = lienzo.height = Math.floor(alto / PX);
    lienzo.style.width = `${W * PX}px`;
    lienzo.style.height = `${H * PX}px`;
    // De lado, el corral va a la derecha con la puerta a la izquierda; en vertical, arriba con la puerta abajo
    const vertical = H > W;
    corral = vertical ? { x0: W / 2 - 46, x1: W / 2 + 46, y0: 20, y1: 84, px: W / 2, py: 84, ux: 0, uy: -1 } : { x0: W - 82, x1: W - 8, y0: H / 2 - 42, y1: H / 2 + 46, px: W - 82, py: H / 2 + 2, ux: 1, uy: 0 };
    campo = crear("canvas", { width: W, height: H });
    const g = campo.getContext("2d");
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) caja(g, prado(x / 30 + 20, y / 22 + 40, x * 3.1 + y * 17), x, y, 1, 1);
    for (let i = 0; i < W * H / 420; i++) { // matas y flores
      const x = azar(i + 0.4) * W, y = azar(i + 300.4) * H;
      if (i % 3) { caja(g, "#3d6436", x, y, 3, 1); caja(g, "#5d8a48", x, y - 1, 2, 1); } else caja(g, ["#f1eee4", "#e6c94a", "#c98fc0"][i % 9 / 3], x, y, 1, 1);
    }
    const { x0, x1, y0, y1 } = corral;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (azar(x * 2.3 + y * 7.1) > 0.25) caja(g, azar(x + y * 3) > 0.6 ? "#b09a63" : "#a08a56", x, y, 1, 1); // tierra pisada
  }
  const enCorral = (x, y) => x > corral.x0 && x < corral.x1 && y > corral.y0 && y < corral.y1;
  const enPuerta = (x, y) => corral.ux ? Math.abs(y - corral.py) < PUERTA : Math.abs(x - corral.px) < PUERTA;
  function cerco(delante) { // delante: lo que tapa a los animales de adentro
    const { x0, x1, y0, y1 } = corral;
    const poste = (x, y) => { caja(c, "#8a5a34", x - 1, y - 9, 2, 10); caja(c, "#b98553", x - 1, y - 9, 1, 10); };
    const tramo = (xa, ya, xb, yb) => {
      const largo = Math.hypot(xb - xa, yb - ya), n = Math.max(1, Math.round(largo / 11));
      if (ya === yb) for (const dy of [-7, -3]) caja(c, "#a06c40", xa, ya + dy, xb - xa, 1);
      else for (const dx of [0]) caja(c, "#a06c40", xa + dx, ya - 7, 1, yb - ya);
      for (let i = 0; i <= n; i++) poste(xa + (xb - xa) * i / n, ya + (yb - ya) * i / n);
    };
    if (!delante) {
      tramo(x0, y0, x1, y0);
      tramo(x1, y0, x1, y1);
      if (corral.ux) { tramo(x0, y0, x0, corral.py - PUERTA); tramo(x0, corral.py + PUERTA, x0, y1); } else tramo(x0, y0, x0, y1);
    } else if (corral.ux) tramo(x0, y1, x1, y1);
    else { tramo(x0, y1, corral.px - PUERTA, y1); tramo(corral.px + PUERTA, y1, x1, y1); }
  }

  // ── Partida ──
  function preparar() {
    medir();
    perro = { x: corral.ux ? W * 0.62 : W / 2, y: corral.ux ? H / 2 : H * 0.45, lado: -1, recorrido: 0, anda: false };
    meta = null; teclas.clear(); ladra = 0;
    const giro = Math.random() * 99;
    rebano = Array.from({ length: TOTAL }, (_, i) => ({
      x: corral.ux ? W * (0.1 + azar(i + giro) * 0.36) : W * (0.14 + azar(i + giro) * 0.72),
      y: corral.ux ? H * (0.18 + azar(i + giro + 50) * 0.7) : H * (0.6 + azar(i + giro + 50) * 0.32),
      vx: 0, vy: 0, lado: i % 2 ? 1 : -1, n: i * 7.3, paso: 0, dentro: false,
    }));
    queda = SEGUNDOS;
  }
  function comenzar() {
    preparar();
    resultado = null;
    jugando = true;
    cartel.hidden = true;
    lienzo.focus();
    anotar();
  }
  function terminar() {
    jugando = false;
    const n = adentro(), puntos = n * 10 + (n === TOTAL ? Math.ceil(queda) : 0), previo = record();
    resultado = { n, puntos, nuevo: puntos > previo };
    if (resultado.nuevo) try { localStorage.setItem(GUARDADO, puntos); } catch { /* sin almacenamiento no se guarda el récord */ }
    cartel.hidden = false;
    escribir();
    empezar.focus();
  }
  function anotar() {
    cuenta.textContent = textos.cuenta(adentro(), TOTAL);
    reloj.textContent = textos.tiempo(Math.ceil(queda));
    reloj.classList.toggle("apuro", jugando && queda < 10);
  }
  function escribir() {
    boton.textContent = textos.abrir;
    cerrar.textContent = textos.cerrar;
    lienzo.setAttribute("aria-label", textos.campo);
    titulo.textContent = resultado ? textos.final(resultado.n, TOTAL) : textos.abrir;
    texto.textContent = resultado ? textos.puntos(resultado.puntos) : textos.ayuda(SEGUNDOS, matchMedia("(pointer: coarse)").matches);
    mejor.textContent = resultado?.nuevo ? textos.nuevo : record() ? textos.mejor(record()) : "";
    empezar.textContent = resultado ? textos.otra : textos.empezar;
    anotar();
  }

  function mover(a, dx, dy, pasa) { // el cerco no se atraviesa, salvo por la puerta si pasa
    for (const [nx, ny] of [[a.x + dx, a.y + dy], [a.x + dx, a.y], [a.x, a.y + dy]]) {
      if (enCorral(nx, ny) && !(pasa && enPuerta(a.x, a.y))) continue;
      a.x = limite(nx, 12, W - 12);
      a.y = limite(ny, 14, H - 2);
      return;
    }
  }
  function avanzar(dt) {
    queda = Math.max(0, queda - dt);
    ladra = Math.max(0, ladra - dt);
    const tx = (teclas.has("ArrowRight") ? 1 : 0) - (teclas.has("ArrowLeft") ? 1 : 0), ty = (teclas.has("ArrowDown") ? 1 : 0) - (teclas.has("ArrowUp") ? 1 : 0);
    if (tx || ty) meta = [perro.x + tx * 30, perro.y + ty * 30];
    const dx = (meta?.[0] ?? perro.x) - perro.x, dy = (meta?.[1] ?? perro.y) - perro.y, lejos = Math.hypot(dx, dy);
    perro.anda = lejos > 2;
    if (perro.anda) {
      const paso = Math.min(lejos, 135 * dt);
      mover(perro, dx / lejos * paso, dy / lejos * paso, false);
      perro.recorrido += paso;
      if (Math.abs(dx) > 2) perro.lado = Math.sign(dx);
    }
    const alcance = ladra > 0 ? 78 : 46;
    for (const o of rebano) {
      let ax = 0, ay = 0;
      if (o.dentro) { // pasea por el corral
        o.n += dt * 0.3;
        const k = Math.floor(o.n), mx = corral.x0 + 14 + azar(k * 3.1 + o.paso) * (corral.x1 - corral.x0 - 28), my = corral.y0 + 14 + azar(k * 5.7 + o.paso) * (corral.y1 - corral.y0 - 18);
        const d = Math.hypot(mx - o.x, my - o.y);
        if (d > 3) { ax = (mx - o.x) / d * 18; ay = (my - o.y) / d * 18; }
      } else {
        const px = o.x - perro.x, py = o.y - perro.y, d = Math.hypot(px, py) || 1, miedo = d < alcance ? (1 - d / alcance) * 150 + 22 : 0;
        ax = px / d * miedo; ay = py / d * miedo;
        o.n += dt * 0.4;
        if (!miedo && azar(Math.floor(o.n)) > 0.6) { const a = azar(Math.floor(o.n) + 0.5) * 6.28; ax = Math.cos(a) * 9; ay = Math.sin(a) * 9; } // pasta
        let gx = 0, gy = 0, vecinas = 0;
        for (const q of rebano) if (q !== o && !q.dentro) {
          const qx = q.x - o.x, qy = q.y - o.y, e = Math.hypot(qx, qy) || 1;
          if (e < 15) { ax -= qx / e * (15 - e) * 4; ay -= qy / e * (15 - e) * 4; }
          if (e < 70) { gx += qx; gy += qy; vecinas++; }
        }
        if (vecinas && miedo) { const e = Math.hypot(gx, gy) || 1; ax += gx / e * 20; ay += gy / e * 20; }
        ax += Math.max(0, 24 - o.x) * 5 - Math.max(0, o.x - W + 24) * 5; // se alejan de las orillas
        ay += Math.max(0, 28 - o.y) * 5 - Math.max(0, o.y - H + 16) * 5;
        const ex = corral.px + corral.ux * 16 - o.x, ey = corral.py + corral.uy * 16 - o.y, e = Math.hypot(ex, ey);
        if (e < 58) { ax += ex / e * 46; ay += ey / e * 46; } // la puerta las llama
      }
      const v = Math.hypot(ax, ay), tope = o.dentro ? 18 : 92, f = v > tope ? tope / v : 1, s = Math.min(1, dt * 7);
      o.vx += (ax * f - o.vx) * s; o.vy += (ay * f - o.vy) * s;
      if (o.dentro) { o.x = limite(o.x + o.vx * dt, corral.x0 + 4, corral.x1 - 4); o.y = limite(o.y + o.vy * dt, corral.y0 + 6, corral.y1 - 3); }
      else {
        mover(o, o.vx * dt, o.vy * dt, true);
        if (enCorral(o.x, o.y)) { o.dentro = true; o.paso = o.n; }
      }
      o.anda = Math.hypot(o.vx, o.vy) > 5;
      if (Math.abs(o.vx) > 4) o.lado = Math.sign(o.vx);
    }
    anotar();
    if (!queda || adentro() === TOTAL) terminar();
  }

  // ── Dibujo ──
  function oveja(o, t) {
    const x = Math.round(o.x), y = Math.round(o.y), salta = o.anda && Math.sin(t * 16 + o.n) > 0 ? 1 : 0;
    const pon = (color, dx, dy, w, h) => caja(c, color, o.lado > 0 ? x + dx : x - dx - w + 1, y + dy, w, h);
    sombra(x, y, 14);
    [-6, -3, 1, 3].forEach((dx, i) => pon(LANA.D, dx, -3, 1, 3 - (o.anda && (i % 2 === salta) ? 1 : 0)));
    OVEJA.forEach((fila, j) => [...fila].forEach((v, i) => { if (LANA[v]) pon(LANA[v], i - 8, j - 11 - salta, 1, 1); }));
  }
  function sombra(x, y, ancho) {
    c.globalAlpha = 0.28;
    caja(c, "#10200f", x - ancho / 2, y - 1, ancho, 2);
    c.globalAlpha = 1;
  }
  function dibujar(t) {
    c.drawImage(campo, 0, 0);
    cerco(false);
    const todos = [...rebano, perro].sort((a, b) => a.y - b.y);
    const gana = resultado?.n === TOTAL;
    for (const a of todos) {
      if (a !== perro) { if (a.dentro) oveja(a, t); continue; }
    }
    cerco(true);
    for (const a of todos) {
      if (a !== perro) { if (!a.dentro) oveja(a, t); continue; }
      sombra(perro.x, perro.y, 20);
      Perro.pintar((color, x, y, w, h) => caja(c, color, x, y, w, h), { x: perro.x, suelo: Math.round(perro.y), lado: perro.lado, pose: gana ? "feliz" : jugando && perro.anda ? "camina" : "sentado", t, recorrido: perro.recorrido });
      if (ladra > 0) for (const [dx, dy, w, h] of [[15, -15, 1, 3], [17, -11, 3, 1], [15, -7, 1, 3]]) caja(c, "#fff6d8", perro.lado > 0 ? perro.x + dx : perro.x - dx - w + 1, perro.y + dy, w, h);
    }
  }
  function ciclo(ms) {
    const dt = Math.min(0.05, (ms - antes) / 1000);
    antes = ms;
    if (jugando) avanzar(dt);
    dibujar(ms / 1000);
    cuadro = ventana.open ? requestAnimationFrame(ciclo) : 0;
  }

  // ── Controles: cursor, dedo o flechas (también WASD); clic o espacio para ladrar ──
  const apuntar = (e) => { const r = lienzo.getBoundingClientRect(); meta = [(e.clientX - r.left) / PX, (e.clientY - r.top) / PX + 6]; };
  const ladrar = () => { if (jugando && !ladra) ladra = 0.6; };
  lienzo.addEventListener("pointermove", (e) => { if (jugando) apuntar(e); });
  lienzo.addEventListener("pointerdown", (e) => { if (!jugando) return; apuntar(e); if (e.pointerType === "mouse") ladrar(); else lienzo.setPointerCapture(e.pointerId); });
  const LETRAS = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" };
  const tecla = (e) => LETRAS[e.key.toLowerCase()] ?? e.key;
  lienzo.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === " ") ladrar(); else if (tecla(e).startsWith("Arrow")) teclas.add(tecla(e)); else return;
    e.preventDefault();
  });
  lienzo.addEventListener("keyup", (e) => { if (teclas.delete(tecla(e)) && !teclas.size) meta = null; });
  lienzo.addEventListener("blur", () => teclas.clear());

  boton.addEventListener("click", () => {
    resultado = null; jugando = false;
    Escena.pausar(true);
    ventana.showModal();
    preparar();
    cartel.hidden = false;
    escribir();
    empezar.focus();
    antes = performance.now();
    if (!cuadro) cuadro = requestAnimationFrame(ciclo);
  });
  empezar.addEventListener("click", comenzar);
  cerrar.addEventListener("click", () => ventana.close());
  ventana.addEventListener("close", () => { jugando = false; Escena.pausar(false); });
  addEventListener("resize", () => { // al girar el teléfono cambia el campo: la partida vuelve a empezar
    if (!ventana.open || (Math.abs(W * PX - Math.min(innerWidth - 24, 1500)) < 8 && innerHeight - 100 >= H * PX - 8 && innerHeight - 100 < H * PX * 1.25)) return;
    jugando = false; resultado = null;
    preparar();
    cartel.hidden = false;
    escribir();
  });

  return { boton, traducir(t) { textos = t; escribir(); }, get partida() { return { W, H, PX, corral, perro, rebano, queda, jugando }; } };
})();
