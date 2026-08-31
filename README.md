# Aurello — Orange Spritz, Ready to Drink

Cinematic landing para **Aurello Orange Spritz**.

Demo en vivo: Vercel (`vite`).

Referencia: `landing-pages/aurello-beverage.html` (threeui)

## Stack

- **Vite** (vanilla) — build → `dist/`
- **Three.js 0.160** — cans 3D (cylinder + caps) + citrus slices (instanced planes / single disc)
- **GSAP 3.12 + ScrollTrigger** — scrollytelling, pinned sections, timelines (vía CDN, igual que original)
- **Tailwind CDN** — utilidades mínimas (original)
- Fuentes: Bebas Neue, Caveat, DM Sans, Roboto Slab (Google Fonts)

## Estructura

```
index.html                  ← aurello-beverage.html byte-for-byte + import three
aurello-assets/
  aurello-3d.js             ← WebGL can + citrus (10 contextos, DPR cap 2, reduced-motion, visibility-aware)
public/                     ← static (vacío, assets son remotos supabase)
vite.config.js
vercel.json                 ← preset vite
package.json
```

## Efectos preservados

- Loader citrus (rings + word reveal) → `is-loading` / `is-dismissing`
- `journey-can` fixed que viaja entre secciones (GSAP timeline `.hero`, `.intro`, `.gas`)
- Intro lens reveal (ellipse clipPath) + visual-story (clipPath inset)
- Product range horizontal (`range-track` scrub 1.68vw)
- Can collection con `can-product-card` parallax
- Ingredients / Serve / Story / Marquee / FAQ / Contact / Footer timelines
- Bubbles citrus: hero + page-citrus-field (CSS `i.bubble`/`i.page-citrus-slice`) + versión three.js (`canvas.citrus3d`) con `has-aurello-3d`
- Three.js mejora: si WebGL/texture falla, queda el fallback 2D pintado en cada canvas

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # dist/
npm run preview # http://localhost:4173
```

## Deploy Vercel

- Framework preset: `Vite`
- Build command: `npm run build`
- Output: `dist`
- No env vars requeridas. Assets son URLs supabase públicas.

## Notas

- `aurello-beverage.html` se mantiene byte-for-byte salvo el import ES de `aurello-assets/aurello-3d.js` (ahora con `three` npm, no CDN).
- `spritz-assets/` locales no son necesarios: los estilos finales sobreescriben con supabase URLs.
- `has-aurello-3d` oculta `i.bubble`/`page-citrus-slice` y muestra canvas WebGL.
- Respeta `prefers-reduced-motion: reduce` y `document.hidden` (pausa rAF).
```
