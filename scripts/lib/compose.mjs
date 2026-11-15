/**
 * Abrir el compositor de publicaciones desde el botón central.
 *
 * Desde F5.2 el "+" abre una hoja con "Publicación" e "Iniciativa" cuando se
 * pueden crear iniciativas (migraciones 011 y 012 aplicadas), y va directo al
 * compositor cuando no. Este ayudante sirve para los dos casos.
 */
export async function openCompose(page) {
  const central = page.getByRole('button', { name: /^Crear( publicación)?$/ }).filter({ visible: true }).first();
  await central.click();
  await page.waitForTimeout(500);
  const option = page.getByRole('button', { name: 'Crear publicación' }).filter({ visible: true }).first();
  if ((await option.count()) > 0) await option.click();
}
