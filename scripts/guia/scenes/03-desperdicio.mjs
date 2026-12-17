import { button, card, menu, open, selectAccounts, tab } from './_comun.mjs';

const PARETO = 'Dónde se concentra el gasto sin conversiones';
const table = (h) => h.page.locator('table').last();
const lastHeader = (h) => table(h).locator('th').last();
/** Celda de la última columna (CPC o ROAS) de la fila n. */
const metricCell = (h, n) => table(h).locator('tbody tr').nth(n).locator('td').last();

export default {
  demo: { roas: 'configured' },
  storage: { ...selectAccounts('4810020001'), roas_client: 'aurora' },
  async setup(h) {
    // Deja compilada la página de ROAS para que el cambio de sección sea fluido
    await open(h, '/dashboard/roas-analysis', 'Acumulado');
    await open(h, '/dashboard/cpc-analysis', 'CPC Medio Ponderado');
  },
  scenes: [
    // Qué es Desperdicio
    async (h) => {
      await h.wait(1200);
      await h.highlight(tab(h, 'Desperdicio'), 1500);
      await h.click(tab(h, 'Desperdicio'));
      await h.page.getByText(PARETO).waitFor({ timeout: 20000 });
    },
    // Dónde se va el gasto
    async (h) => {
      await h.highlight(h.page.getByText('Gasto analizado', { exact: true }).locator('xpath=../..'), 2200);
      await h.highlight(card(h, PARETO), 2200);
      await h.click(button(h, 'Palabras clave'));
      await h.wait(900);
      await h.click(button(h, 'Términos de búsqueda'));
    },
    // Clics caros
    async (h) => {
      await h.click(lastHeader(h));
      await h.highlight(lastHeader(h), 1500);
      await h.highlight(metricCell(h, 0), 1500);
      await h.highlight(metricCell(h, 1), 1200);
    },
    // Negativas y exportación
    async (h) => {
      await h.click(h.page.getByText('Solo sin conversiones', { exact: true }).first());
      await h.highlight(table(h).locator('tbody'), 2000);
      await h.highlight(h.page.getByRole('button', { name: /Copiar \d+ negativas/ }), 2000);
      await h.highlight(h.page.getByRole('button', { name: /⬇ csv/i }).first(), 1100);
      await h.highlight(h.page.getByRole('button', { name: /⬇ txt/i }).first(), 1100);
    },
    // La misma tabla con ROAS
    async (h) => {
      await h.click(menu(h, 'ROAS Analysis'));
      await h.page.getByText(/^Acumulado \d{4}/).first().waitFor({ timeout: 30000 });
      await h.click(tab(h, 'Desperdicio'));
      await h.page.getByText(PARETO).waitFor({ timeout: 20000 });
      await table(h).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      await h.wait(700);
      await h.highlight(lastHeader(h), 1500);
      await h.highlight(metricCell(h, 0), 1800);
    },
    // Cuál usar
    async (h) => {
      for (const s of ['CPC Analysis', 'CPA Analysis', 'ROAS Analysis']) await h.highlight(menu(h, s), 1900);
    },
  ],
};
