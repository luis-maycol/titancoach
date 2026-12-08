import type { Page } from "@playwright/test";

// T051: revisión de accesibilidad dentro de la página (sin dependencias externas):
// contraste AA, objetivos táctiles ≥ 44 px, etiquetas y nombres, alt de imágenes e idioma.

export interface Hallazgo {
	regla: "contraste" | "tamano" | "etiqueta" | "nombre" | "alt" | "idioma";
	detalle: string;
}

export async function auditar(page: Page): Promise<Hallazgo[]> {
	return page.evaluate(() => {
		const hallazgos: { regla: string; detalle: string }[] = [];
		const visible = (el: Element) => {
			const r = el.getBoundingClientRect();
			const s = getComputedStyle(el);
			return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
		};
		const describir = (el: Element) => {
			const t = (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.getAttribute("placeholder") || el.id || el.tagName).trim().replace(/\s+/g, " ");
			return `${el.tagName.toLowerCase()} «${t.slice(0, 40)}»`;
		};

		if (!document.documentElement.lang.startsWith("es")) hallazgos.push({ regla: "idioma", detalle: `lang="${document.documentElement.lang}"` });

		// Etiquetas de campos
		for (const el of document.querySelectorAll("input:not([type=hidden]), select, textarea")) {
			if (!visible(el) && !(el as HTMLInputElement).labels?.length) continue;
			const tieneEtiqueta = (el as HTMLInputElement).labels?.length || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
			if (!tieneEtiqueta) hallazgos.push({ regla: "etiqueta", detalle: describir(el) });
		}

		// Nombres y tamaño de botones y enlaces
		for (const el of document.querySelectorAll("button, a[href], [role=button]")) {
			if (!visible(el)) continue;
			const nombre = (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.querySelector("img")?.getAttribute("alt") || "").trim();
			if (!nombre) hallazgos.push({ regla: "nombre", detalle: el.outerHTML.slice(0, 80) });
			// Los enlaces dentro de un párrafo quedan exceptuados (WCAG 2.5.8, "en línea").
			if (el.tagName === "A" && el.closest("p, li > span, small")) continue;
			const r = el.getBoundingClientRect();
			if (Math.round(r.width) < 44 || Math.round(r.height) < 44) {
				hallazgos.push({ regla: "tamano", detalle: `${describir(el)} ${Math.round(r.width)}×${Math.round(r.height)}` });
			}
		}

		// Imágenes
		for (const img of document.querySelectorAll("img")) {
			if (!img.hasAttribute("alt")) hallazgos.push({ regla: "alt", detalle: img.getAttribute("src") ?? "" });
		}

		// Contraste del texto (fondo sólido calculado subiendo por los ancestros)
		const rgba = (c: string) => {
			const m = c.match(/rgba?\(([^)]+)\)/);
			if (!m) return null;
			const [r, g, b, a = "1"] = m[1]!.split(/[ ,/]+/).filter(Boolean);
			return [Number(r), Number(g), Number(b), Number(a)] as const;
		};
		const lum = ([r, g, b]: readonly number[]) => {
			const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
			return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
		};
		const mezclar = (arriba: readonly number[], abajo: readonly number[]) => {
			const a = arriba[3]!;
			return [0, 1, 2].map((i) => arriba[i]! * a + abajo[i]! * (1 - a)).concat(1);
		};
		const fondo = (el: Element | null): number[] | "imagen" => {
			const capas: (readonly number[])[] = [];
			for (let n = el; n; n = n.parentElement) {
				const s = getComputedStyle(n);
				if (s.backgroundImage !== "none" && !s.backgroundImage.startsWith("linear-gradient")) return "imagen";
				const c = rgba(s.backgroundColor);
				if (c && c[3] > 0) {
					capas.push(c);
					if (c[3] >= 1) break;
				}
			}
			let color: number[] = [36, 40, 42, 1];
			for (const c of capas.reverse()) color = mezclar(c, color);
			return color;
		};
		const vistos = new Set<string>();
		const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let t = recorrido.nextNode(); t; t = recorrido.nextNode()) {
			const texto = t.textContent?.trim();
			const el = t.parentElement;
			if (!texto || !el || !visible(el) || el.closest("[aria-hidden=true], svg, option")) continue;
			const s = getComputedStyle(el);
			const color = rgba(s.color);
			const bg = fondo(el);
			if (!color || bg === "imagen") continue;
			const delante = mezclar(color.map((v, i) => (i === 3 ? v * Number(s.opacity) : v)), bg);
			const [l1, l2] = [lum(delante), lum(bg)].sort((a, b) => b - a);
			const ratio = (l1! + 0.05) / (l2! + 0.05);
			const px = Number.parseFloat(s.fontSize);
			const grande = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
			const minimo = grande ? 3 : 4.5;
			if (ratio < minimo - 0.05) {
				const clave = `${s.color}|${bg.join(",")}|${px}`;
				if (vistos.has(clave)) continue;
				vistos.add(clave);
				hallazgos.push({ regla: "contraste", detalle: `«${texto.slice(0, 30)}» ${ratio.toFixed(2)}:1 (mín. ${minimo}) ${s.color} ${px}px` });
			}
		}
		return hallazgos as never;
	});
}
