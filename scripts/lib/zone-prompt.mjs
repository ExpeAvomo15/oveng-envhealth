/**
 * Tras registrarse, desde la 015 (F5.2) la app pregunta «¿Dónde estás?» en
 * `/tu-zona` antes del feed. Sin la 015 va directa al feed. Las verificaciones
 * que registran por la interfaz pasan por aquí: si aparece la pregunta, la
 * saltan con «Ahora no», que es lo que haría quien no quiere decirla.
 *
 * Devuelve `true` si la pregunta apareció y se saltó, `false` si no apareció.
 */
export async function skipZonePrompt(page, { timeout = 4000 } = {}) {
  const onZone = () => new URL(page.url()).pathname.endsWith('/tu-zona');
  const deadline = Date.now() + timeout;
  while (!onZone() && Date.now() < deadline) await page.waitForTimeout(250);
  if (!onZone()) return false;

  await page.getByRole('button', { name: 'Ahora no' }).click({ timeout: 10000 });
  const back = Date.now() + 10000;
  while (onZone() && Date.now() < back) await page.waitForTimeout(250);
  await page.waitForTimeout(1500);
  return true;
}
