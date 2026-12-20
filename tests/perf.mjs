// Mesure de temps sur un gros export synthétique (~130 000 likes, ~120 000 messages), puis bilan annuel : node tests/perf.mjs
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { makeZip } from './zip.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs');
const ROOT = resolve(process.env.MIROIR_ROOT || new URL('..', import.meta.url).pathname);
const T = 1500000000;
const users = Array.from({ length: 3000 }, (_, i) => 'user_' + i);
const liked = { likes_media_likes: Array.from({ length: 61771 }, (_, i) => (i % 3
  ? { title: users[i % 3000], string_list_data: [{ href: `https://www.instagram.com/p/P${i}x/`, value: '👍', timestamp: T + i * 60 }] }
  : { timestamp: T + i * 60, media: [], label_values: [{ label: 'URL', value: `https://www.instagram.com/reel/R${i}x/`, href: `https://www.instagram.com/reel/R${i}x/` }] })) };
const likedC = { likes_comment_likes: Array.from({ length: 69856 }, (_, i) => ({ title: users[(i * 7) % 3000], string_list_data: [{ href: `https://www.instagram.com/p/C${i}x/c/${i}/`, value: '👍', timestamp: T + i * 50 }] })) };
const files = [['personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'perf_user' }, Name: { value: 'Moi Perf' } } }] }],
  ['your_instagram_activity/likes/liked_posts.json', liked], ['your_instagram_activity/likes/liked_comments.json', likedC]];
for (let c = 0; c < 400; c++) {
  const other = 'Personne ' + c;
  files.push([`your_instagram_activity/messages/inbox/personne${c}_${1000000 + c}/message_1.json`, { participants: [{ name: other }, { name: 'Moi Perf' }],
    messages: Array.from({ length: 300 }, (_, k) => ({ sender_name: k % 2 ? other : 'Moi Perf', timestamp_ms: (T + c * 100000 + k * 300) * 1000, content: 'message numéro ' + k + ' salut ça va' })).reverse(), title: other }]);
}
const work = mkdtempSync(join(tmpdir(), 'miroir-perf-'));
const zip = join(work, 'instagram-perf_user-2026-12-01-x.zip');
writeFileSync(zip, makeZip(files));
const dir = join(work, 'annuaire.json');
writeFileSync(dir, JSON.stringify(Object.fromEntries(Array.from({ length: 500 }, (_, i) => ['user_' + i, 'Personne ' + i]))));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png' };
const server = http.createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/') p = '/index.html'; const f = join(ROOT, p); if (!existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'miroir-pp-')), { serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
const page = ctx.pages()[0];
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForSelector('[data-act="pick"]');
let t0 = Date.now();
await page.setInputFiles('#file', [zip]);
await page.waitForSelector('[data-go]', { timeout: 60000 });
await page.click('[data-go]');
await page.waitForFunction(() => /Import terminé|interrompu/.test(document.querySelector('#toast').textContent), null, { timeout: 600000 });
console.log('import complet :', ((Date.now() - t0) / 1000).toFixed(1), 's');
const counts = await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }); const c = s => new Promise(r => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => r(q.result); }); const o = { act: await c('act'), msg: await c('msg'), convs: await c('convs') }; db.close(); return o; });
console.log('éléments :', counts);
await page.click('#nav button[data-v="donnees"]');
await page.waitForSelector('#dir-card');
t0 = Date.now();
await page.setInputFiles('#dir-file', dir);
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
await page.waitForFunction(() => /Annuaire importé/.test(document.querySelector('#toast').textContent), null, { timeout: 120000 });
console.log('annuaire + recalcul des liens :', ((Date.now() - t0) / 1000).toFixed(1), 's');
console.log(await page.textContent('#toast'));
// Bilan annuel sur l'année la plus chargée (lecture de toute l'activité et des messages de l'année)
await page.click('#nav button[data-v="accueil"]');
await page.waitForSelector('[data-act="bilan"]');
t0 = Date.now();
await page.click('[data-act="bilan"]');
await page.waitForSelector('.sheet #bil-m svg', { timeout: 120000 });
console.log('bilan annuel :', ((Date.now() - t0) / 1000).toFixed(1), 's');
await ctx.close(); server.close();
