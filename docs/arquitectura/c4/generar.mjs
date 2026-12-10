// Genera los diagramas C4 (niveles 1, 2 y 3) de TitanCoach como SVG, con la notación de C4:
// tipo de elemento entre corchetes y relaciones con verbo y tecnología. Fuente del modelo: workspace.dsl.
// Uso: node docs/arquitectura/c4/generar.mjs  (luego captura.mjs los pasa a PNG)
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const C = {
	persona: "#08427B", sistema: "#1168BD", contenedor: "#438DD5", componente: "#85BBF0",
	externo: "#8C8C8C", linea: "#5F6B7A", texto: "#1F2933",
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function envolver(texto, ancho, tam) {
	const max = Math.max(8, Math.floor(ancho / (tam * 0.54)));
	const lineas = [];
	let linea = "";
	for (const p of texto.split(" ")) {
		if ((linea + " " + p).trim().length > max) { lineas.push(linea); linea = p; } else linea = (linea + " " + p).trim();
	}
	if (linea) lineas.push(linea);
	return lineas;
}

function bloqueTexto(cx, cy, ancho, nombre, tipo, desc, color) {
	const t = [];
	const ln = envolver(desc, ancho, 13.5);
	const alto = 22 + 18 + 10 + ln.length * 18;
	let y = cy - alto / 2 + 17;
	t.push(`<text x="${cx}" y="${y}" font-size="18" font-weight="700" fill="${color}" text-anchor="middle">${esc(nombre)}</text>`);
	y += 21;
	t.push(`<text x="${cx}" y="${y}" font-size="12.5" fill="${color}" opacity=".9" text-anchor="middle">[${esc(tipo)}]</text>`);
	y += 10;
	for (const l of ln) { y += 18; t.push(`<text x="${cx}" y="${y}" font-size="13.5" fill="${color}" text-anchor="middle">${esc(l)}</text>`); }
	return t.join("");
}

function persona({ x, y, w = 230, h = 200, nombre, desc, externo = false }) {
	const f = externo ? C.externo : C.persona, cx = x + w / 2;
	return `<g><circle cx="${cx}" cy="${y + 34}" r="34" fill="${f}"/>
	<rect x="${x}" y="${y + 58}" width="${w}" height="${h - 58}" rx="34" fill="${f}"/>
	${bloqueTexto(cx, y + 58 + (h - 58) / 2, w - 34, nombre, "Persona", desc, "#fff")}</g>`;
}

function caja({ x, y, w, h, nombre, tipo, desc, fill, forma = "caja", oscuro = false }) {
	const cx = x + w / 2, color = oscuro ? "#0B2540" : "#fff", borde = shade(fill);
	let s = "";
	if (forma === "cilindro") {
		const ry = 16;
		s = `<path d="M${x} ${y + ry} A${w / 2} ${ry} 0 0 1 ${x + w} ${y + ry} V${y + h - ry} A${w / 2} ${ry} 0 0 1 ${x} ${y + h - ry} Z" fill="${fill}" stroke="${borde}" stroke-width="1.5"/>
		<path d="M${x} ${y + ry} A${w / 2} ${ry} 0 0 0 ${x + w} ${y + ry}" fill="none" stroke="${borde}" stroke-width="1.5"/>`;
		return `<g>${s}${bloqueTexto(cx, y + h / 2 + 10, w - 30, nombre, tipo, desc, color)}</g>`;
	}
	s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${borde}" stroke-width="1.5"/>`;
	let dy = 0;
	if (forma === "navegador") {
		s += `<path d="M${x} ${y + 26} H${x + w}" stroke="${borde}" stroke-width="1.5"/>`;
		for (let i = 0; i < 3; i++) s += `<circle cx="${x + 16 + i * 14}" cy="${y + 13}" r="4" fill="#fff" opacity=".85"/>`;
		dy = 13;
	}
	return `<g>${s}${bloqueTexto(cx, y + h / 2 + dy, w - 30, nombre, tipo, desc, color)}</g>`;
}

function shade(hex) {
	const n = parseInt(hex.slice(1), 16);
	const r = Math.round(((n >> 16) & 255) * 0.78), g = Math.round(((n >> 8) & 255) * 0.78), b = Math.round((n & 255) * 0.78);
	return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function rel({ pts, lx, ly, txt, tec, ancho = 190, anchor = "middle" }) {
	const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
	let s = `<path d="${d}" fill="none" stroke="${C.linea}" stroke-width="1.8" stroke-dasharray="7 5" marker-end="url(#flecha)"/>`;
	if (txt) {
		const ln = envolver(txt, ancho, 13);
		let y = ly - ((ln.length + (tec ? 1 : 0)) * 16) / 2 + 12;
		for (const l of ln) { s += `<text x="${lx}" y="${y}" font-size="13" font-weight="600" fill="${C.texto}" text-anchor="${anchor}" class="halo">${esc(l)}</text>`; y += 16; }
		if (tec) s += `<text x="${lx}" y="${y}" font-size="12" fill="#52606D" text-anchor="${anchor}" class="halo">[${esc(tec)}]</text>`;
	}
	return s;
}

function limite({ x, y, w, h, nombre, tipo, gris = false }) {
	return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${gris ? "#F7F9FB" : "none"}" stroke="#7B8794" stroke-width="1.6" stroke-dasharray="10 6"/>
	<text x="${x + 16}" y="${y + h - 30}" font-size="16" font-weight="700" fill="#3E4C59">${esc(nombre)}</text>
	<text x="${x + 16}" y="${y + h - 12}" font-size="12.5" fill="#616E7C">[${esc(tipo)}]</text>`;
}

function grupo({ x, y, w, h, nombre }) {
	return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="none" stroke="#9AA5B1" stroke-width="1.4" stroke-dasharray="3 4"/>
	<text x="${x + 14}" y="${y + 22}" font-size="14" font-weight="700" fill="#52606D">${esc(nombre)}</text>`;
}

function leyenda(x, y, items) {
	let s = `<text x="${x}" y="${y}" font-size="13" font-weight="700" fill="#3E4C59">Leyenda</text>`;
	let cx = x + 80;
	for (const [nombre, color, forma, oscuro] of items) {
		if (forma === "persona") s += `<circle cx="${cx + 12}" cy="${y - 10}" r="7" fill="${color}"/><rect x="${cx}" y="${y - 2}" width="24" height="12" rx="6" fill="${color}"/>`;
		else if (forma === "cilindro") s += `<rect x="${cx}" y="${y - 16}" width="24" height="24" rx="6" fill="${color}"/><path d="M${cx} ${y - 11} Q${cx + 12} ${y - 4} ${cx + 24} ${y - 11}" stroke="#fff" fill="none"/>`;
		else if (forma === "rel") s += `<path d="M${cx} ${y - 4} H${cx + 28}" stroke="${C.linea}" stroke-width="1.8" stroke-dasharray="7 5" marker-end="url(#flecha)"/>`;
		else if (forma === "limite") s += `<rect x="${cx}" y="${y - 16}" width="26" height="22" rx="3" fill="none" stroke="#7B8794" stroke-dasharray="5 3"/>`;
		else s += `<rect x="${cx}" y="${y - 16}" width="26" height="22" rx="4" fill="${color}" stroke="${oscuro ? "#5C8DBF" : "none"}"/>`;
		s += `<text x="${cx + 36}" y="${y}" font-size="13" fill="#3E4C59">${esc(nombre)}</text>`;
		cx += 46 + nombre.length * 7.4 + 22;
	}
	return s;
}

function svg(ancho, alto, nivel, titulo, sub, cuerpo, ley) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif">
<defs><marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="${C.linea}"/></marker>
<style>.halo{paint-order:stroke;stroke:#fff;stroke-width:5px;stroke-linejoin:round}</style></defs>
<rect width="100%" height="100%" fill="#fff"/>
<text x="40" y="46" font-size="14" font-weight="700" fill="#C48F46" letter-spacing="2">MODELO C4 · ${esc(nivel)}</text>
<text x="40" y="80" font-size="27" font-weight="700" fill="#1F2933">${esc(titulo)}</text>
<text x="40" y="106" font-size="14.5" fill="#52606D">${esc(sub)}</text>
<g transform="translate(0,130)">${cuerpo}</g>
${ley ? leyenda(40, alto - 26, ley) : ""}
</svg>`;
}

// ---------- Nivel 1: contexto ----------
function nivel1() {
	const P = [
		["Visitante", "Conoce el gimnasio desde la portada, sin iniciar sesión."],
		["Socio", "Entra con DNI y PIN desde el celular."],
		["Recepcionista", "Marca entradas y salidas por DNI y registra socios."],
		["Entrenador", "Crea y asigna rutinas; registra medidas."],
		["Administrador", "Dueño: reportes, configuración y personal."],
	];
	const txt = [
		["Consulta aforo y horario; pregunta a Tito", "HTTPS"],
		["Ve su rutina del día y su progreso", "HTTPS"],
		["Marca entradas y salidas", "HTTPS"],
		["Crea rutinas y mide a los socios", "HTTPS"],
		["Revisa reportes y configura", "HTTPS"],
	];
	let s = "";
	P.forEach(([n, d], i) => { s += persona({ x: 60 + i * 300, y: 10, w: 240, h: 200, nombre: n, desc: d }); });
	const destinos = [580, 700, 820, 940, 1060];
	P.forEach((_, i) => {
		const cx = 180 + i * 300, tx = destinos[i];
		s += rel({ pts: [[cx, 210], [tx, 400]], lx: (cx + tx) / 2 + (i < 2 ? -10 : i > 2 ? 10 : 0), ly: 300, txt: txt[i][0], tec: txt[i][1], ancho: 200 });
	});
	s += caja({ x: 500, y: 400, w: 640, h: 210, nombre: "TitanCoach", tipo: "Sistema de software",
		desc: "Aforo en vivo, entradas y salidas por DNI, rutinas del entrenador, progreso del socio, reportes y asistentes de IA. Desplegado 100 % en Cloudflare (plan gratuito) en coach.titangymfit.online.", fill: C.sistema });
	const E = [
		["Cloudflare Turnstile", "Verificación contra robots en el ingreso.", "Verifica que quien ingresa no es un robot", "HTTPS siteverify"],
		["Cloudflare Workers AI", "Modelos Llama 3.3 70B y Llama 3.1 8B.", "Genera borradores, resúmenes y respuestas", "binding AI"],
		["Google Maps", "Mapa con la dirección del gimnasio.", "Muestra el mapa en la portada", "iframe"],
		["WhatsApp", "Chat de inscripción y consultas.", "Deriva al chat de inscripción", "enlace wa.me"],
	];
	const ex = [60, 440, 900, 1280], sal = [600, 760, 880, 1040];
	E.forEach(([n, d, t, tec], i) => {
		s += caja({ x: ex[i], y: 800, w: 300, h: 150, nombre: n, tipo: "Sistema externo", desc: d, fill: C.externo });
		const cx = ex[i] + 150;
		s += rel({ pts: [[sal[i], 610], [cx, 800]], lx: (sal[i] + cx) / 2, ly: 705, txt: t, tec, ancho: 210 });
	});
	return svg(1600, 1150, "NIVEL 1", "Diagrama de contexto del sistema: TitanCoach",
		"Quién usa el sistema y con qué sistemas externos se comunica.", s,
		[["Persona", C.persona, "persona"], ["Sistema en estudio", C.sistema], ["Sistema externo", C.externo], ["Relación (dirección de la llamada)", "", "rel"]]);
}

// ---------- Nivel 2: contenedores ----------
function nivel2() {
	let s = "";
	const P = [["Socio", "Rutina y progreso."], ["Recepcionista", "Entradas por DNI."], ["Entrenador", "Rutinas y medidas."], ["Administrador", "Reportes y ajustes."]];
	P.forEach(([n, d], i) => { s += persona({ x: 50 + i * 230, y: 0, w: 200, h: 175, nombre: n, desc: d }); });
	s += persona({ x: 950, y: 0, w: 200, h: 175, nombre: "Visitante", desc: "Sin iniciar sesión." });
	s += limite({ x: 30, y: 285, w: 1240, h: 835, nombre: "TitanCoach", tipo: "Sistema de software · un solo Worker en Cloudflare", gris: true });
	s += caja({ x: 300, y: 320, w: 420, h: 190, nombre: "Aplicación web", tipo: "Contenedor: React 19, Vite, Tailwind", desc: "Pantallas del socio, recepción, entrenador y administrador; móvil primero. Incluye el widget de Turnstile.", fill: C.contenedor, forma: "navegador" });
	s += caja({ x: 900, y: 320, w: 300, h: 190, nombre: "Portada pública", tipo: "Contenedor: HTML, CSS y JS estáticos", desc: "Aforo en vivo, horario, mapa, WhatsApp y Tito (carga diferida).", fill: C.contenedor, forma: "navegador" });
	s += caja({ x: 480, y: 600, w: 500, h: 200, nombre: "API", tipo: "Contenedor: Cloudflare Worker, Hono, TypeScript", desc: "Reglas de negocio, sesión, roles y validación; sirve también los archivos estáticos de la portada y la aplicación.", fill: C.contenedor });
	s += caja({ x: 70, y: 880, w: 310, h: 170, nombre: "Tarea programada", tipo: "Contenedor: Cron Trigger */30", desc: "Cierra visitas al terminar el horario y purga registros vencidos.", fill: C.contenedor });
	s += caja({ x: 480, y: 870, w: 300, h: 200, nombre: "Base de datos", tipo: "Contenedor: Cloudflare D1 (SQLite)", desc: "15 tablas: usuarios, visitas, rutinas, mediciones, sesiones y cupos de IA.", fill: C.contenedor, forma: "cilindro" });
	s += caja({ x: 870, y: 870, w: 300, h: 200, nombre: "Almacén de imágenes", tipo: "Contenedor: Cloudflare R2", desc: "Imágenes de los ejercicios.", fill: C.contenedor, forma: "cilindro" });
	const E = [["Google Maps", "Mapa de la dirección.", 300], ["WhatsApp", "Chat de inscripción.", 480], ["Cloudflare Turnstile", "Verificación contra robots.", 650], ["Cloudflare Workers AI", "Llama 3.3 70B y 3.1 8B.", 870]];
	E.forEach(([n, d, y]) => { s += caja({ x: 1400, y, w: 300, h: 140, nombre: n, tipo: "Sistema externo", desc: d, fill: C.externo }); });
	const tx = [380, 470, 560, 650], lab = [["Ve su rutina y progreso"], ["Marca entradas y salidas"], ["Crea y asigna rutinas"], ["Revisa reportes y configura"]];
	P.forEach((_, i) => {
		const cx = 150 + i * 230;
		s += rel({ pts: [[cx, 175], [tx[i], 320]], lx: (cx + tx[i]) / 2 + (i < 2 ? -14 : 14), ly: 228, txt: lab[i][0], tec: "HTTPS", ancho: 150 });
	});
	s += rel({ pts: [[1050, 175], [1050, 320]], lx: 1060, ly: 228, txt: "Consulta aforo; pregunta a Tito", tec: "HTTPS", ancho: 170, anchor: "start" });
	s += rel({ pts: [[600, 510], [600, 600]], lx: 590, ly: 555, txt: "Llama con la cookie de sesión", tec: "JSON/HTTPS", ancho: 210, anchor: "end" });
	s += rel({ pts: [[950, 510], [950, 600]], lx: 962, ly: 555, txt: "Lee el aforo; envía preguntas a Tito", tec: "JSON/HTTPS", ancho: 210, anchor: "start" });
	s += rel({ pts: [[1200, 370], [1400, 370]], lx: 1300, ly: 352, txt: "Inserta el mapa", tec: "iframe", ancho: 170 });
	s += rel({ pts: [[1200, 470], [1300, 470], [1300, 550], [1400, 550]], lx: 1300, ly: 510, txt: "Enlaza el chat", tec: "wa.me", ancho: 140 });
	s += rel({ pts: [[980, 700], [1400, 700]], lx: 1190, ly: 680, txt: "Valida el token del ingreso", tec: "HTTPS siteverify", ancho: 300 });
	s += rel({ pts: [[980, 770], [1330, 770], [1330, 940], [1400, 940]], lx: 1160, ly: 750, txt: "Pide borradores, resúmenes y respuestas", tec: "binding AI", ancho: 330 });
	s += rel({ pts: [[630, 800], [630, 870]], lx: 620, ly: 835, txt: "Lee y escribe", tec: "SQL, binding D1", ancho: 160, anchor: "end" });
	s += rel({ pts: [[900, 800], [900, 836], [1020, 836], [1020, 870]], lx: 1030, ly: 830, txt: "Guarda y sirve imágenes", tec: "binding R2", ancho: 200, anchor: "start" });
	s += rel({ pts: [[380, 965], [480, 965]], lx: 430, ly: 935, txt: "Cierra visitas", tec: "SQL", ancho: 100 });
	return svg(1740, 1310, "NIVEL 2", "Diagrama de contenedores: TitanCoach",
		"Las piezas que se despliegan y cómo se comunican. Todo corre en un solo Worker de Cloudflare con sus bindings.", s,
		[["Persona", C.persona, "persona"], ["Contenedor", C.contenedor], ["Almacenamiento", C.contenedor, "cilindro"], ["Sistema externo", C.externo], ["Límite del sistema", "", "limite"], ["Relación", "", "rel"]]);
}

// ---------- Nivel 3: componentes de la API ----------
function nivel3() {
	let s = "";
	const K = (o) => caja({ ...o, fill: C.componente, oscuro: true });
	s += caja({ x: 30, y: 100, w: 250, h: 140, nombre: "Portada pública", tipo: "Contenedor: HTML estático", desc: "Aforo y Tito.", fill: C.contenedor, forma: "navegador" });
	s += caja({ x: 30, y: 290, w: 250, h: 140, nombre: "Aplicación web", tipo: "Contenedor: React", desc: "Pantallas por rol.", fill: C.contenedor, forma: "navegador" });
	s += limite({ x: 320, y: 50, w: 1210, h: 1150, nombre: "API", tipo: "Contenedor: Cloudflare Worker, Hono, TypeScript" });
	const tub = [["Cabeceras de seguridad", "Middleware Hono", "CSP, HSTS y X-Frame-Options en cada respuesta."],
		["Sesión", "Middleware Hono", "Cookie HttpOnly y Secure; busca la sesión vigente."],
		["Control de roles", "Middleware Hono", "Solo deja pasar a los roles de cada ruta."],
		["Validación", "Zod 4", "Valida cuerpo y parámetros; errores con un formato único."]];
	tub.forEach(([n, t, d], i) => { s += K({ x: 360, y: 100 + i * 190, w: 240, h: 140, nombre: n, tipo: `Componente: ${t}`, desc: d }); });
	for (let i = 0; i < 3; i++) s += rel({ pts: [[480, 240 + i * 190], [480, 290 + i * 190]], lx: 490, ly: 265 + i * 190, txt: "Continúa", ancho: 90, anchor: "start" });
	s += rel({ pts: [[280, 170], [360, 170]], lx: 320, ly: 150, txt: "Peticiones", tec: "JSON/HTTPS", ancho: 80 });
	s += rel({ pts: [[280, 360], [330, 360], [330, 215], [360, 215]], lx: 300, ly: 395, txt: "", ancho: 80 });
	s += grupo({ x: 690, y: 80, w: 660, h: 790, nombre: "Rutas de la API (8 módulos)" });
	const A = [["Reportes", "/reportes", "Afluencia por día y hora; exporta CSV."],
		["Configuración y personal", "/config, /personal", "Aforo máximo, horario y cuentas."],
		["Socios y progreso", "/socios, /mi/progreso", "Alta de socios, mediciones, peso e IMC."],
		["Aforo y visitas", "/aforo, /visitas", "Entradas y salidas por DNI con control de aforo."]];
	const B = [["Autenticación", "/auth", "Turnstile, PBKDF2 y bloqueo tras 5 fallos."],
		["Rutinas y ejercicios", "/rutinas, /mi/hoy", "Biblioteca, rutina por día y asignación."],
		["Asistente IA del personal", "/ia", "Borrador de rutina y resumen semanal con cupo."],
		["Tito (asistente de la portada)", "/asistente", "Preguntas de visitantes con cupo por huella anónima."]];
	A.forEach(([n, t, d], i) => { s += K({ x: 715, y: 120 + i * 185, w: 285, h: 145, nombre: n, tipo: `Componente: ruta ${t}`, desc: d }); });
	B.forEach(([n, t, d], i) => { s += K({ x: 1040, y: 120 + i * 185, w: 285, h: 145, nombre: n, tipo: `Componente: ruta ${t}`, desc: d }); });
	s += rel({ pts: [[600, 760], [690, 760]], lx: 645, ly: 800, txt: "Entrega la petición validada", ancho: 100 });
	s += K({ x: 715, y: 960, w: 285, h: 150, nombre: "Caché del aforo", tipo: "Componente: Cache API", desc: "Guarda /api/aforo 10 s en el borde y lo renueva." });
	s += K({ x: 1040, y: 960, w: 285, h: 150, nombre: "Cliente de IA", tipo: "Componente: interfaz Ia", desc: "IA real, simulada o de prueba; espera máxima de 20 s." });
	s += rel({ pts: [[857, 830], [857, 960]], lx: 867, ly: 895, txt: "Guarda y renueva", ancho: 110, anchor: "start" });
	s += rel({ pts: [[1182, 830], [1182, 960]], lx: 1192, ly: 895, txt: "Pide texto", ancho: 110, anchor: "start" });
	s += rel({ pts: [[1040, 560], [1020, 560], [1020, 1000], [1040, 1000]], lx: 1012, ly: 920, txt: "Pide JSON", ancho: 90, anchor: "end" });
	const X = [["Cloudflare Turnstile", "Sistema externo", "Verificación contra robots.", C.externo, 120, "caja"],
		["Almacén de imágenes", "Contenedor: R2", "Imágenes de ejercicios.", C.contenedor, 305, "cilindro"],
		["Base de datos", "Contenedor: D1 (SQLite)", "15 tablas.", C.contenedor, 520, "cilindro"],
		["Cloudflare Workers AI", "Sistema externo", "Llama 3.3 70B y 3.1 8B.", C.externo, 965, "caja"]];
	X.forEach(([n, t, d, f, y, forma]) => { s += caja({ x: 1600, y, w: 270, h: forma === "cilindro" ? 175 : 145, nombre: n, tipo: t, desc: d, fill: f, forma }); });
	s += rel({ pts: [[1325, 192], [1600, 192]], lx: 1462, ly: 172, txt: "Valida el token", tec: "HTTPS", ancho: 200 });
	s += rel({ pts: [[1325, 380], [1600, 380]], lx: 1462, ly: 360, txt: "Imágenes de ejercicios", tec: "binding R2", ancho: 220 });
	s += rel({ pts: [[1350, 620], [1600, 620]], lx: 1470, ly: 597, txt: "Las rutas leen y escriben", tec: "SQL, binding D1", ancho: 220 });
	s += rel({ pts: [[1325, 1035], [1600, 1035]], lx: 1462, ly: 1015, txt: "Ejecuta el modelo", tec: "binding AI", ancho: 220 });
	s += rel({ pts: [[360, 395], [300, 395], [300, 1240], [1900, 1240], [1900, 640], [1870, 640]], lx: 1120, ly: 1225, txt: "La sesión se busca en D1 en cada petición", tec: "SQL", ancho: 600 });
	return svg(1940, 1480, "NIVEL 3", "Diagrama de componentes: API de TitanCoach",
		"Cómo está organizada la API por dentro: cadena de middleware, rutas por módulo y servicios de apoyo.", s,
		[["Componente", C.componente, "", true], ["Contenedor", C.contenedor], ["Sistema externo", C.externo], ["Límite del contenedor", "", "limite"], ["Relación", "", "rel"]]);
}

const salida = { "c4-1-contexto.svg": nivel1(), "c4-2-contenedores.svg": nivel2(), "c4-3-componentes-api.svg": nivel3() };
for (const [n, c] of Object.entries(salida)) writeFileSync(join(DIR, n), c);
console.log("SVG generados:", Object.keys(salida).join(", "));
