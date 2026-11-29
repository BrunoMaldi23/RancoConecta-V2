<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes â€” APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` â€” verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# RancoConecta — Reglas del Proyecto

## Contexto y Alcance
Plataforma B2B y directorio visual de comercios, oficios y servicios para la cuenca del Lago Ranco (Futrono, Lago Ranco, Llifén, Riñinahue y alrededores), con diseño limpio y minimalista.

## Sistema Visual (Tokens Obligatorios)
- Fondo principal: `#FFFFFF`
- Superficies: `#F8FAFC`
- Bordes: `#E2E8F0`
- Texto principal: `#0F172A`
- Texto secundario: `#475569`
- Acento principal (verde bosque): `#15803D`
- Tipografía: `Plus Jakarta Sans` o `Inter`
- Responsividad obligatoria: móvil (`390px`), tablet (`768px–1024px`) y desktop (`1280px–1440px+`) sin desplazamiento horizontal.
- Para nuevas propuestas o ajustes visuales de interfaz, apoyarse en Google Stitch.

## Arquitectura y Stack
- Next.js (App Router, respetando las convenciones de esta versión en `node_modules/next/dist/docs/`) + TypeScript + Tailwind CSS.
- Backend/DB: Supabase (PostgreSQL, Auth, Storage, Row Level Security).
- Validación de datos: `zod` en Server Actions / rutas de API.
- Cumplimiento de normativa chilena de protección de datos personales (consentimiento trazable, transparencia, exportación y eliminación/anonimización de datos en `/cuenta`).

## Referencia Visual (Google Stitch)
- La carpeta `stitch-reference/` contiene las exportaciones HTML/Tailwind de las vistas y modales diseñados en Stitch.
- Úsala como referencia fiel de estructura, jerarquía, textos y clases Tailwind al construir los componentes en `src/`, pero nunca importes ni ejecutes archivos directamente desde `stitch-reference/`.
