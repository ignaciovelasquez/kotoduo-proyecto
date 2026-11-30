import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONT_DIR = path.resolve(__dirname, '..');

test('next.config.mjs configura rewrites para /api/ y /media/ preservando trailing slash', async () => {
  const cfgPath = path.join(FRONT_DIR, 'next.config.mjs');
  const mod = await import(`file://${cfgPath.replace(/\\/g, '/')}`);
  const cfg = mod.default;

  assert.equal(cfg.skipTrailingSlashRedirect, true);
  const rewrites = await cfg.rewrites();
  const sources = rewrites.map((r) => r.source);
  assert.ok(sources.includes('/api/:path*/'));
  assert.ok(sources.includes('/api/:path*'));
  assert.ok(sources.includes('/media/:path*'));
});

test('PWA manifest.json e íconos PNG 192x192 y 512x512 válidos existen', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(FRONT_DIR, 'public', 'manifest.json'), 'utf8')
  );
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');

  for (const size of ['192', '512']) {
    const iconPath = path.join(FRONT_DIR, 'public', `icon-${size}.png`);
    assert.ok(fs.existsSync(iconPath), `Falta icon-${size}.png`);
    const buf = fs.readFileSync(iconPath);
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
});

test('Service Worker sw.js excluye /api/ y /media/ del caché (OWASP ASVS)', () => {
  const sw = fs.readFileSync(path.join(FRONT_DIR, 'public', 'sw.js'), 'utf8');
  assert.match(sw, /pathname\.startsWith\('\/api\/'\)/);
  assert.match(sw, /pathname\.startsWith\('\/media\/'\)/);
});

test('data/mockData.ts define exactamente las 6 áreas oficiales del taller', () => {
  const mock = fs.readFileSync(path.join(FRONT_DIR, 'data', 'mockData.ts'), 'utf8');
  for (const area of ['CORTE', 'SUBLIMACION', 'BORDADO', 'CONFECCION', 'LETREROS', 'EMPAQUE']) {
    assert.ok(mock.includes(`'${area}'`), `Falta área oficial ${area}`);
  }
  assert.ok(!mock.includes("'TERMINACIONES'"), 'No debe existir TERMINACIONES en catálogo oficial');
});

test('LoginView.tsx no expone contraseñas ni cuentas semilla y maneja HTTP 429', () => {
  const login = fs.readFileSync(path.join(FRONT_DIR, 'components', 'LoginView.tsx'), 'utf8');
  assert.ok(!login.includes('Kotoduo2026!'));
  assert.ok(!login.includes('kotoduo2026'));
  assert.ok(!login.includes('Cuentas semilla locales'));
  assert.ok(login.includes('429'));
});

test('lib/api.ts envía credentials include y no persiste tokens en localStorage', () => {
  const api = fs.readFileSync(path.join(FRONT_DIR, 'lib', 'api.ts'), 'utf8');
  assert.ok(api.includes("credentials: 'include'"));
  assert.ok(!api.includes('localStorage'));
});

test('Landing comercial /mi-pagina-web existe, es pública y sus imágenes locales existen', () => {
  const page = fs.readFileSync(path.join(FRONT_DIR, 'app', 'mi-pagina-web', 'page.tsx'), 'utf8');
  const landing = fs.readFileSync(path.join(FRONT_DIR, 'components', 'CommercialLanding.tsx'), 'utf8');
  assert.ok(page.includes('CommercialLanding'));
  assert.ok(landing.includes('56996593872'));
  assert.ok(landing.includes('ventas@kotoduo.cl'));
  assert.ok(landing.includes('Acceso Taller'));
  assert.ok(landing.includes('rotate-y-180'));

  for (const img of [
    'hero-taller.jpg',
    'servicio-exterior.jpg',
    'servicio-textil.jpg',
    'servicio-merchandising.jpg',
    'servicio-imprenta.jpg',
  ]) {
    assert.ok(
      fs.existsSync(path.join(FRONT_DIR, 'public', 'images', img)),
      `Falta imagen ${img}`
    );
  }
});
