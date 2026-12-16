import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// El blog pasa a render en servidor (output: 'server') para leer los posts de
// la API del dashboard en runtime. Si la API cae, cada página muestra los tres
// markdown de `src/archive/posts` como respaldo y lo avisa explícitamente.
export default defineConfig({
  site: 'https://blog.pandoras.finance',
  output: 'server',
  adapter: vercel(),
});
