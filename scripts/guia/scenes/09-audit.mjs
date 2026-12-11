import { button, open } from './_comun.mjs';

// Bloque de la página por su encabezado (h3)
const block = (h, title) => h.page.locator('h3').filter({ hasText: new RegExp(`^${title}$`, 'i') }).first().locator('xpath=ancestor::div[contains(@class,"rounded")][1]');

export default {
  async setup(h) {
    await open(h, '/dashboard/audit', 'Auditoría de cuentas');
    await h.page.getByText('01. Viajes Aurora ES').first().waitFor({ timeout: 30000 });
  },
  scenes: [
    // Elegir cuentas
    async (h) => {
      await h.click(button(h, 'Una'));
      await h.type(h.page.getByPlaceholder('Buscar cuenta por nombre o ID…'), 'Aurora ES', 70);
      await h.click(h.page.getByRole('button', { name: /01\. Viajes Aurora ES/ }).first());
    },
    // Generar
    async (h) => {
      await h.click(button(h, '30d'));
      await h.highlight(block(h, 'Modelo de IA'), 1800);
      await h.click(h.page.getByRole('button', { name: /GENERAR AUDITORÍA/ }));
      await h.page.getByText('Progreso', { exact: true }).first().waitFor({ timeout: 20000 });
      await h.highlight(block(h, 'Progreso'), 2500);
    },
    // Informe
    async (h) => {
      await h.page.getByRole('button', { name: /Abrir en pestaña/ }).waitFor({ timeout: 40000 });
      const report = h.page.locator('iframe[title="Informe de auditoría"]');
      await h.highlight(report, 2500);
      await h.highlight(h.page.getByRole('button', { name: /Abrir en pestaña/ }), 1500);
      await h.highlight(h.page.getByRole('button', { name: /Descargar HTML/ }), 1500);
    },
  ],
};
