import { open } from './_comun.mjs';

let session = [];

export default {
  storage: { cpc_selected_account_ids: '[]', cpc_selected_region: '' },
  async setup(h) {
    // Pantalla de login: sin la cookie de sesión (se repone en la escena 1, como si hubiera entrado con Google)
    const ctx = h.page.context();
    session = (await ctx.cookies()).filter(c => c.name.includes('session-token'));
    await ctx.clearCookies();
    await open(h, '/login', 'CONECTAR CON GOOGLE');
  },
  scenes: [
    // Entra con tu cuenta de Google
    async (h) => {
      await h.highlight(h.page.getByRole('button', { name: /CONECTAR CON GOOGLE/ }), 2500);
      await h.move(h.page.getByRole('button', { name: /CONECTAR CON GOOGLE/ }));
      await h.page.context().addCookies(session);
      await h.page.goto(new URL('/dashboard', h.page.url()).href, { waitUntil: 'domcontentloaded' });
      await h.page.getByText('AD_MONITOR').waitFor({ timeout: 60000 });
      await h.wait(800);
    },
    // Elige las cuentas
    async (h) => {
      await h.click(h.page.getByRole('button', { name: /Seleccionar cuenta/ }));
      await h.type(h.page.getByPlaceholder('Buscar por nombre o país...'), 'Aurora', 90);
      await h.click(h.page.locator('aside button').filter({ hasText: '01. Viajes Aurora ES' }).first());
      await h.click(h.page.locator('aside button').filter({ hasText: '02. Viajes Aurora FR' }).first());
      await h.click(h.page.locator('aside button').filter({ hasText: /^\W*Cerrar$/ }).first());
      await h.click(h.page.locator('aside button').filter({ hasText: /^ES$/ }).first());
      await h.wait(800);
    },
    // Conoce el menú
    async (h) => {
      const nav = (label) => h.page.locator('aside a').filter({ hasText: label }).first();
      await h.highlight(nav('Overview'), 1300);
      for (const l of ['IS Monitor', 'CPC Analysis', 'CPA Analysis', 'ROAS Analysis']) await h.move(nav(l));
      for (const l of ['Alerts', 'Reports', 'Audit', 'Config']) await h.move(nav(l));
      await h.highlight(nav('Guía'), 1200);
      await h.highlight(h.page.getByRole('button', { name: 'Ver la guía de esta sección' }), 1500);
    },
    // Actualiza y cierra sesión
    async (h) => {
      await h.highlight(h.page.getByRole('button', { name: /Actualizar/ }), 1600);
      await h.highlight(h.page.getByRole('button', { name: 'Cerrar sesión' }), 1600);
    },
  ],
};
