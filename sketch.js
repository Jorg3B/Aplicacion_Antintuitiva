let video, handPose, bodyPose;
let hands = [],
  poses = [];
let mlReady = { hand: false, body: false };

// ESTADOS DEL SISTEMA
const ST_INICIO = 0; // Esperando click en botón HTML
const ST_JUGANDO = 1; // Usuario interactuando
const ST_CARGANDO = 2; // Rueda girando (La esperanza)
const ST_ERROR = 3; // El mensaje rojo (La frustración)

let estadoGlobal = ST_INICIO;
let juegoActual = 0;
const JUEGOS = [1, 3, 4, 5, 6]; // IDs de minijuegos

// Variables de Control
let contadores = { clicks: 0, mano: 0, perfil: 0, caos: 0 };
let timers = { inicio: 0, animacion: 0 };
let mensajeError = "";
let anguloCarga = 0;

// Variables Laberinto
// Posición inicial segura (arriba a la izquierda)
let textoMaze = { x: 100, y: 50, dragging: false };
let paredes = [];

const EXCUSAS = [
  "ERROR 503: SERVICIO NO DISPONIBLE",
  "FALLO EN LA AUTENTICACIÓN DEL TOKEN",
  "TIEMPO DE ESPERA AGOTADO",
  "SOLICITUD RECHAZADA POR EL SERVIDOR",
  "ERROR DE SINTAXIS EN LA PETICIÓN",
  "NO SE PUEDE VERIFICAR LA IDENTIDAD",
  "CONFLICTO DE RECURSOS (409)",
  "ANCHO DE BANDA EXCEDIDO",
  "REINTENTE MÁS TARDE",
];

function setup() {
  let cnv = createCanvas(480, 360);
  cnv.parent("game-container");

  video = createCapture(VIDEO);
  video.size(width, height);
  video.hide();

  let opt = { flipped: true };
  handPose = ml5.handPose(video, opt, () => {
    mlReady.hand = true;
    handPose.detectStart(video, (r) => (hands = r));
  });
  bodyPose = ml5.bodyPose(video, opt, () => {
    mlReady.body = true;
    bodyPose.detectStart(video, (r) => (poses = r));
  });

  textAlign(CENTER, CENTER);

  // --- LABERINTO CORREGIDO Y AMPLIO ---
  // Definimos paredes fijas que dejan pasillos anchos para texto largo.
  // El canvas mide 480 de ancho. Dejamos huecos de ~200px.
  paredes = [
    // Pared Superior: Bloquea la izquierda, deja paso a la derecha.
    { x: 0, y: 120, w: 280, h: 20 },
    // Pared Inferior: Bloquea la derecha, deja paso a la izquierda.
    { x: 200, y: 240, w: 280, h: 20 },
  ];
}

// Función llamada desde HTML
window.iniciarP5 = function () {
  siguienteJuego();
};

function draw() {
  background(255); // FONDO BLANCO PURO

  // Carga inicial de drivers
  if ((!mlReady.hand || !mlReady.body) && estadoGlobal !== ST_INICIO) {
    fill(0);
    textSize(12);
    text("INICIALIZANDO DRIVERS...", width / 2, height / 2);
    if (millis() > 8000) mlReady = { hand: true, body: true }; // Bypass seguridad
    return;
  }

  // --- MÁQUINA DE ESTADOS ---
  if (estadoGlobal === ST_JUGANDO) {
    switch (juegoActual) {
      case 1:
        jugarClicks();
        break;
      case 3:
        jugarMano();
        break;
      case 4:
        jugarPerfil();
        break;
      case 5:
        jugarLaberinto();
        break;
      case 6:
        jugarAgitar();
        break;
    }
  } else if (estadoGlobal === ST_CARGANDO) {
    dibujarRuedaDeCarga();
    if (millis() > timers.inicio + 2000) {
      estadoGlobal = ST_ERROR;
      timers.inicio = millis();
      mensajeError = random(EXCUSAS);
    }
  } else if (estadoGlobal === ST_ERROR) {
    dibujarPantallaError();
    if (millis() > timers.inicio + 2500) {
      siguienteJuego();
    }
  }
}

// -----------------------------------------------------------
// LÓGICA DE TRANSICIÓN
// -----------------------------------------------------------
function siguienteJuego() {
  let nuevo;
  do {
    nuevo = random(JUEGOS);
  } while (nuevo === juegoActual && JUEGOS.length > 1);
  juegoActual = nuevo;

  // Resetear valores
  contadores = { clicks: 0, mano: 0, perfil: 0, caos: 0 };
  // Resetear posición del texto del laberinto a una zona segura
  textoMaze = { x: 100, y: 50, dragging: false };
  estadoGlobal = ST_JUGANDO;
  actualizarEstadoHTML("ESPERANDO ENTRADA DE USUARIO...");
}

function tareaCompletada() {
  estadoGlobal = ST_CARGANDO;
  timers.inicio = millis();
  actualizarEstadoHTML("PROCESANDO SOLICITUD...");
}

// -----------------------------------------------------------
// VISUALES DE SISTEMA
// -----------------------------------------------------------
function dibujarRuedaDeCarga() {
  push();
  translate(width / 2, height / 2);
  rotate(anguloCarga);
  noFill();
  stroke(0);
  strokeWeight(3);
  arc(0, 0, 50, 50, 0, PI + HALF_PI);
  anguloCarga += 0.15;
  pop();
  noStroke();
  fill(0);
  textSize(14);
  text("VERIFICANDO...", width / 2, height / 2 + 50);
}

function dibujarPantallaError() {
  fill(255, 0, 0);
  textSize(20);
  text("⚠ ERROR DEL SISTEMA", width / 2, height / 2 - 20);
  fill(0);
  textSize(14);
  text(mensajeError, width / 2, height / 2 + 20);
  let p = map(millis(), timers.inicio, timers.inicio + 2500, 0, width);
  noStroke();
  fill(255, 0, 0);
  rect(0, height - 5, p, 5);
}

// -----------------------------------------------------------
// MINIJUEGOS
// -----------------------------------------------------------
function jugarClicks() {
  rectMode(CENTER);
  noFill();
  stroke(0);
  strokeWeight(2);
  rect(width / 2, height / 2, 200, 60);
  noStroke();
  fill(0);
  textSize(16);
  text("CONFIRMAR ACCESO", width / 2, height / 2);
  textSize(12);
  text(
    `Verificación manual: ${contadores.clicks}/5`,
    width / 2,
    height / 2 + 50
  );
}

function jugarMano() {
  verificarMano();
  noStroke();
  fill(200);
  rect(0, height - 10, width, 10);
  fill(0);
  rect(0, height - 10, map(contadores.mano, 0, 60, 0, width), 10);
  fill(0);
  textSize(16);
  text("ESCANEO BIOMÉTRICO: PALMA", width / 2, height / 2);
  textSize(12);
  text(
    contadores.mano > 0 ? "Escaneando..." : "Muestre palma ante el sensor",
    width / 2,
    height / 2 + 25
  );
}

function jugarPerfil() {
  verificarPerfil();
  noStroke();
  fill(200);
  rect(0, height - 10, width, 10);
  fill(0);
  rect(0, height - 10, map(contadores.perfil, 0, 60, 0, width), 10);
  fill(0);
  textSize(16);
  text("PRUEBA DE VITALIDAD: PERFIL", width / 2, height / 2);
  textSize(12);
  text(
    contadores.perfil > 0 ? "Analizando..." : "Gire el rostro lateralmente",
    width / 2,
    height / 2 + 25
  );
}

function jugarLaberinto() {
  // Paredes negras sólidas
  noStroke();
  fill(0);
  for (let p of paredes) rect(p.x, p.y, p.w, p.h);

  // Meta (Cuadro gris) en la esquina inferior derecha
  stroke(0);
  noFill();
  rect(350, 280, 100, 60);
  noStroke();
  fill(0);
  textSize(12);
  text("META", 400, 310);

  // Lógica de arrastre
  if (textoMaze.dragging) {
    textoMaze.x = mouseX;
    textoMaze.y = mouseY;
    cursor(HAND);
  } else {
    cursor(ARROW);
  }

  // --- COLISIONES AJUSTADAS ---
  // La frase "VE HACIA LA META" es larga. Aumentamos el ancho del hitbox.
  // hitboxW es la mitad del ancho total. 110 * 2 = 220px de ancho aprox.
  let hitboxW = 110,
    hitboxH = 12;
  let choco = false;
  for (let p of paredes) {
    if (
      textoMaze.x - hitboxW < p.x + p.w &&
      textoMaze.x + hitboxW > p.x &&
      textoMaze.y - hitboxH < p.y + p.h &&
      textoMaze.y + hitboxH > p.y
    )
      choco = true;
  }

  // Reset al chocar
  if (choco) {
    textoMaze.x = 100;
    textoMaze.y = 50; // Volver a zona segura inicial
    textoMaze.dragging = false;
    actualizarEstadoHTML("ERROR: COLISIÓN CON LÍMITES. REINICIANDO TRAYECTO.");
  } else {
    if (textoMaze.dragging) actualizarEstadoHTML("MOVIENDO OBJETO...");
  }

  // Dibujar texto (El jugador)
  fill(0);
  textSize(14);
  text("VE HACIA LA META", textoMaze.x, textoMaze.y);

  // Condición de victoria (Centro del texto dentro de la meta)
  if (textoMaze.x > 350 && textoMaze.y > 280) tareaCompletada();
}

function jugarAgitar() {
  fill(0);
  textSize(16);
  text("GENERACIÓN DE ENTROPÍA", width / 2, height / 2 - 20);
  textSize(12);
  text("Mueva el cursor aleatoriamente", width / 2, height / 2 + 10);
  let vel = dist(mouseX, mouseY, pmouseX, pmouseY);
  contadores.caos += vel;
  contadores.caos -= 5;
  contadores.caos = constrain(contadores.caos, 0, 2000);
  noStroke();
  fill(200);
  rect(0, height - 10, width, 10);
  fill(0);
  rect(0, height - 10, map(contadores.caos, 0, 2000, 0, width), 10);
  if (contadores.caos >= 2000) tareaCompletada();
}

// -----------------------------------------------------------
// INPUTS
// -----------------------------------------------------------
function mousePressed() {
  if (estadoGlobal !== ST_JUGANDO) return;

  // Clicks
  if (juegoActual === 1 && mouseButton === LEFT) {
    if (abs(mouseX - width / 2) < 100 && abs(mouseY - height / 2) < 30) {
      contadores.clicks++;
      if (contadores.clicks >= 5) tareaCompletada();
    }
  }
  // Laberinto - Click para arrastrar
  if (juegoActual === 5) {
    // Aumentamos el radio de detección del click para facilitar agarrar el texto largo
    if (dist(mouseX, mouseY, textoMaze.x, textoMaze.y) < 80)
      textoMaze.dragging = true;
  }
}

function mouseReleased() {
  if (juegoActual === 5) textoMaze.dragging = false;
}

// --- IA HELPERS ---
function verificarMano() {
  if (hands.length) {
    let kp = hands[0].keypoints,
      open = 0;
    [4, 8, 12, 16, 20].forEach((t) => {
      if (kp[t].y < kp[t - 2].y) open++;
    });
    if (open >= 4) contadores.mano++;
    else contadores.mano = 0;
    if (contadores.mano > 60) tareaCompletada();
  }
}

function verificarPerfil() {
  if (poses.length && poses[0].keypoints[3] && poses[0].keypoints[4]) {
    let dif = Math.abs(
      poses[0].keypoints[3].confidence - poses[0].keypoints[4].confidence
    );
    if (dif > 0.15) contadores.perfil++;
    else if (contadores.perfil > 0) contadores.perfil--;
    if (contadores.perfil > 60) tareaCompletada();
  }
}

function actualizarEstadoHTML(txt) {
  let el = document.getElementById("sys-status");
  if (el) el.innerText = txt;
}
