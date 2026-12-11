// Pasos compartidos por las escenas (no es un vídeo: el grabador solo carga scenes/<id>.mjs).

/** Cuentas marcadas en la barra lateral (localStorage de AccountContext). */
export const selectAccounts = (...ids) => ({ cpc_selected_account_ids: JSON.stringify(ids), cpc_selected_region: '' });

/** Abre una ruta de la app y espera a que aparezca un texto (no se graba si va en setup). */
export const open = async (h, path, waitText) => {
  await h.page.goto(new URL(path, h.page.url().startsWith('http') ? h.page.url() : 'http://localhost:3005').href, { waitUntil: 'domcontentloaded' });
  if (waitText) await h.page.getByText(waitText, { exact: false }).first().waitFor({ timeout: 90000 });
  await h.page.waitForLoadState('networkidle').catch(() => {});
  await h.wait(600);
};

/** Enlace del menú lateral. */
export const menu = (h, label) => h.page.locator('aside a').filter({ hasText: new RegExp(`^\\S*\\s*${label}$`) }).first();

/** Botón por su texto exacto. */
export const button = (h, name, nth = 0) => h.page.getByRole('button', { name, exact: true }).nth(nth);

/** Tarjeta (Card) por su título. */
export const card = (h, title) => h.page.getByText(title, { exact: true }).first().locator('xpath=ancestor::section[1]');

/** Pestaña de una sección por su texto. */
export const tab = (h, name) => h.page.getByRole('button', { name, exact: true }).first();
