import { button, card, open, selectAccounts, tab } from './_comun.mjs';

export default {
  storage: selectAccounts('4810020004'),
  async setup(h) {
    await open(h, '/dashboard/cpa-analysis', 'Semáforo de campañas');
  },
  scenes: [
    // Resumen
    async (h) => {
      await h.click(button(h, '30 d'));
      await h.highlight(card(h, 'Semáforo de campañas'), 2500);
    },
    // Campañas
    async (h) => {
      await h.click(tab(h, 'Campañas'));
      await h.page.locator('.recharts-surface').first().waitFor({ timeout: 20000 });
      await h.highlight(h.page.locator('.recharts-surface').first().locator('xpath=ancestor::section[1]'), 2500);
      await h.click(h.page.getByRole('button', { name: /Todos los estados/ }).first());
      await h.click(h.page.getByText('CPA > referencia +20 %', { exact: true }).first());
      await h.page.keyboard.press('Escape');
      await h.page.mouse.click(1700, 140);
    },
    // Segmentos
    async (h) => {
      await h.click(tab(h, 'Segmentos'));
      await h.highlight(card(h, 'CPA por hora y día de la semana'), 2500);
      await h.move(h.page.getByText(/CPA por dispositivo/).first());
    },
    // Desperdicio
    async (h) => {
      await h.click(tab(h, 'Desperdicio'));
      await h.click(h.page.getByText('Solo sin conversiones', { exact: true }).first());
      await h.highlight(h.page.getByRole('button', { name: /Copiar \d+ negativas/ }), 1800);
      await h.highlight(h.page.getByRole('button', { name: /⬇ csv/i }).first(), 1200);
      await h.highlight(h.page.getByRole('button', { name: /⬇ txt/i }).first(), 1200);
    },
    // Simulador
    async (h) => {
      await h.click(tab(h, 'Simulador'));
      const base = h.page.locator('tr').filter({ has: h.page.getByText('actual', { exact: true }) }).first();
      await h.highlight(base, 2200);
      await h.highlight(h.page.locator('th').filter({ hasText: 'CPA marginal' }).first(), 2000);
    },
    // Análisis IA
    async (h) => {
      await h.click(tab(h, 'Análisis IA'));
      await h.click(h.page.getByRole('button', { name: /Analizar con IA/ }));
      await h.page.getByText('CPA objetivo sugerido', { exact: true }).waitFor({ timeout: 30000 });
      await h.highlight(card(h, 'CPA objetivo sugerido'), 2200);
      await h.highlight(h.page.getByRole('button', { name: /Descargar HTML/ }), 1800);
    },
  ],
};
