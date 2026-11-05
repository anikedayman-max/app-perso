/**
 * Enveloppe d'un handler scheduled : logs structurés (visibles dans
 * `wrangler tail` et l'onglet Logs) et propagation de l'erreur pour que
 * l'exécution apparaisse en échec dans les métriques Cloudflare.
 * Les Cron Triggers n'ont ni retry ni alerte : c'est le minimum vital.
 */
export async function runJob(name: string, controller: ScheduledController, job: () => Promise<void>) {
  const started = Date.now();
  console.log(JSON.stringify({ job: name, event: 'start', cron: controller.cron }));
  try {
    await job();
    console.log(JSON.stringify({ job: name, event: 'ok', ms: Date.now() - started }));
  } catch (err) {
    console.error(
      JSON.stringify({ job: name, event: 'error', ms: Date.now() - started, error: String(err) }),
    );
    throw err;
  }
}
