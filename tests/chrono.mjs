// Temps de calcul du processus, en millisecondes : ce que le travail a coûté, quel que soit ce que l'ordinateur fait à côté. Une montre ordinaire
// compte aussi les moments où le processeur est prêté à un autre programme : fausse alerte assurée quand toute la batterie tourne de front (5.7.1).
export const chrono = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
