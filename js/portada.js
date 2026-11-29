import { $, reduceMovimiento } from './util.js?v=20261128225743';
import { desbloquearAudio, repique, toque } from './audio.js?v=20261128225743';

const SVG_NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const n = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
};

/** Pseudoaleatorio determinista para que el trigal siempre se vea igual. */
function rng(semilla) {
  let s = semilla >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Una espiga de trigo en coordenadas locales (base en 0,0, crece hacia -y). */
function espiga(alto, rand, tono) {
  const g = el('g');
  const curva = (rand() - 0.5) * 16;
  g.appendChild(el('path', {
    d: `M0 0 Q${curva * 0.4} ${-alto * 0.5} ${curva} ${-alto}`,
    fill: 'none', stroke: tono.tallo, 'stroke-width': 1.6, 'stroke-linecap': 'round',
  }));
  // Hoja
  const lado = rand() > 0.5 ? 1 : -1;
  g.appendChild(el('path', {
    d: `M0 ${-alto * 0.28} q${lado * 16} ${-alto * 0.1} ${lado * 26} ${-alto * 0.3}`,
    fill: 'none', stroke: tono.tallo, 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.8,
  }));
  // Granos y barbas a lo largo del tercio superior
  const espigaG = el('g', { transform: `translate(${curva} ${-alto})` });
  const filas = 7;
  for (let i = 0; i < filas; i++) {
    const y = i * 7.2;
    const esc = 1 - i * 0.03;
    for (const s of [-1, 1]) {
      espigaG.appendChild(el('ellipse', {
        cx: s * 3.3, cy: y, rx: 3.1 * esc, ry: 6.6 * esc,
        transform: `rotate(${s * 24} ${s * 3.3} ${y})`, fill: i % 2 ? tono.grano : tono.grano2,
      }));
      espigaG.appendChild(el('path', {
        d: `M${s * 4.6} ${y - 5} l${s * 7} -14`, stroke: tono.barba, 'stroke-width': 0.7, fill: 'none', opacity: 0.85,
      }));
    }
  }
  espigaG.appendChild(el('ellipse', { cx: 0, cy: -6, rx: 2.6, ry: 6, fill: tono.grano2 }));
  espigaG.appendChild(el('path', { d: 'M0 -11 l0 -16', stroke: tono.barba, 'stroke-width': 0.7 }));
  g.appendChild(espigaG);
  return g;
}

function construirTrigal(svg) {
  const W = 430, H = 260;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const rand = rng(1912);
  const tonos = [
    { tallo: '#B9935A', grano: '#D9B46E', grano2: '#C99E55', barba: '#C9A869' },
    { tallo: '#C7A46A', grano: '#E6C584', grano2: '#D5AE66', barba: '#D6B87A' },
    { tallo: '#A98550', grano: '#CDA35F', grano2: '#BD924E', barba: '#BE9C60' },
  ];
  const frag = document.createDocumentFragment();
  // Dos macizos: izquierda y derecha, dejando libre el centro (puerta y botón).
  const grupos = [
    { x0: -10, x1: 120, n: 11 },
    { x0: 310, x1: 440, n: 11 },
  ];
  for (const { x0, x1, n } of grupos) {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + rand() * 0.6)) / n;
      const alto = 120 + rand() * 110;
      const inclinacion = (x < W / 2 ? 1 : -1) * (2 + rand() * 9);
      const tono = tonos[Math.floor(rand() * tonos.length)];
      const base = el('g', { transform: `translate(${x.toFixed(1)} ${H + 6}) rotate(${inclinacion.toFixed(1)})` });
      const mece = espiga(alto, rand, tono);
      mece.setAttribute('class', 'espiga-mece');
      mece.style.setProperty('--dur', `${(3.8 + rand() * 2.6).toFixed(2)}s`);
      mece.style.setProperty('--del', `${(-rand() * 4).toFixed(2)}s`);
      mece.style.setProperty('--amp', `${(1.8 + rand() * 2.4).toFixed(1)}deg`);
      base.appendChild(mece);
      frag.appendChild(base);
    }
  }
  svg.appendChild(frag);
}

/**
 * Campanas: vaivén con <animateTransform> (SMIL) y pivote explícito.
 * Safari/iOS calcula mal el punto de giro de las transformaciones CSS en SVG
 * (con <use> y transform-box), y las campanas "salían volando".
 */
function prepararCampanas(svg) {
  return [...svg.querySelectorAll('.campana')].map((g, i) => {
    const u = g.querySelector('use');
    const cx = +u.getAttribute('x') + +u.getAttribute('width') / 2;
    const cy = +u.getAttribute('y');
    const anim = (grados, dur, veces) => {
      const a = el('animateTransform', {
        attributeName: 'transform', type: 'rotate',
        values: `0 ${cx} ${cy}; ${grados} ${cx} ${cy}; 0 ${cx} ${cy}; -${grados} ${cx} ${cy}; 0 ${cx} ${cy}`,
        dur, repeatCount: veces, begin: 'indefinite', fill: 'remove',
      });
      g.appendChild(a);
      return a;
    };
    return { a: anim(8, '1.1s', 4), corto: anim(11, '0.8s', 2), retraso: (i % 2) * 280 };
  });
}
const tocar = (anim) => { try { anim.beginElement(); } catch { /* sin SMIL */ } };

/** Pináculos y cruces brotan uno a uno; los campanarios responden al toque. */
function prepararFachada(svg, campanas) {
  const piezas = [...svg.querySelectorAll('use')].filter((u) => (u.getAttribute('href') || '').includes('pinaculo'));
  piezas
    .sort((a, b) => +b.getAttribute('y') - +a.getAttribute('y'))
    .forEach((u, i) => { u.classList.add('brota'); u.style.setProperty('--bd', `${(1.75 + i * 0.07).toFixed(2)}s`); });

  // Zonas sensibles: torre (campanas 0 y 1) y espadaña (2 y 3). Cada una con su nota.
  const zonas = [
    { x: 24, y: 440, w: 88, h: 82, cuales: [0, 1], nota: 392.0 },
    { x: 218, y: 432, w: 144, h: 56, cuales: [2, 3], nota: 523.25 },
  ];
  for (const z of zonas) {
    const r = el('rect', { x: z.x, y: z.y, width: z.w, height: z.h, fill: 'transparent', class: 'zona-campanas' });
    r.addEventListener('click', () => {
      desbloquearAudio();
      toque(z.nota);
      z.cuales.forEach((i, k) => campanas[i] && setTimeout(() => tocar(campanas[i].corto), k * 160));
      document.dispatchEvent(new CustomEvent('campanas'));
    });
    svg.appendChild(r);
  }
}

/** Palomas en HTML (el vuelo va por CSS) con aleteo SMIL, que Safari sí respeta. */
function construirPalomas(cont) {
  const ALA_A = ['M30 18 C22 6 12 2 2 4 C10 8 16 14 22 20 Z', 'M30 19 C22 27 13 32 4 31 C11 28 17 24 22 20 Z'];
  const ALA_B = ['M30 18 C36 4 48 0 58 2 C50 8 44 14 38 20 Z', 'M30 19 C36 27 46 33 56 32 C49 28 44 24 38 20 Z'];
  const datos = [
    { x: '30%', y: '19%', w: 54, dx: '-60vw', dy: '16svh', fx: '-50vw', espera: 1.5, llega: 2.8, plan: 9, pdel: 0, mira: 1, aleteo: 0.62 },
    { x: '62%', y: '15%', w: 42, dx: '55vw', dy: '-12svh', fx: '45vw', espera: 1.9, llega: 3.0, plan: 11, pdel: -4, mira: -1, aleteo: 0.7 },
    { x: '78%', y: '27%', w: 31, dx: '40vw', dy: '20svh', fx: '60vw', espera: 2.3, llega: 2.6, plan: 8, pdel: -2, mira: -1, aleteo: 0.55 },
  ];
  datos.forEach((d, i) => {
    const caja = document.createElement('div');
    caja.className = 'paloma';
    const st = caja.style;
    st.setProperty('--x', d.x); st.setProperty('--y', d.y); st.setProperty('--w', `${d.w}px`);
    st.setProperty('--dx', d.dx); st.setProperty('--dy', d.dy); st.setProperty('--fx', d.fx);
    st.setProperty('--espera', `${d.espera}s`); st.setProperty('--llega', `${d.llega}s`);
    st.setProperty('--plan', `${d.plan}s`); st.setProperty('--pdel', `${d.pdel}s`);
    st.setProperty('--mira', d.mira); st.setProperty('--sale', `${(i * 0.12).toFixed(2)}s`);
    const flota = document.createElement('div');
    flota.className = 'paloma-flota';
    const svg = el('svg', { viewBox: '0 0 60 34' });
    const ala = (formas) => {
      const p = el('path', { d: formas[0], fill: '#FFFFFF' });
      p.appendChild(el('animate', {
        attributeName: 'd', dur: `${d.aleteo}s`, repeatCount: 'indefinite',
        values: `${formas[0]};${formas[1]};${formas[0]}`, calcMode: 'spline', keyTimes: '0;0.5;1',
        keySplines: '.4 0 .6 1;.4 0 .6 1',
      }));
      return p;
    };
    svg.append(
      ala(ALA_A), ala(ALA_B),
      el('path', { d: 'M14 20 C22 16 34 16 42 19 C46 18 50 18 52 20 C48 21 46 23 42 24 C34 28 22 28 14 22 L6 24 L10 20 Z', fill: '#FFFFFF' }),
      el('circle', { cx: 47, cy: 20, r: 0.9, fill: '#7A6A58' }),
    );
    flota.appendChild(svg);
    caja.appendChild(flota);
    cont.appendChild(caja);
  });
}

/**
 * Polvo de luz: motas que flotan sobre el trigal y, al abrir las puertas,
 * una ráfaga dorada que sale del templo hacia quien entra.
 */
function iniciarPolvo(canvas, portada, espera = 0) {
  const nada = { rafaga() {}, parar() {} };
  if (!canvas || reduceMovimiento()) return nada;
  const ctx = canvas.getContext('2d');
  if (!ctx) return nada;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0, H = 0, raf = 0, vivo = true;

  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 32;
  const sc = sprite.getContext('2d');
  const rg = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, 'rgba(255,250,228,1)');
  rg.addColorStop(0.35, 'rgba(255,226,150,.75)');
  rg.addColorStop(1, 'rgba(255,214,140,0)');
  sc.fillStyle = rg;
  sc.fillRect(0, 0, 32, 32);

  const medir = () => {
    W = portada.clientWidth; H = portada.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  medir();
  window.addEventListener('resize', medir);

  const motas = [];
  const nuevaMota = (inicio) => ({
    x: Math.random() * W, y: inicio ? H * (0.45 + Math.random() * 0.55) : H + 8,
    r: 1.6 + Math.random() * 3.6, v: 5 + Math.random() * 13, fase: Math.random() * 6.28,
    amp: 6 + Math.random() * 16, a: 0.25 + Math.random() * 0.55, techo: H * (0.25 + Math.random() * 0.3),
  });
  const N = W < 600 ? 22 : 36;
  for (let i = 0; i < N; i++) motas.push(nuevaMota(true));

  const chispas = [];
  let emisor = null; // { x, y, hasta }

  let previo = performance.now();
  const inicio = previo;
  const cuadro = (t) => {
    if (!vivo) return;
    const dt = Math.min((t - previo) / 1000, 0.05);
    previo = t;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const entrada = Math.min(1, Math.max(0, (t - inicio - 1400 - espera) / 1800)); // aparecen con el amanecer

    for (const p of motas) {
      p.y -= p.v * dt;
      p.fase += dt * 0.8;
      if (p.y < p.techo) Object.assign(p, nuevaMota(false));
      const desvanece = Math.min(1, (p.y - p.techo) / 60);
      ctx.globalAlpha = p.a * entrada * desvanece * (0.6 + 0.4 * Math.sin(p.fase * 1.7));
      const x = p.x + Math.sin(p.fase) * p.amp;
      ctx.drawImage(sprite, x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }

    if (emisor && t < emisor.hasta && chispas.length < 240) {
      const cuantas = Math.round(110 * dt);
      for (let i = 0; i < cuantas; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
        const vel = 30 + Math.random() * 110;
        chispas.push({
          x: emisor.x + (Math.random() - 0.5) * emisor.ancho, y: emisor.y - Math.random() * emisor.alto,
          vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - 10,
          r: 1.2 + Math.random() * 2.6, vida: 0, dura: 1.1 + Math.random() * 1.1, giro: (Math.random() - 0.5) * 2,
        });
      }
    }
    for (let i = chispas.length - 1; i >= 0; i--) {
      const c = chispas[i];
      c.vida += dt;
      if (c.vida >= c.dura) { chispas.splice(i, 1); continue; }
      const k = c.vida / c.dura;
      // Aceleran y crecen: vienen hacia quien mira.
      const empuje = 1 + 2.4 * dt;
      c.vx = c.vx * empuje + c.giro * 14 * dt; c.vy *= empuje;
      c.x += c.vx * dt; c.y += c.vy * dt;
      const r = c.r * (1 + k * 3.2);
      ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.9;
      ctx.drawImage(sprite, c.x - r, c.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(cuadro);
  };
  raf = requestAnimationFrame(cuadro);

  return {
    rafaga(rect, ms) {
      emisor = { x: rect.left + rect.width / 2, y: rect.bottom, ancho: rect.width * 0.7, alto: rect.height * 0.8, hasta: performance.now() + ms };
    },
    parar() { vivo = false; cancelAnimationFrame(raf); window.removeEventListener('resize', medir); },
  };
}

/** Coloca la hostia de la transición justo sobre el centro del vitral. */
function ubicarHostia(portada) {
  const zona = document.querySelector('.roseton-zona');
  if (!zona) return;
  const r = zona.getBoundingClientRect();
  if (!r.width) return;
  const d = portada.querySelector('.destello');
  d.style.setProperty('--hx', `${(r.left + r.width / 2).toFixed(1)}px`);
  d.style.setProperty('--hy', `${(r.top + r.height / 2).toFixed(1)}px`);
  d.style.setProperty('--hw', `${(r.width * 0.62).toFixed(1)}px`);
}

export function iniciarPortada({ alEntrar, alAsomar }) {
  const portada = $('#portada');
  const main = $('#contenido');
  const fachadaSvg = $('.fachada-svg', portada);
  construirTrigal($('.trigal', portada));
  const campanas = prepararCampanas(fachadaSvg);
  // Los adornos nunca deben impedir entrar: si algo falla, la portada sigue funcionando.
  let polvo = { rafaga() {}, parar() {} };
  // Si está la marca de inicio encima, el amanecer espera a que se retire.
  const conMarca = !!document.querySelector('.marca') && !document.documentElement.classList.contains('sin-intro') && !reduceMovimiento();
  const espera = conMarca ? 1150 : 0;
  if (espera) {
    portada.classList.add('en-espera');
    setTimeout(() => portada.classList.remove('en-espera'), espera);
  }
  try {
    prepararFachada(fachadaSvg, campanas);
    construirPalomas($('.palomas', portada));
    polvo = iniciarPolvo($('.portada-polvo', portada), portada, espera);
  } catch (e) { console.warn('Adornos de la portada:', e); }

  const saltar = new URLSearchParams(location.search).get('saltar') === '1';
  let terminado = false;
  const terminar = () => {
    if (terminado) return;
    terminado = true;
    polvo.parar();
    portada.remove();
    document.body.classList.remove('portada-activa');
    main.inert = false;
    main.removeAttribute('inert');
    alEntrar?.();
  };

  if (saltar) { portada.classList.remove('en-espera'); terminar(); return; }
  // Vista de depuración: ?vista=puertas deja las puertas abiertas y quietas.
  if (new URLSearchParams(location.search).get('vista') === 'puertas') {
    document.head.insertAdjacentHTML('beforeend', '<style>.portada.abierta .puerta-izq{transform:rotateY(78deg)!important}.portada.abierta .puerta-der{transform:rotateY(-78deg)!important}</style>');
    portada.classList.add('abierta');
    return;
  }

  // Un saludo silencioso de las campanas cuando el templo termina de levantarse.
  if (!reduceMovimiento()) {
    setTimeout(() => { if (!portada.classList.contains('abierta')) campanas.forEach(({ corto, retraso }) => setTimeout(() => tocar(corto), retraso)); }, 2700 + espera);
  }

  const btn = $('.btn-entrar', portada);
  btn.addEventListener('click', () => {
    btn.disabled = true;
    portada.classList.remove('en-espera');
    desbloquearAudio();
    repique();
    document.dispatchEvent(new CustomEvent('campanas'));

    if (reduceMovimiento()) {
      portada.classList.add('abierta', 'saliendo');
      setTimeout(terminar, 450);
      return;
    }

    portada.classList.add('tanendo');
    campanas.forEach(({ a, retraso }) => setTimeout(() => tocar(a), retraso));
    requestAnimationFrame(() => {
      portada.classList.add('abierta');
      try {
        ubicarHostia(portada);
        setTimeout(() => polvo.rafaga($('.puertas', portada).getBoundingClientRect(), 1900), 700);
      } catch { /* adorno */ }
      setTimeout(() => portada.classList.add('entrando'), 250);
      setTimeout(() => {
        // El contenido ya se ve debajo mientras la portada se desvanece.
        document.body.classList.remove('portada-activa');
        main.inert = false;
        main.removeAttribute('inert');
        portada.classList.add('saliendo');
        alAsomar?.();
      }, 3500);
      setTimeout(terminar, 4650);
    });
  }, { once: true });
}
