/**
 * Mise à jour de la PWA sans geste manuel.
 *
 * iOS ne revérifie pas le service worker quand une PWA revient au premier
 * plan : sans ça, une nouvelle version n'apparaît qu'après deux fermetures
 * complètes de l'app. On force la vérification à chaque retour au premier
 * plan ; comme le SW est en autoUpdate (skipWaiting + clientsClaim), il prend
 * la main dès qu'il est installé, et on recharge alors la page une fois.
 */
export function setupSwUpdate() {
  if (!('serviceWorker' in navigator)) return;

  // Premier chargement sans SW : la prise de contrôle initiale n'est pas une
  // mise à jour, ne pas recharger.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });

  const check = () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    void navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
  };
  document.addEventListener('visibilitychange', check);
  // Et toutes les 30 min si l'app reste ouverte au premier plan.
  setInterval(check, 30 * 60 * 1000);
}
