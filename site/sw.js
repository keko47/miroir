/* Site vitrine : script volontairement vide. Il ne garde rien et n'intercepte rien.
 * Sa seule présence réserve le dossier site/ : sans lui, le script hors ligne de Miroir (../sw.js), qui couvre tout le dépôt,
 * afficherait l'appli à la place du site chez les personnes qui l'ont déjà ouverte. Voir aussi app.js. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
