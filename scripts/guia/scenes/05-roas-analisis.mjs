import { button, card, open, tab } from './_comun.mjs';

// Tarjeta de un grupo (Total, tipo o mercado) del Resumen
const group = (h, label) => h.page.locator('div.rounded-lg.p-4').filter({ has: h.page.locator('p', { hasText: new RegExp(`^${label}$`) }) }).first();

export default {
  demo: { roas: 'configured' },
  storage: { roas_client: 'aurora' },
  async setup(h) {
    await open(h, '/dashboard/roas-analysis', 'Acumulado');
  },
  scenes: [
    // Resumen
    async (h) => {
      await h.click(button(h, '30 d'));
      await h.wait(800);
      await h.highlight(group(h, 'Total'), 2200);
      await h.highlight(group(h, 'España').locator('xpath=..'), 2200);
    },
    // Acumulado del año
    async (h) => {
      const ytd = h.page.getByText(/^Acumulado \d{4}/).first().locator('xpath=ancestor::section[1]');
      await h.move(ytd);
      await h.highlight(h.page.locator('th').filter({ hasText: 'Necesario resto del año' }).first(), 2500);
    },
    // Por qué no cumple
    async (h) => {
      await h.click(tab(h, 'Tipos y mercados'));
      await h.highlight(card(h, 'ROAS por tipo × mercado'), 2200);
      await h.highlight(h.page.locator('th').filter({ hasText: 'Diagnóstico' }).first(), 2000);
    },
    // Campañas
    async (h) => {
      await h.click(tab(h, 'Campañas'));
      await h.click(h.page.getByRole('button', { name: /Todos los estados/ }).first());
      await h.click(h.page.getByText('No cumple', { exact: true }).first());
      await h.page.keyboard.press('Escape');
      await h.page.mouse.click(1700, 140);
      await h.click(h.page.locator('th').filter({ hasText: /^Inversión/ }).first());
      await h.wait(400);
      await h.highlight(h.page.locator('tbody tr').first(), 1800);
    },
    // Otros canales
    async (h) => {
      await h.click(button(h, 'Bing'));
      await h.click(tab(h, 'Resumen'));
      await group(h, 'Total').waitFor({ timeout: 20000 });
      await h.wait(600);
      await h.highlight(group(h, 'Total'), 2200);
      await h.click(button(h, 'Google Ads'));
    },
  ],
};
