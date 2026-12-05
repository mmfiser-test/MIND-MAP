/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** Číslo verze aplikace z package.json (např. 1.0.1). */
const APP_SEMVER: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

/** Označení buildu: datum a čas sestavení + zkrácený git commit. */
function buildVersion(): string {
  let sha = '';
  try {
    sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    /* mimo git */
  }
  const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
  return sha ? `${ts} UTC (${sha})` : `${ts} UTC`;
}

/**
 * Přísná Content-Security-Policy – vkládá se jen do produkčního buildu
 * (vývojový server Vite potřebuje inline skripty a WebSocket pro HMR).
 *
 * style-src 'unsafe-inline' je nutné kvůli inline atributům `style`,
 * které používá React Flow pro pozicování uzlů a hran.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function cspPlugin(IS_TEST_BUILD: boolean): Plugin {
  return {
    name: 'mapa-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const tags = [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend' as const,
        },
      ];
      if (!IS_TEST_BUILD) return { html, tags };
      // Testovací verze: označení už v HTML (titulek, atribut pro barvy) a zákaz indexování.
      return {
        html: html
          .replace('<title>Mapa projektů</title>', '<title>[TEST] Mapa projektů</title>')
          .replace('<html lang="cs">', '<html lang="cs" data-env="test">'),
        tags: [
          ...tags,
          {
            tag: 'meta',
            attrs: { name: 'robots', content: 'noindex' },
            injectTo: 'head' as const,
          },
        ],
      };
    },
  };
}

/**
 * Prostředí sestavení: „test“ = testovací verze (jiné úložiště, označení, formát souborů).
 * Zapíná se proměnnou VITE_APP_ENV=test (workflow) nebo režimem `--mode testenv`
 * (npm run dev:test / build:test, soubor .env.testenv).
 */
export default defineConfig(({ mode }) => {
  const IS_TEST_BUILD = process.env.VITE_APP_ENV === 'test' || mode === 'testenv';
  return {
    // Při nasazení na GitHub Pages předává workflow --base=/<repo>/ ; lokálně '/'.
    base: process.env.VITE_BASE ?? '/',
    define: {
      __APP_VERSION__: JSON.stringify(buildVersion()),
      __APP_SEMVER__: JSON.stringify(APP_SEMVER),
    },
    plugins: [
      react(),
      cspPlugin(IS_TEST_BUILD),
      VitePWA({
        // Jen service worker pro offline mezipaměť – žádný manifest, žádná instalace.
        manifest: false,
        injectRegister: 'script',
        registerType: 'autoUpdate',
        workbox: {
          // Testovací verze má vlastní názvy mezipamětí (vedle samostatné adresy a oboru SW).
          ...(IS_TEST_BUILD ? { cacheId: 'mapa-test' } : {}),
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          // Nová verze aplikace se použije hned při dalším načtení stránky.
          skipWaiting: true,
          clientsClaim: true,
        },
        devOptions: { enabled: false },
      }),
    ],
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  };
});
