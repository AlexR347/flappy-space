const canvas = document.getElementById('flappyCanvas');
const ctx = canvas.getContext('2d');
const hud = document.getElementById('marcador-hud');
const menuOverlay = document.getElementById('menu-overlay');
const tiendaOverlay = document.getElementById('tienda-overlay');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// --- ESTADOS Y PERSISTENCIA ---
let puntos = 0;
let mejorPuntuacion = parseInt(localStorage.getItem('mejorPuntuacion')) || 0;
let monedasTotales = parseInt(localStorage.getItem('monedasTotales')) || 0;
let skinsComprados = JSON.parse(localStorage.getItem('skinsComprados')) || ['amarillo'];
let juegoActivo = false; 
let enMenu = true;
let esperandoPrimerClic = false;

let invencible = false;
let vidasExtra = 0;

const pajaro = {
    x: 150, y: canvas.height / 2,
    radio: 18, gravedad: 0.6, impulso: -10, velocidad: 0,
    skinActivo: localStorage.getItem('skinEquipado') || 'amarillo'
};

const coloresSkins = {
    amarillo: { cuerpo: '#FFD700', pico: '#FF8C00', ala: '#F0E68C', fenix: false },
    rojo: { cuerpo: '#ff4d4d', pico: '#333', ala: '#b30000', fenix: true },
    azul: { cuerpo: '#33ccff', pico: '#FF8C00', ala: '#0077b3', fenix: true }
};

let tuberias = [], monedas = [], nubes = [], vegetacion = [], particulas = [];

// --- MOTOR DE SONIDO ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(freq, type, duration, vol) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + duration);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + duration);
}

// --- TIENDA ---
function abrirTienda() { menuOverlay.style.display = 'none'; tiendaOverlay.style.display = 'flex'; actualizarVisualTienda(); }
function cerrarTienda() { tiendaOverlay.style.display = 'none'; menuOverlay.style.display = 'flex'; }

function actualizarVisualTienda() {
    skinsComprados.forEach(s => {
        const item = document.getElementById(`item-${s}`);
        if(item) {
            item.classList.add('comprado');
            item.querySelector('button').innerText = (pajaro.skinActivo === s) ? "EQUIPADO" : "EQUIPAR";
            item.querySelector('button').style.background = "#2ecc71";
        }
    });
}

function comprarSkin(nombre, precio) {
    if (skinsComprados.includes(nombre)) {
        pajaro.skinActivo = nombre;
        localStorage.setItem('skinEquipado', nombre);
    } else if (monedasTotales >= precio) {
        monedasTotales -= precio;
        skinsComprados.push(nombre);
        pajaro.skinActivo = nombre;
        localStorage.setItem('monedasTotales', monedasTotales);
        localStorage.setItem('skinsComprados', JSON.stringify(skinsComprados));
        localStorage.setItem('skinEquipado', nombre);
        playSound(600, 'sine', 0.2, 0.1);
    }
    actualizarHUD(); actualizarVisualTienda();
}

// --- AMBIENTE ---
function crearNube(inicio = false) {
    nubes.push({
        x: inicio ? Math.random() * canvas.width : canvas.width + 150,
        y: Math.random() * (canvas.height / 2),
        baseRadio: Math.random() * 25 + 20,
        velocidad: Math.random() * 0.2 + 0.3, 
        capas: 4 + Math.floor(Math.random() * 3), 
        densidad: 0.5 + Math.random() * 0.3 
    });
}

function crearVegetacion(inicio = false) {
    vegetacion.push({
        x: inicio ? Math.random() * canvas.width : canvas.width + 100,
        troncoAncho: 12 + Math.random() * 8,
        troncoAlto: 50 + Math.random() * 40,
        copaBaseRadio: 30 + Math.random() * 15,
        colorCopa: `hsl(${100 + Math.random() * 30}, 50%, 30%)`,
        colorCopaLuz: `hsl(${100 + Math.random() * 30}, 55%, 45%)`
    });
}

function crearParticula(x, y) {
    for(let i=0; i<8; i++) {
        particulas.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            vida: 1.0,
            color: '#ffd700'
        });
    }
}

// --- LÓGICA DE JUEGO ---
function iniciarPartida() {
    menuOverlay.style.display = 'none';
    enMenu = false; 
    juegoActivo = true; // CORRECCIÓN AQUÍ
    esperandoPrimerClic = true;
    puntos = 0; pajaro.y = canvas.height / 2; pajaro.velocidad = 0;
    tuberias = []; monedas = []; particulas = []; invencible = false; vidasExtra = 0;
    actualizarHUD();
}

function manejarSalto(e) {
    // Si el toque es sobre un botón, no saltar (dejar que el botón funcione)
    if (e.target.classList.contains('btn') || e.target.classList.contains('btn-comprar')) {
        return; 
    }

    if (e.type === 'touchstart' && !enMenu) e.preventDefault();
    
    if (enMenu || !juegoActivo) return;
    if (esperandoPrimerClic) esperandoPrimerClic = false;
    
    pajaro.velocidad = pajaro.impulso;
    playSound(400, 'sine', 0.1, 0.1);
}

window.addEventListener('mousedown', manejarSalto);
window.addEventListener('touchstart', manejarSalto, { passive: false });
window.addEventListener('keydown', (e) => { if(e.code === 'Space' || e.key === 'w') manejarSalto(e); });

function actualizarHUD() { 
    hud.innerHTML = `Puntos: ${puntos} | Monedas: ${monedasTotales} <br> <small>Mejor: ${mejorPuntuacion}</small>`; 
}

function activarHabilidad() {
    invencible = true;
    playSound(900, 'sine', 0.5, 0.1);
    setTimeout(() => { invencible = false; }, 1500);
}

function actualizar() {
    if (enMenu || !juegoActivo) return;

    nubes.forEach((n, i) => { n.x -= n.velocidad; if(n.x < -200) nubes.splice(i, 1); });
    if(Math.random() < 0.012) crearNube();
    
    vegetacion.forEach((v, i) => { v.x -= 2.5; if(v.x < -150) vegetacion.splice(i, 1); });
    if(Math.random() < 0.028) crearVegetacion();

    particulas.forEach((p, i) => {
        p.x += p.vx; p.y += p.vy; p.vida -= 0.02;
        if(p.vida <= 0) particulas.splice(i, 1);
    });

    if (esperandoPrimerClic) {
        pajaro.y = (canvas.height / 2) + Math.sin(Date.now() * 0.005) * 15;
        return;
    }

    pajaro.velocidad += pajaro.gravedad;
    pajaro.y += pajaro.velocidad;
    if (pajaro.y > canvas.height || pajaro.y < 0) finalizarJuego();

    if (tuberias.length === 0 || tuberias[tuberias.length-1].x < canvas.width - 450) {
        const sup = Math.random() * (canvas.height - 350) + 80;
        tuberias.push({ x: canvas.width, superior: sup, pasado: false });
        if (Math.random() > 0.4) monedas.push({ x: canvas.width + 200, y: sup + 100, radio: 12 });
    }
    
    tuberias.forEach((t, i) => {
        t.x -= 4.5;
        if (!invencible && pajaro.x + 12 > t.x && pajaro.x - 12 < t.x + 70) {
            if (pajaro.y - 12 < t.superior || pajaro.y + 12 > t.superior + 200) {
                if (vidasExtra > 0) {
                    vidasExtra--; invencible = true; 
                    setTimeout(() => invencible = false, 1000);
                } else {
                    finalizarJuego();
                }
            }
        }
        if (!t.pasado && t.x + 70 < pajaro.x) { 
            puntos++; t.pasado = true; 
            if ((pajaro.skinActivo === 'azul' || pajaro.skinActivo === 'rojo') && puntos % 10 === 0) activarHabilidad();
            actualizarHUD(); 
        }
        if (t.x < -100) tuberias.splice(i, 1);
    });

    monedas.forEach((m, i) => {
        m.x -= 4.5;
        if (Math.hypot(pajaro.x - m.x, pajaro.y - m.y) < 30) { 
            monedasTotales++; 
            localStorage.setItem('monedasTotales', monedasTotales);
            crearParticula(m.x, m.y); 
            playSound(800, 'triangle', 0.1, 0.1);
            monedas.splice(i, 1); actualizarHUD(); 
        }
    });
}

function finalizarJuego() {
    juegoActivo = false;
    if(puntos > mejorPuntuacion) {
        mejorPuntuacion = puntos;
        localStorage.setItem('mejorPuntuacion', mejorPuntuacion);
    }
    playSound(150, 'sawtooth', 0.3, 0.1);
    setTimeout(() => {
        menuOverlay.style.display = 'flex';
        enMenu = true;
        document.getElementById('titulo-principal').innerText = "¡INTÉNTALO DE NUEVO!";
        actualizarHUD();
    }, 500);
}

// --- DIBUJO ---
function dibujar() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#7acade'); grad.addColorStop(0.6, '#ffebcc'); grad.addColorStop(1, '#ffddcc');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    nubes.forEach(n => {
        for (let j = 0; j < n.capas; j++) {
            const offset = n.baseRadio * 0.6 * j;
            const r = n.baseRadio * (1 - j * 0.1);
            ctx.fillStyle = j === 0 ? `rgba(220, 220, 220, ${n.densidad})` : 'white';
            ctx.beginPath(); 
            ctx.arc(n.x + offset, n.y + (j*2), r, 0, Math.PI*2); 
            ctx.arc(n.x - offset, n.y + (j*2), r, 0, Math.PI*2);
            ctx.arc(n.x, n.y - offset/2, r*1.2, 0, Math.PI*2);
            ctx.fill();
        }
    });

    vegetacion.forEach(v => {
        let gradTronco = ctx.createLinearGradient(v.x - v.troncoAncho/2, 0, v.x + v.troncoAncho/2, 0);
        gradTronco.addColorStop(0, '#4E342E'); gradTronco.addColorStop(1, '#6D4C41');
        ctx.fillStyle = gradTronco;
        ctx.fillRect(v.x - v.troncoAncho/2, canvas.height - v.troncoAlto, v.troncoAncho, v.troncoAlto);
        
        for(let i=0; i<3; i++) {
            const r = v.copaBaseRadio - (i * 8);
            const yOff = (i * 12);
            ctx.fillStyle = i === 0 ? v.colorCopa : v.colorCopaLuz;
            ctx.beginPath();
            ctx.arc(v.x, canvas.height - v.troncoAlto - yOff, r, 0, Math.PI*2);
            ctx.arc(v.x - r/2, canvas.height - v.troncoAlto - yOff + 5, r*0.8, 0, Math.PI*2);
            ctx.arc(v.x + r/2, canvas.height - v.troncoAlto - yOff + 5, r*0.8, 0, Math.PI*2);
            ctx.fill();
        }
    });

    particulas.forEach(p => {
        ctx.globalAlpha = p.vida;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
        ctx.globalAlpha = 1.0;
    });

    tuberias.forEach(t => {
        let gradT = ctx.createLinearGradient(t.x, 0, t.x + 70, 0);
        gradT.addColorStop(0, '#1b5e20'); gradT.addColorStop(0.5, '#2e7d32'); gradT.addColorStop(1, '#1b5e20');
        ctx.fillStyle = gradT; ctx.lineWidth = 2; ctx.strokeStyle = '#0a2e0c';
        ctx.fillRect(t.x, 0, 70, t.superior); ctx.strokeRect(t.x, 0, 70, t.superior);
        ctx.fillRect(t.x - 5, t.superior - 20, 80, 20); ctx.strokeRect(t.x - 5, t.superior - 20, 80, 20);
        ctx.fillRect(t.x, t.superior + 200, 70, canvas.height); ctx.strokeRect(t.x, t.superior + 200, 70, canvas.height);
        ctx.fillRect(t.x - 5, t.superior + 200, 80, 20); ctx.strokeRect(t.x - 5, t.superior + 200, 80, 20);
    });

    monedas.forEach(m => {
        ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.arc(m.x, m.y, m.radio, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#b8860b'; ctx.stroke();
    });

    const s = coloresSkins[pajaro.skinActivo];
    ctx.save(); ctx.translate(pajaro.x, pajaro.y);
    if (invencible) ctx.globalAlpha = 0.5;
    ctx.rotate(Math.min(Math.PI/4, Math.max(-Math.PI/4, pajaro.velocidad * 0.05)));
    
    ctx.fillStyle = s.cuerpo; ctx.beginPath(); ctx.arc(0, 0, pajaro.radio, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = s.ala; ctx.beginPath(); ctx.ellipse(-5, 2, 10, 6, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'white'; ctx.beginPath(); ctx.arc(7, -5, 5, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'black'; ctx.beginPath(); ctx.arc(9, -5, 2, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = s.pico; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(25, 3); ctx.lineTo(15, 7); ctx.fill(); ctx.stroke();
    ctx.restore();

    if (esperandoPrimerClic && !enMenu) {
        ctx.fillStyle = "white"; ctx.font = "bold 24px Arial"; ctx.textAlign = "center";
        ctx.fillText("¡TOCA PARA VOLAR!", canvas.width / 2, canvas.height / 2 + 100);
    }
}

function loop() { actualizar(); dibujar(); requestAnimationFrame(loop); }
for(let i=0; i<12; i++){ crearNube(true); crearVegetacion(true); }
actualizarHUD();
loop();