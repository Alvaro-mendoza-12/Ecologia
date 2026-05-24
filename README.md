# EcoAcademia Intensiva

Plataforma educativa interactiva generada desde los 6 PDFs del curso de Ecología ubicados en esta carpeta.

## Ejecutar localmente

```bash
npm install
npm run dev
```

La app queda disponible en `http://127.0.0.1:5173/`.

## Generación del contenido

```bash
npm run ingest
```

El script lee automáticamente los PDFs del directorio raíz y genera `public/data/ecologia-course.json`. Las lecciones, flashcards, preguntas, minijuegos y exámenes se construyen de forma extractiva desde esos PDFs.

## Producción

```bash
npm run build
npm run preview
```

El build incluye el JSON generado y queda listo en `dist/` para Vercel o GitHub Pages.

## Verificación

```bash
npm run lint
npm run build
```
