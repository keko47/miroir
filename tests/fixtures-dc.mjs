// Archives Discord de test (5.8), calquées sur le format réel de « package.zip », en français et en anglais. Aucune donnée réelle : comptes, serveurs,
// messages et évènements sont inventés, et le hasard est semé. Le même monde s'écrit dans les deux langues, en JSON (depuis 2024) ou en CSV (avant), avec
// ou sans dossier autour : les statistiques obtenues doivent être les mêmes.
import { createDeflateRaw, crc32 } from 'node:zlib';
import { makeZip } from './zip.mjs';

export const EPOCH = 1420070400000, HOUR = 3600000, DAY = 864e5;
const pad = (x, k = 2) => String(x).padStart(k, '0');
export const snow = (ms, seq = 1) => String((BigInt(Math.floor(ms) - EPOCH) << 22n) + BigInt(seq)); // un vrai identifiant porte sa date
export const utc = (y, m, d, h = 12, mi = 0, s = 0, ms = 0) => Date.UTC(y, m - 1, d, h, mi, s, ms);
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/* ---------- Le monde ---------- */
export const ME = { id: snow(utc(2017, 3, 12, 18, 41, 7, 512), 77), user: 'robin.essai', name: 'Robin Essai' };
export const LEA = { id: snow(utc(2016, 5, 2), 11), user: 'lea.m', name: 'Léa Martin' }, THEO = { id: snow(utc(2018, 9, 9), 12), user: 'theo_x', name: 'Théo' }, NORA = { id: snow(utc(2019, 1, 20), 13), user: 'nora', name: '' }, BLOQUE = { id: snow(utc(2020, 2, 2), 14), user: 'pseudo.bloque.secret', name: 'Bloqué Secret' };
// Ce qui ne doit jamais entrer dans la base
export const SECRETS = { mail: 'robin.secret@exemple.org', tel: '+33698765432', ip: '203.0.113.77', ville: 'Villesecrète', naissance: '2001-02-03', carte: '4242-SECRET', note: 'note secrète sur quelqu\'un', compte: 'SteamSecretDeRobin', bloque: 'pseudo.bloque.secret', cdn: 'cdn.discordapp.com', genre: 'genre-deduit-secret', gif: 'gif-favori-secret' };
const g = (n, y) => snow(utc(y, 6, 1), n), c = (n, y) => snow(utc(y, 6, 2), n);
export const GUILDS = [{ id: g(1, 2018), t: 'Les Naufragés du raid', own: ME.id }, { id: g(2, 2019), t: 'Bricolage & Cie' }, { id: g(3, 2020), t: 'Serveur muet A' }, { id: g(4, 2020), t: 'Serveur muet B' }, { id: g(5, 2021), t: 'Musique, etc.' }, { id: g(6, 2021), t: 'Serveur muet C' }];
export const LEFT = { id: g(9, 2017), t: 'Vieux serveur' }; // quitté depuis : ses messages sont là, il n'est plus dans la liste
export const CHANS = [
  { id: c(1, 2018), type: 'GUILD_TEXT', name: 'général', guild: GUILDS[0], w: 30 }, { id: c(2, 2018), type: 'GUILD_TEXT', name: 'stratégie', guild: GUILDS[0], w: 12 }, { id: c(3, 2019), type: 'GUILD_VOICE', name: 'Salon vocal', guild: GUILDS[0], w: 3 },
  { id: c(4, 2019), type: 'GUILD_TEXT', name: 'établi', guild: GUILDS[1], w: 14 }, { id: c(5, 2021), type: 'PUBLIC_THREAD', name: 'Quel album ?', guild: GUILDS[4], w: 5 }, { id: c(6, 2017), type: 'GUILD_TEXT', lost: LEFT.t, w: 4 },
  { id: c(7, 2017), type: 'DM', who: LEA, w: 24 }, { id: c(8, 2018), type: 'DM', who: THEO, w: 9 }, { id: c(9, 2019), type: 'DM', who: { id: snow(utc(2016, 1, 1), 99), name: null }, w: 2 },
  { id: c(10, 2020), type: 'GROUP_DM', name: 'Soirée jeux', m: [LEA, THEO], w: 8 }, { id: c(11, 2021), type: 'GROUP_DM', name: null, m: [LEA, NORA], w: 5 },
];
const NUM = { GUILD_TEXT: 0, DM: 1, GUILD_VOICE: 2, GROUP_DM: 3, PUBLIC_THREAD: 11 };
const POG = snow(utc(2019, 3, 3), 5), SAY = ['On part à quelle heure demain ?', 'ok', 'J\'arrive dans dix minutes, commencez sans moi', 'mdr', 'Trop bien 😂😂', 'c\'est-à-dire beaucoup trop de glaçons', 'Non', 'Qui a les clés du donjon ?', 'C\'est réservé ❤️', `<@${LEA.id}> tu viens ?`, `<:pogchamp:${POG}> bien joué`, 'https://www.example.org/raid?id=42 à lire', '@everyone réunion à 21 h', 'Deux lignes\nparce que voilà', 'Virgule, point-virgule ; et "guillemets"', `<a:danse:${POG}> <a:danse:${POG}>`, 'Le boss a encore gagné', 'glacière ou pas glacière ?'];
const ATT = ['photo.png?ex=1&is=2', 'capture.jpg', 'clip.mp4', 'vocal.ogg', 'plans.pdf', 'drole.gif'];
export function world(o = {}) {
  const r = rng(o.seed || 7), from = o.from || utc(2021, 1, 4, 8), days = o.days || 2170, per = o.per || 900, tot = CHANS.reduce((t, x) => t + x.w, 0), M = []; let seq = 1000;
  for (let i = 0; i < per; i++) {
    let q = r() * tot, ch = CHANS[0]; for (const x of CHANS) { q -= x.w; if (q <= 0) { ch = x; break; } }
    const h = r() < 0.14 ? Math.floor(r() * 4) : 7 + Math.floor(r() * 16), tm = from + Math.floor(r() * days) * DAY + (h - 8) * HOUR + Math.floor(r() * 3600) * 1000 + Math.floor(r() * 1000), k = r(), m = { tm, id: snow(tm, ++seq), c: ch.id, x: SAY[Math.floor(r() * SAY.length)], att: [] };
    if (k < 0.06) m.x = ''; else if (k < 0.16) { const n = 1 + Math.floor(r() * 3); for (let j = 0; j < n; j++) m.att.push(`https://${SECRETS.cdn}/attachments/${ch.id}/${snow(tm, 5000 + j)}/${ATT[Math.floor(r() * ATT.length)]}`); if (r() < 0.6) m.x = ''; }
    M.push(m);
  }
  M.push({ tm: utc(2024, 11, 5, 20, 3, 9, 40), id: snow(utc(2024, 11, 5, 20, 3, 9, 40), 9), c: CHANS[0].id, x: Array.from({ length: 30 }, (_, i) => `Ligne ${i + 1}, avec "des guillemets"`).join('\n'), att: [] }); // trente lignes : un tableau CSV doit le garder entier
  M.sort((x, y) => x.tm - y.tm || (BigInt(x.id) < BigInt(y.id) ? -1 : 1));
  return { M, tel: telemetry(M, { seed: (o.seed || 7) + 1, days: o.tel || 60, end: o.end || utc(2026, 12, 18, 21, 30) }) };
}

/* ---------- La télémétrie ----------
 * Chaque évènement est écrit dans « analytics », et souvent recopié dans « reporting » ou « tns », sous le même event_id. Les valeurs sont celles de Discord : dates
 * entre des guillemets de trop, nombres écrits en texte, « null » en toutes lettres. truth : recompté ici, sans rien demander au moteur. */
export const quoted = ms => `"${new Date(ms).toISOString()}"`;
const DEVICES = [{ os: 'Android', browser: 'Discord Android', device: 'SM-S911B', device_brand: 'samsung', device_model: 'SM-S911B' }, { os: 'Windows', browser: 'Discord Client', device: '' }], ISP = ['Orange', 'Free SAS'];
const PLAIN = ['channel_opened', 'guild_viewed', 'ack_messages', 'network_action_user_login', 'client_heartbeat', 'impression_guild_channel', 'keyboard_mode_toggled', 'expression_picker_opened', 'voice_quality_periodic_stats', 'open_modal', 'ad_decision_stage_decision', 'ad_decision_quest_selected', 'activity_device_thermal_state_changed', 'android_jank_stats', 'app_native_crash'];
export const GAMES = [{ id: snow(utc(2016, 8, 1), 3), t: 'Donjons & Dettes' }, { id: snow(utc(2017, 8, 1), 3), t: 'Kart Infini' }, { id: snow(utc(2018, 8, 1), 3), t: '' }];
export function telemetry(M, o) {
  const r = rng(o.seed), E = [], end = o.end, t0 = end - o.days * DAY; let q = 0;
  const T = { n: 0, k: {}, isp: {}, dev: {}, games: {}, beats: {}, react: {}, sec: 0, vocal: 0, used: 0, long: 0, opens: Array(24).fill(0), places: {} }, up = (x, k, v = 1) => { x[k] = (x[k] || 0) + v; };
  const push = (tm, event_type, more = {}, dev = DEVICES[Math.floor(r() * 2)]) => {
    const isp = ISP[r() < 0.7 ? 0 : 1], e = { event_type, event_id: `AAAAAA${pad(++q, 10)}${Math.floor(r() * 1e9).toString(36)}==`, event_source: 'client', user_id: ME.id, domain: 'Analytics', ip: SECRETS.ip, day: '4242', chosen_locale: 'fr', detected_locale: 'fr', user_is_authenticated: true, accessibility_features: '524544', ...dev, os_version: '14', client_version: '270.12', release_channel: 'googleRelease', city: SECRETS.ville, country_code: 'FR', region_code: '47', time_zone: 'Europe/Paris', isp };
    if (r() < 0.5) Object.assign(e, { client_performance_cpu: 7.25, client_performance_memory: '412345' }); if (r() < 0.02) e.isp = null;
    Object.assign(e, more, { client_send_timestamp: quoted(tm + 900), client_track_timestamp: quoted(tm - 300), timestamp: quoted(tm) });
    E.push(e); T.n++; up(T.k, event_type); if (e.isp) up(T.isp, e.isp); up(T.k, '#ip'); up(T.k, '#ville'); if (e.isp) up(T.k, '#isp'); if (e.client_performance_memory) { up(T.k, '#mem'); up(T.k, '#cpu'); }
    if (/^(?:app_opened|session_start)$/.test(event_type)) up(T.dev, `${dev.os}|${dev.device_brand ? dev.device_brand + ' ' + dev.device_model : ''}|${dev.browser}`);
    return e;
  };
  for (let d = 0; d < o.days; d++) {
    if (r() < 0.2) continue;
    const day = t0 + d * DAY;
    for (let k = 1 + Math.floor(r() * 4); k > 0; k--) {
      const tm = day + Math.floor(r() * 22 * HOUR), dev = DEVICES[r() < 0.7 ? 0 : 1], sid = `s${++q}`, ms = 60000 + Math.floor(r() * 3 * HOUR), open = push(tm, 'app_opened', { opened_from: 'launcher' }, dev); T.opens[new Date(tm).getHours()]++; void open;
      push(tm + 800, 'session_start', { session: sid }, dev); if (r() < 0.8) { push(tm + 800 + ms, 'session_end', { session: sid }, dev); T.used += Math.round(ms / 1000); }
      for (let j = Math.floor(r() * 9); j > 0; j--) push(tm + Math.floor(r() * ms), PLAIN[Math.floor(r() * PLAIN.length)], {}, dev);
      if (r() < 0.25) { const ch = CHANS[2], gu = GUILDS[0], len = 120000 + Math.floor(r() * 2 * HOUR), rtc = `rtc-${++q}`; push(tm + 5000, 'join_voice_channel', { channel_id: ch.id, guild_id: gu.id, channel_type: '2', rtc_connection_id: rtc }, dev); push(tm + 5000 + len, 'leave_voice_channel', { channel_id: ch.id, guild_id: gu.id, channel_type: '2', duration: String(len), rtc_connection_id: rtc }, dev); push(tm + 5000 + len, 'voice_disconnect', { channel_id: ch.id, guild_id: gu.id, channel_type: '2', duration: String(len - 700), rtc_connection_id: rtc }, dev); T.sec += Math.round(len / 1000); T.vocal++; T.long = Math.max(T.long, Math.round(len / 1000)); up(T.places, 'g' + gu.id, Math.round(len / 1000)); }
      if (r() < 0.12) { const ch = CHANS[6], len = 60000 + Math.floor(r() * HOUR); push(tm + 9000, r() < 0.5 ? 'start_call' : 'join_call', { channel_id: ch.id, channel_type: '1' }, dev); push(tm + 9100, 'join_voice_channel', { channel_id: ch.id, channel_type: '1' }, dev); push(tm + 9100 + len, 'leave_voice_channel', { channel_id: ch.id, channel_type: '1', duration: 'null' }, dev); T.sec += Math.round(len / 1000); T.vocal++; T.long = Math.max(T.long, Math.round(len / 1000)); up(T.places, 'c' + ch.id, Math.round(len / 1000)); } // sans durée écrite : l'arrivée et le départ la donnent
      if (r() < 0.08) push(tm + 100, 'call_missed', { channel_id: CHANS[7].id, channel_type: '1' }, dev); if (r() < 0.1) push(tm + 200, 'voice_message_recorded', { channel_id: CHANS[7].id }, dev);
      if (r() < 0.3) { const G = GAMES[r() < 0.7 ? 0 : 1]; push(tm + 300, 'launch_game', { game: G.t, game_id: G.id }, dev); up(T.games, G.t); for (let j = 0; j < 3; j++) { push(tm + 400 + j * 1800, 'running_game_heartbeat', { game_name: G.t, game_id: G.id }, dev); up(T.beats, G.t); } }
      if (r() < 0.4) { const e = r() < 0.6 ? { emoji_name: '😂', emoji_id: 'null' } : { emoji_name: 'pogchamp', emoji_id: POG }; push(tm + 500, 'add_reaction', { channel_id: CHANS[0].id, ...e }, dev); up(T.react, e.emoji_id === 'null' ? e.emoji_name : ':pogchamp:'); } if (r() < 0.1) push(tm + 600, 'remove_reaction', {}, dev);
      if (r() < 0.2) push(tm + 650, 'search_opened', {}, dev); if (r() < 0.15) push(tm + 700, 'search_started', { search_type: 'guild' }, dev); if (r() < 0.2) push(tm + 750, 'message_edited', {}, dev); if (r() < 0.1) push(tm + 760, 'message_deleted', {}, dev); if (r() < 0.1) push(tm + 770, 'application_command_used', { command_name: 'play' }, dev);
    }
  }
  E.sort((x, y) => (x.timestamp < y.timestamp ? -1 : x.timestamp > y.timestamp ? 1 : 0));
  const tms = E.map(e => Date.parse(JSON.parse(e.timestamp)));
  T.from = Math.min(...tms); T.to = Math.max(...tms); T.msgs = M.filter(m => m.tm >= Math.floor(T.from / HOUR) * HOUR && m.tm < Math.floor(T.to / HOUR) * HOUR + HOUR).length;
  return { E, T };
}
// Le même évènement recopié : « reporting » en reprend la moitié, « tns » un tiers, en désordre
export const copies = E => ({ analytics: E, reporting: E.filter((_, i) => i % 2 === 0).reverse(), tns: E.filter((_, i) => i % 3 === 0) });
export const ndjson = (L, nl = '\n') => L.map(e => JSON.stringify(e)).join(nl) + nl;

/* ---------- L'archive ----------
 * o : lang ('fr' ou 'en'), csv, root (dossier autour), old (dossiers sans « c » et types en chiffres), sans (rubriques non demandées), keep(message), M, tel, name, extra.
 * Un identifiant de message est un nombre sans guillemets, comme dans la vraie archive : 19 chiffres, que JSON.parse arrondirait. */
const DIRS = { fr: { a: 'Compte', m: 'Messages', s: 'Serveurs', t: 'Activité', p: 'Publicités', r: 'LISEZMOI.txt' }, en: { a: 'account', m: 'messages', s: 'servers', t: 'activity', p: 'ads', r: 'README.txt' } };
const stamp = tm => new Date(tm).toISOString().slice(0, 19).replace('T', ' '), cell = s => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export function files(W, o = {}) {
  const lang = o.lang || 'fr', D = DIRS[lang], R = o.root ? o.root + '/' : '', out = [], sans = o.sans || [], fr = lang === 'fr', M = (o.M || W.M).filter(o.keep || (() => true)), J = (n, v) => out.push([R + n, typeof v === 'string' ? v : JSON.stringify(v, null, 2)]);
  J(D.r, fr ? 'Bienvenue dans ton paquet de données Discord !' : 'Welcome to your Discord Data Package!');
  if (!sans.includes('compte')) {
    J(`${D.a}/user.json`, JSON.stringify({ id: ME.id, username: ME.user, discriminator: 0, global_name: ME.name, email: SECRETS.mail, verified: true, avatar_hash: 'abc', phone: SECRETS.tel, ip: SECRETS.ip, date_of_birth: SECRETS.naissance, predicted_gender: SECRETS.genre, settings: { settings: { favoriteGifs: { gifs: { [`https://tenor.com/${SECRETS.gif}`]: { format: 1 } } } } }, payments: [{ id: 1, amount: 999, description: SECRETS.carte }], payment_sources: [{ last_4: SECRETS.carte }], notes: { [LEA.id]: SECRETS.note },
      connections: [{ type: 'steam', id: '7656', name: SECRETS.compte, verified: true }, { type: 'spotify', id: 'x', name: SECRETS.compte }], user_sessions: [{ id_hash: 'x', approx_last_used_time: '2026-12-10T10:00:00Z', client_info: { os: 'Android', platform: 'Discord Android', location: SECRETS.ville } }, { client_info: { os: 'Windows', platform: 'Discord Client', location: SECRETS.ville } }],
      relationships: [[LEA, 'FRIEND'], [THEO, 'FRIEND'], [NORA, 'FRIEND'], [BLOQUE, 'BLOCKED'], [{ id: snow(utc(2020, 3, 3), 15), user: 'inconnu', name: '' }, 'PENDING_INCOMING']].map(([p, type]) => ({ id: p.id, type: o.old ? { FRIEND: 1, BLOCKED: 2, PENDING_INCOMING: 3 }[type] : type, nickname: null, user: { id: p.id, username: p.user, global_name: p.name || null } })),
      user_activity_application_statistics: [[GAMES[0], 412380], [GAMES[1], 5400], [GAMES[2], 7200]].map(([x, s]) => ({ application_id: x.id, total_duration: s, total_discord_sku_duration: 0, last_played_at: '2026-12-01T20:00:00.000000+00:00' })), ...(o.user || {}) }, null, 2));
    J(`${D.a}/avatar.png`, 'pas une vraie image');
  }
  if (!sans.includes('messages')) {
    const by = new Map(); for (const m of M) (by.get(m.c) || by.set(m.c, []).get(m.c)).push(m);
    const label = x => (x.type === 'DM' ? (x.who.name === null ? (fr ? 'Message privé avec Participant(e) inconnu(e)' : 'Direct Message with Unknown Participant') : `${fr ? 'Message privé avec' : 'Direct Message with'} ${x.who.name || x.who.user}${o.old ? '#1234' : '#0'}`) : x.lost ? `${fr ? 'Salon inconnu,' : 'Unknown channel in'} ${x.lost}` : x.guild ? (fr ? `${x.name}, ${x.guild.t}` : `${x.name} in ${x.guild.t}`) : x.name || (o.old ? null : 'None'));
    J(`${D.m}/index.json`, Object.fromEntries(CHANS.filter(x => by.has(x.id)).map(x => [x.id, label(x)])));
    for (const x of CHANS) {
      if (!by.has(x.id)) continue;
      const d = `${D.m}/${o.old ? '' : 'c'}${x.id}`, L = by.get(x.id).slice().reverse(), ch = { id: x.id, type: o.old || o.csv ? NUM[x.type] : x.type };
      if (x.name && x.guild) Object.assign(ch, { name: x.name, guild: { id: x.guild.id, name: x.guild.t } }); else if (x.type === 'GROUP_DM') Object.assign(ch, { name: x.name, recipients: [ME.id, ...x.m.map(p => p.id)] }); else if (x.type === 'DM') ch.recipients = [x.who.id, ME.id];
      J(`${d}/channel.json`, ch);
      if (o.csv) J(`${d}/messages.csv`, 'ID,Timestamp,Contents,Attachments\r\n' + L.map(m => [m.id, new Date(m.tm).toISOString().replace('T', ' ').replace('Z', '000+00:00'), cell(m.x), m.att.join(' ')].join(',')).join('\r\n') + '\r\n');
      else J(`${d}/messages.json`, '[' + L.map(m => `{"ID": ${m.id}, "Timestamp": "${stamp(m.tm)}", "Contents": ${JSON.stringify(m.x)}, "Attachments": "${m.att.join(' ')}"}`).join(', ') + ']');
    }
  }
  if (!sans.includes('serveurs')) { const L = (o.guilds || GUILDS); J(`${D.s}/index.json`, Object.fromEntries(L.map(x => [x.id, x.t]))); for (const x of L) { J(`${D.s}/${x.id}/guild.json`, x.own ? { id: x.id, name: x.t, owner_id: x.own, preferred_locale: 'fr' } : { id: x.id, name: x.t }); J(`${D.s}/${x.id}/audit-log.json`, []); } }
  if (!sans.includes('activite')) for (const [k, L] of Object.entries(copies(o.E || W.tel.E))) if (!(o.dossiers && !o.dossiers.includes(k))) J(`${D.t}/${k}/events-2026-00000-of-00001.json`, ndjson(L));
  if (!sans.includes('pubs')) {
    J(`${D.p}/traits.json`, `{"age_group": "18_24", "primary_platform_l30": "android", "reg_country_code": "FR", "reg_region_code": "47", "is_underage": false, "custom_audiences": ["911", "912", "Joueurs de cartes"], "game_ids_l30": [${GAMES[0].id}], "game_ids_l90": ["${GAMES[0].id}", "${GAMES[1].id}"], "genre_names_l90": ["Role-playing", "Racing"], "music_and_audio_genre_names": ["Rock"], "has_active_subscription": false, "champ_inconnu": 3}`);
    J(`${D.p}/quests_user_status.json`, [{ quest_id: '1', enrolled_at: '2026-10-01T00:00:00+00:00', completed_at: '2026-10-02T00:00:00+00:00' }, { quest_id: '2', enrolled_at: '2026-10-05T00:00:00+00:00', completed_at: null }, { quest_id: '3', enrolled_at: null, completed_at: null }]);
  }
  for (const [n, v] of o.extra || []) J(n, v);
  return out;
}
export const archive = (W, o = {}) => ({ name: o.name || 'package.zip', buf: makeZip(files(W, o)) });
// La même, décompressée : ce que rend le choix d'un dossier (un fichier et son chemin). { files: [{ name, buf }], paths }
export const folder = (W, o = {}) => { const L = files(W, { root: 'package', ...o }); return { files: L.map(([n, v]) => ({ name: n.split('/').pop(), buf: Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)) })), paths: L.map(x => x[0]) }; };
export const nameOf = x => (x.type === 'DM' ? x.who.name || x.who.user || '' : x.name || '');

/* ---------- Une archive lourde ----------
 * o.mo : poids de la télémétrie, une fois dépliée. Le texte est fabriqué et compressé par morceaux : ni lui, ni ses évènements ne tiennent jamais en mémoire.
 * Chaque évènement de « analytics » est recopié dans « reporting » (un sur deux) et dans « tns » (un sur trois), le tout avec quelques dizaines de Ko de messages.
 * Rend { name, buf, raw, uniq, bytes, k : comptes attendus par genre } */
export async function heavy(W, o = {}) {
  const target = (o.mo || 500) * 1e6, T = { raw: 0, uniq: 0, bytes: 0, k: {} }, light = files(W, { ...o, sans: ['activite'] }), parts = [], cds = []; let off = 0;
  const KINDS = ['channel_opened', 'app_opened', 'guild_viewed', 'ack_messages', 'ad_decision_stage_decision', 'client_heartbeat', 'running_game_heartbeat', 'activity_device_thermal_state_changed', 'network_action_channel_create', 'add_reaction', 'impression_guild_channel', 'android_jank_stats', 'session_start', 'open_modal', 'keyboard_mode_toggled', 'voice_quality_periodic_stats'];
  const fill = JSON.stringify({ event_source: 'client', user_id: ME.id, domain: 'Analytics', ip: SECRETS.ip, chosen_locale: 'fr', detected_locale: 'fr', user_is_authenticated: true, accessibility_support_enabled: false, accessibility_features: '524544', os: 'Android', browser: 'Discord Android', device: 'SM-S911B', device_brand: 'samsung', device_model: 'SM-S911B', os_version: '14', os_sdk_version: '34', client_version: '270.12', client_build_number: '270012', release_channel: 'googleRelease', city: SECRETS.ville, country_code: 'FR', region_code: '47', time_zone: 'Europe/Paris', isp: 'Orange', client_performance_cpu: 7.25, client_performance_memory: '412345', cpu_core_count: '8', channel_id: CHANS[0].id, channel_type: '0', guild_id: GUILDS[0].id, guild_size_total: '1204', guild_member_num_roles: '3', guild_member_perms: '1071698660929', emoji_name: 'pogchamp', emoji_id: POG, game_name: GAMES[0].t, game_id: GAMES[0].id, client_heartbeat_session_id: '5f0c6a1e-1d2b-4c3d-8e4f-0123456789ab', rendered_locale: 'fr', accepted_languages: ['fr', 'en'], _hour_pt: 'x', _day_utc: 'x', _ingest_ts: 'x' }).slice(1);
  const at0 = utc(2025, 1, 1), weight = fill.length + 170, N = Math.floor(target / (weight * (1 + 1 / 2 + 1 / 3))), step = Math.floor((700 * DAY) / N), at = new Map();
  const line = i => { const h = Math.floor((at0 + i * step) / 1000), iso = at.get(0) === h ? at.get(1) : (at.set(0, h), at.set(1, new Date(h * 1000).toISOString().slice(0, 19)), at.get(1)); return `{"event_type":"${KINDS[i % 16]}","event_id":"AAAAAA${pad(i, 12)}${((i * 2654435761) >>> 0).toString(36)}==","timestamp":"\\"${iso}.${pad(i % 1000, 3)}Z\\"","session":"s${i}",${fill}\n`; };
  const write = async (name, gen) => {
    const nb = Buffer.from(name, 'utf8'), z = createDeflateRaw({ level: 1 }), out = []; let c = 0, us = 0, cs = 0; z.on('data', d => { out.push(d); cs += d.length; }); const end = new Promise(ok => z.on('end', ok));
    for (const t of gen) { const b = Buffer.from(t, 'utf8'); c = crc32(b, c); us += b.length; if (!z.write(b)) await new Promise(ok => z.once('drain', ok)); } z.end(); await end;
    const lh = Buffer.alloc(30), ch = Buffer.alloc(46); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(0x800, 6); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(c, 14); lh.writeUInt32LE(cs, 18); lh.writeUInt32LE(us, 22); lh.writeUInt16LE(nb.length, 26);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(0x800, 8); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(c, 16); ch.writeUInt32LE(cs, 20); ch.writeUInt32LE(us, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42); parts.push(lh, nb, ...out); cds.push(ch, nb); off += 30 + nb.length + cs; return us;
  };
  for (const [n, v] of light) await write(n, [typeof v === 'string' ? v : JSON.stringify(v)]);
  for (const [k, mod] of [['analytics', 1], ['reporting', 2], ['tns', 3]]) T.bytes += await write(`${DIRS[o.lang || 'fr'].t}/${k}/events-2026-00000-of-00001.json`, (function* () { let b = ''; for (let i = 0; i < N; i += mod) { b += line(i); T.raw++; if (b.length > 4e5) { yield b; b = ''; } } if (b) yield b; })());
  T.uniq = N; for (let i = 0; i < N; i++) { const k = KINDS[i % 16]; T.k[k] = (T.k[k] || 0) + 1; }
  const cd = Buffer.concat(cds), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(cds.length / 2, 8); eo.writeUInt16LE(cds.length / 2, 10); eo.writeUInt32LE(cd.length, 12); eo.writeUInt32LE(off, 16);
  return { name: o.name || 'package.zip', file: new File([...parts, cd, eo], o.name || 'package.zip'), size: off + cd.length + 22, ...T };
}

/* ---------- Archive piégée ----------
 * Du HTML partout où l'archive écrit un nom : compte, amis, serveurs, salons, messages, pièces jointes, jeux, appareils, fournisseurs d'accès, genres
 * d'évènements, listes d'annonceurs ; et des serveurs, des salons, des jeux nommés « __proto__ » et « constructor ». */
export function discordXss(X) {
  const names = [X, '__proto__', 'constructor'], G = names.map((t, i) => ({ id: g(20 + i, 2020), t })), t0 = utc(2025, 2, 3, 9), out = [], J = (n, v) => out.push([n, typeof v === 'string' ? v : JSON.stringify(v)]), friend = i => ({ id: snow(utc(2016, 5, 2 + i), 40), n: names[i] });
  const C = [...G.map((s, i) => ({ id: c(20 + i, 2020), type: 'GUILD_TEXT', name: names[(i + 1) % 3], guild: { id: s.id, name: s.t } })), { id: c(30, 2020), type: 'DM', recipients: [friend(0).id, ME.id] }, { id: c(31, 2020), type: 'GROUP_DM', name: X, recipients: [ME.id, friend(0).id, friend(1).id] }, { id: c(32, 2020), type: X, name: X }];
  J('Compte/user.json', { id: ME.id, username: X, global_name: X, relationships: names.map((n, i) => ({ id: friend(i).id, type: i < 2 ? 'FRIEND' : X, nickname: null, user: { id: friend(i).id, username: n, global_name: n } })), connections: [{ type: X }, { type: '__proto__' }, { type: 'steam' }], user_sessions: [{ client_info: { os: X, platform: X } }, { client_info: { os: '__proto__', platform: '' } }], user_activity_application_statistics: [{ application_id: GAMES[0].id, total_duration: 4000, last_played_at: X }] });
  J('Messages/index.json', { ...Object.fromEntries(C.map((x, i) => [x.id, i === 3 ? 'Message privé avec ' + X : `${x.name || X}, ${X}`])), constructor: X });
  C.forEach((x, k) => { J(`Messages/c${x.id}/channel.json`, x); J(`Messages/c${x.id}/messages.json`, '[' + Array.from({ length: 24 }, (_, i) => { const tm = t0 + (k * 40 + i) * 5 * HOUR; return `{"ID": ${snow(tm, 300 + i)}, "Timestamp": "${i === 7 ? X.replace(/"/g, '\\"') : stamp(tm)}", "Contents": ${JSON.stringify(i % 5 === 1 ? X : i % 5 === 2 ? `<@${friend(i % 3).id}> <:${i % 2 ? '__proto__' : 'pog'}:${POG}> ${X} 😂` : i % 5 === 3 ? `https://exemple.org/${X} javascript:alert(1)` : `mot ${X} glacière`)}, "Attachments": ${JSON.stringify(i % 6 === 0 ? `https://x/${X}.jpg https://x/a.mp4` : '')}}`; }).join(',') + ']'); });
  J('Serveurs/index.json', `{"${G[0].id}": ${JSON.stringify(X)}, "${G[1].id}": "__proto__", "${G[2].id}": "constructor", "${g(29, 2020)}": ${JSON.stringify(X + ' muet')}}`); // une clé « __proto__ » ferait refuser toute l'archive : ici, seulement des noms
  const E = [], push = (tm, event_type, more) => E.push(JSON.stringify({ event_type, event_id: 'X' + E.length, timestamp: quoted(tm), os: X, browser: X, device_brand: X, device_model: X, isp: E.length % 2 ? X : '__proto__', ip: SECRETS.ip, city: X, ...more }));
  for (let i = 0; i < 60; i++) { const tm = t0 + i * 7 * HOUR, n = names[i % 3]; push(tm, 'app_opened', {}); push(tm + 1000, 'session_start', { session: n + i }); push(tm + 9e5, 'session_end', { session: n + i }); push(tm + 2000, 'launch_game', { game: n, game_id: GAMES[i % 2].id }); push(tm + 3000, 'running_game_heartbeat', { game_name: n, game_id: GAMES[i % 2].id }); push(tm + 4000, 'add_reaction', { emoji_name: n, emoji_id: i % 2 ? POG : null }); push(tm + 5000, 'join_voice_channel', { channel_id: C[i % 3].id, guild_id: G[i % 3].id, channel_type: '2' }); push(tm + 65000, 'leave_voice_channel', { channel_id: C[i % 3].id, guild_id: G[i % 3].id, channel_type: '2', duration: '60000' }); push(tm + 6000, X.replace(/[\\"]/g, ''), {}); push(tm + 7000, n === X ? 'x' : n, {}); push(tm + 8000, 'call_missed', { channel_id: C[3].id, channel_type: '1' }); }
  J('Activité/analytics/events-2025-00000-of-00001.json', E.join('\n') + '\n{"event_type":' + JSON.stringify(X) + '\n'); J('Activité/tns/events-2025-00000-of-00001.json', E.slice(0, 50).join('\n') + '\n');
  J('Publicités/traits.json', { age_group: X, primary_platform_l30: X, custom_audiences: names, mobile_apps_installed: names, genre_names_l90: names, music_and_audio_genre_names: [X], game_ids_l30: [GAMES[0].id, X], has_active_subscription: X, __proto_x: X }); J('Publicités/quests_user_status.json', [{ quest_id: X, enrolled_at: X, completed_at: X }]);
  return { name: 'package.zip', buf: makeZip(out) };
}
