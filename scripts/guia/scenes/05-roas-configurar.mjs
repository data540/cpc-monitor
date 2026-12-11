import { button, card, open, tab } from './_comun.mjs';

// Etiqueta de un campo de Reglas y umbrales (el <label> envuelve el texto y el input)
const field = (h, text) => h.page.locator('label').filter({ hasText: text }).first();

export default {
  demo: { roas: 'empty' },
  storage: { roas_client: '' },
  async setup(h) {
    await open(h, '/dashboard/roas-analysis', 'Sugerencias por nombre de cuenta');
  },
  scenes: [
    // Nuevo cliente
    async (h) => {
      await h.click(tab(h, 'Configuración'));
      await h.highlight(card(h, 'Nuevo cliente'), 1800);
      await h.click(h.page.getByRole('button', { name: /^Viajes Aurora \(\d+\)$/ }));
    },
    // País y mercado
    async (h) => {
      await h.highlight(h.page.locator('th').filter({ hasText: /^País$/ }).first(), 1300);
      await h.highlight(h.page.locator('th').filter({ hasText: /^Mercado$/ }).first(), 1300);
      await h.highlight(h.page.getByPlaceholder('Nombre del cliente'), 1200);
      const create = h.page.getByRole('button', { name: /^Crear cliente con \d+ cuentas$/ });
      await h.highlight(create, 1200);
      await h.click(create);
      await h.page.getByText('Este cliente aún no tiene objetivos').first().waitFor({ timeout: 20000 });
      await h.click(tab(h, 'Configuración'));
      await h.page.getByText('Importar Excel de objetivos', { exact: true }).waitFor({ timeout: 20000 });
    },
    // Importar el Excel
    async (h) => {
      const input = h.page.locator('input[type="file"]');
      await h.move(input);
      await input.setInputFiles({ name: 'objetivos-viajes-aurora.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('demo') });
      await h.wait(500);
      await h.click(button(h, 'Vista previa'));
      const save = h.page.getByRole('button', { name: 'Guardar como objetivos activos' });
      await save.waitFor({ timeout: 20000 });
      await h.highlight(card(h, 'ROAS anual por tipo de campaña (Google Ads)'), 2200);
      await h.click(save);
      await h.wait(1500);
    },
    // Reglas, Bing y Meta
    async (h) => {
      await h.click(tab(h, 'Configuración'));
      await h.move(h.page.getByText('Reglas y umbrales', { exact: true }));
      await h.highlight(field(h, 'Marca: el nombre de la campaña contiene'), 1800);
      await h.highlight(field(h, 'Hoja de Bing'), 1400);
      await h.highlight(field(h, 'Tabla de Meta'), 1400);
      await h.highlight(button(h, 'Guardar reglas'), 1400);
    },
  ],
};
