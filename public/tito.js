/* 003-asistente-portada (T007, T015, T018): ventanita de Tito.
   Se descarga solo cuando el visitante toca a Tito (index.html). Sin dependencias.
   - Preguntas rápidas: se responden aquí con GET /api/aforo y textos fijos, sin IA (FR-003, FR-004).
   - Pregunta libre: POST /api/asistente (FR-006 a FR-014). No se guarda nada en el navegador.
   El texto del visitante y de la IA se inserta siempre como texto (textContent), nunca como HTML. */
(() => {
  'use strict';
  const WA = 'https://wa.me/51921787527';
  const WA_INSCRIBIRME = WA + '?text=' + encodeURIComponent('Hola, quiero inscribirme en TITÁN GYM FITNESS');
  const COMO_LLEGAR = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('TITAN GYM FITNESS, Av. Perú 177, Satipo, Junín, Perú');
  const DIAS = { 1: 'lunes', 2: 'martes', 3: 'miércoles', 4: 'jueves', 5: 'viernes', 6: 'sábado', 7: 'domingo' };
  const NIVEL = { bajo: 'tranquilo', moderado: 'moderado', lleno: 'lleno' };
  const MAX = 300;

  const css = `
.tito-chat{position:fixed;right:22px;bottom:22px;z-index:70;width:min(390px,calc(100vw - 16px));height:min(620px,calc(100vh - 44px));
  display:flex;flex-direction:column;background:#1C1F21;color:#fff;border:1px solid rgba(196,143,70,.55);border-radius:18px;
  box-shadow:0 18px 50px rgba(0,0,0,.55);overflow:hidden;font:400 15px/1.5 "Open Sans",system-ui,sans-serif;animation:titoEntra .25s ease-out}
.tito-chat[hidden]{display:none}
@keyframes titoEntra{from{opacity:0;transform:translateY(14px) scale(.98)}}
.tito-cab{display:flex;align-items:center;gap:12px;padding:12px 10px 12px 16px;background:#24282A;border-bottom:1px solid rgba(255,255,255,.09)}
.tito-cab svg{width:40px;height:40px;flex:none}
.tito-cab h2{font:400 22px/1.1 "Arapey",Georgia,serif;margin:0}
.tito-cab p{margin:0;font-size:12.5px;color:rgba(255,255,255,.75)}
.tito-cab .x{margin-left:auto;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:#fff;font-size:24px;line-height:1;cursor:pointer}
.tito-cab .x:hover,.tito-cab .x:focus-visible{background:rgba(255,255,255,.1)}
.tito-log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
.tito-m{max-width:88%;padding:10px 14px;border-radius:16px;white-space:pre-line;overflow-wrap:anywhere}
.tito-m.t{align-self:flex-start;background:#2C3133;border-bottom-left-radius:4px}
.tito-m.v{align-self:flex-end;background:#C48F46;color:#1C1F21;border-bottom-right-radius:4px;font-weight:600}
.tito-m a{color:#E9C27F;font-weight:600;text-underline-offset:3px;display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;vertical-align:middle}
.tito-m .ia{display:block;margin-top:6px;font-size:12px;color:rgba(255,255,255,.7)}
.tito-m.esc{color:rgba(255,255,255,.75);font-style:italic}
.tito-aviso{font-size:12.5px;color:rgba(255,255,255,.75);background:rgba(196,143,70,.12);border-left:2px solid #C48F46;padding:8px 12px;border-radius:6px}
.tito-rap{display:flex;gap:8px;padding:8px 16px 10px;overflow-x:auto;scrollbar-width:thin;scrollbar-color:rgba(196,143,70,.6) transparent;border-top:1px solid rgba(255,255,255,.06)}
.tito-rap button{flex:none;white-space:nowrap;min-height:44px;padding:8px 14px;border:1px solid rgba(196,143,70,.7);border-radius:22px;background:transparent;color:#fff;font:600 13.5px "Open Sans",system-ui,sans-serif;cursor:pointer}
.tito-rap button:hover,.tito-rap button:focus-visible{background:rgba(196,143,70,.2)}
.tito-form{display:flex;gap:8px;align-items:flex-end;padding:10px 12px 12px;border-top:1px solid rgba(255,255,255,.09);background:#24282A}
.tito-form label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.tito-form textarea{flex:1;min-height:44px;max-height:110px;resize:none;padding:11px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:#1C1F21;color:#fff;font:inherit}
.tito-form textarea:focus{outline:2px solid #C48F46;outline-offset:1px}
.tito-form button{min-width:76px;min-height:44px;border:0;border-radius:12px;background:#C48F46;color:#1C1F21;font:700 14px "Open Sans",system-ui,sans-serif;cursor:pointer}
.tito-form button:disabled{opacity:.55;cursor:wait}
.tito-cont{font-size:11.5px;color:rgba(255,255,255,.7);text-align:right;padding:0 14px 8px;background:#24282A}
.tito-chat :focus-visible{outline:2px solid #D9A863;outline-offset:2px}
@media (max-width:640px){.tito-chat{right:8px;left:8px;bottom:8px;width:auto;height:calc(100vh - 16px);height:calc(100dvh - 16px)}}
@media (prefers-reduced-motion:reduce){.tito-chat{animation:none}.tito-log{scroll-behavior:auto}}
.captura .tito-chat{animation:none}`;

  const boton = document.getElementById('tito');
  const estilo = document.createElement('style');
  estilo.textContent = css;
  document.head.appendChild(estilo);

  /* Construcción del DOM solo con nodos y textContent. */
  const el = (tag, props = {}, ...hijos) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const h of hijos) if (h != null) n.append(h);
    return n;
  };
  const enlace = (href, texto) => el('a', Object.assign({ href, text: texto }, href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {}));

  const cara = boton.querySelector('svg').cloneNode(true);
  const log = el('div', { class: 'tito-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversación con Tito' });
  const campo = el('textarea', { id: 'titoPregunta', rows: '1', maxlength: String(MAX), placeholder: 'Escribe tu pregunta…', autocomplete: 'off' });
  const enviar = el('button', { type: 'submit', text: 'Enviar' });
  const contador = el('div', { class: 'tito-cont', 'aria-hidden': 'true', text: `0/${MAX}` });
  const cerrarBtn = el('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar el asistente', text: '×', onclick: () => cerrar() });

  const rapidas = [
    ['¿Cómo me inscribo?', inscripcion],
    ['¿Qué horario tienen hoy?', horarioHoy],
    ['¿Dónde quedan?', ubicacion],
    ['¿Hay mucha gente ahora?', aforoAhora],
    ['¿Cómo veo mi rutina?', rutina],
  ];

  const chat = el('section', { class: 'tito-chat', id: 'titoChat', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'titoTitulo', hidden: '' },
    el('header', { class: 'tito-cab' }, cara,
      el('div', {}, el('h2', { id: 'titoTitulo', text: 'Tito' }), el('p', { text: 'Asistente virtual de TITÁN GYM FITNESS' })),
      cerrarBtn),
    log,
    el('div', { class: 'tito-rap', role: 'group', 'aria-label': 'Preguntas frecuentes' },
      ...rapidas.map(([texto, fn]) => el('button', { type: 'button', text: texto, onclick: () => rapida(texto, fn) }))),
    el('form', { class: 'tito-form', onsubmit: (e) => { e.preventDefault(); preguntaLibre(); } },
      el('label', { for: 'titoPregunta', text: 'Tu pregunta para Tito' }), campo, enviar),
    contador);
  document.body.appendChild(chat);

  /* Mensajes */
  const bajar = () => { log.scrollTop = log.scrollHeight; };
  function deTito(...partes) {
    const m = el('div', { class: 'tito-m t' }, ...partes.map((p) => (typeof p === 'string' ? document.createTextNode(p) : p)));
    log.append(m); bajar(); return m;
  }
  function delVisitante(texto) { log.append(el('div', { class: 'tito-m v', text: texto })); bajar(); }

  deTito('¡Hola! Soy Tito, el asistente de TITÁN GYM FITNESS. Toca una pregunta o escribe la tuya.');
  log.append(el('p', { class: 'tito-aviso', text: 'No escribas tu DNI, celular ni otros datos personales. No guardamos esta conversación.' }));

  /* Respuestas rápidas (sin IA) */
  function rapida(texto, fn) { delVisitante(texto); fn(); }

  function inscripcion() {
    deTito('Inscribirte es fácil: acércate a la recepción en Av. Perú 177, Satipo, o escríbenos por WhatsApp y te contamos los planes. No hay pagos en línea: todo se coordina con el gimnasio. ',
      enlace(WA_INSCRIBIRME, 'Quiero inscribirme por WhatsApp'));
  }

  const hora12 = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'a. m.' : 'p. m.'}`;
  };
  async function aforo() {
    const r = await fetch('/api/aforo', { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('aforo');
    return r.json();
  }
  const sinDatos = () => deTito('Ahora no pude consultar el horario. Puedes verlo en la sección ', enlace('#horario', 'Horario'), ' de esta página o preguntarnos por ', enlace(WA, 'WhatsApp'), '.');

  async function horarioHoy() {
    try {
      const a = await aforo();
      const f = a.horario[String(a.hoy)];
      if (!f) return deTito(`Hoy ${DIAS[a.hoy]} no abrimos. Revisa el horario de la semana en la sección `, enlace('#horario', 'Horario'), '.');
      deTito(`Hoy ${DIAS[a.hoy]} atendemos de ${hora12(f[0])} a ${hora12(f[1])} ${a.abierto ? 'Ahora estamos abiertos.' : 'Ahora estamos cerrados.'}`);
    } catch { sinDatos(); }
  }

  async function aforoAhora() {
    try {
      const a = await aforo();
      if (!a.abierto) return deTito(`Ahora el gimnasio está cerrado. Mira el horario de hoy en la sección `, enlace('#horario', 'Horario'), '.');
      deTito(`Ahora hay ${a.dentro} de ${a.max} personas dentro: el gimnasio está ${NIVEL[a.nivel] || a.nivel}. `,
        a.nivel === 'lleno' ? 'Si puedes, ven un poco más tarde.' : '¡Buen momento para venir!');
    } catch { sinDatos(); }
  }

  function ubicacion() {
    deTito('Estamos en Av. Perú 177, Satipo (Junín). ', enlace(COMO_LLEGAR, 'Cómo llegar con Google Maps'), ' o mira el ', enlace('#mapa', 'mapa'), ' en esta página.');
  }

  function rutina() {
    deTito('Si ya eres socio, recepción te da tu PIN. Entra en ', enlace('/app/ingresar', 'Ingresar'), ' con tu DNI y ese PIN: verás la rutina del día que arma tu entrenador, tu progreso y el aforo en vivo.');
  }

  /* Pregunta libre (IA) */
  let esperando = false;
  campo.addEventListener('input', () => {
    contador.textContent = `${campo.value.length}/${MAX}`;
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 110) + 'px';
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); preguntaLibre(); }
  });

  async function preguntaLibre() {
    const pregunta = campo.value.trim();
    if (esperando) return;
    if (!pregunta) { campo.focus(); return; }
    delVisitante(pregunta);
    campo.value = ''; contador.textContent = `0/${MAX}`; campo.style.height = '';
    esperando = true; enviar.disabled = true; campo.setAttribute('aria-busy', 'true');
    const escribiendo = el('div', { class: 'tito-m t esc', text: 'Tito está escribiendo…' });
    log.append(escribiendo); bajar();
    try {
      const r = await fetch('/api/asistente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pregunta }) });
      const d = await r.json().catch(() => ({}));
      escribiendo.remove();
      if (r.ok) {
        const m = deTito(d.respuesta);
        if (d.conIa) m.append(el('span', { class: 'ia', text: 'Respuesta con IA · puede tener errores; confírmalo con el gimnasio.' }));
        else m.append(' ', enlace(WA, 'Abrir WhatsApp'));
      } else if (r.status === 429) {
        deTito('Por hoy ya respondí todas las preguntas que podía. Los botones de arriba siguen funcionando, y nuestro equipo te atiende por ', enlace(WA, 'WhatsApp'), '.');
      } else if (r.status === 400 && d.error) {
        deTito(d.error.mensaje || 'Revisa tu pregunta e inténtalo otra vez.');
      } else {
        deTito('Ahora no puedo responder esa pregunta. Inténtalo en unos minutos o escríbenos por ', enlace(WA, 'WhatsApp'), '.');
      }
    } catch {
      escribiendo.remove();
      deTito('No hay conexión en este momento. Inténtalo otra vez o escríbenos por ', enlace(WA, 'WhatsApp'), '.');
    } finally {
      esperando = false; enviar.disabled = false; campo.removeAttribute('aria-busy');
      campo.focus();
    }
  }

  /* Abrir y cerrar */
  function abrir() {
    chat.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    boton.setAttribute('aria-label', 'Cerrar el asistente Tito');
    boton.hidden = true;
    campo.focus();
    bajar();
  }
  function cerrar() {
    chat.hidden = true;
    boton.hidden = false;
    boton.setAttribute('aria-expanded', 'false');
    boton.setAttribute('aria-label', 'Abrir el asistente Tito');
    boton.focus();
  }
  chat.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } });

  window.Tito = { alternar: () => (chat.hidden ? abrir() : cerrar()), abierto: () => !chat.hidden };
})();
