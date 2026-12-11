import { button, open, selectAccounts } from './_comun.mjs';

const row = (h, name) => h.page.locator('tbody tr').filter({ hasText: name }).first();

export default {
  storage: selectAccounts('4810020001'),
  async setup(h) {
    await open(h, '/dashboard', 'ES | MARCA | Exact');
  },
  scenes: [
    // Tarjetas y periodo
    async (h) => {
      await h.highlight(h.page.getByText('Total Clicks').first().locator('xpath=ancestor::div[contains(@class,"grid")][1]'), 2500);
      await h.click(button(h, '7 días'));
      await h.wait(1500);
      await h.click(button(h, '30 días'));
    },
    // Encontrar problemas
    async (h) => {
      await h.click(button(h, 'ALERTA'));
      await h.click(h.page.locator('th').filter({ hasText: 'Uso %' }).first());
      await h.wait(400);
      await h.highlight(h.page.locator('tbody tr').first(), 2200);
    },
    // Cambiar techos
    async (h) => {
      await h.click(h.page.locator('tbody tr').nth(0).locator('input[type="checkbox"]'));
      await h.click(h.page.locator('tbody tr').nth(1).locator('input[type="checkbox"]'));
      await h.type(h.page.getByText('Nuevo CPC techo (€)').locator('xpath=following::input[1]'), '0,85', 90);
      await h.highlight(button(h, 'Enviar a Google Ads'), 2200);
    },
    // Detalle y recomendación
    async (h) => {
      await h.click(button(h, 'ALERTA'));
      await h.click(row(h, 'ES | GEN | Vuelos baratos').locator('td').nth(1));
      const expert = h.page.getByText('✦ Recomendación Experto');
      await expert.waitFor({ timeout: 20000 });
      await h.page.getByText('Techo CPC recomendado').waitFor({ timeout: 20000 });
      await h.move(expert);
      await h.highlight(h.page.getByText('Techo CPC recomendado').locator('xpath=..'), 2000);
      await h.highlight(h.page.getByRole('button', { name: /Aplicar recomendación/ }), 2000);
    },
  ],
};
