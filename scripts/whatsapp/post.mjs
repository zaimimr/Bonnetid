import { createPrivateKey, sign } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import makeWASocket, { useMultiFileAuthState } from 'baileys';
import pino from 'pino';
import QRCode from 'qrcode';

const POSTHOG = 'https://eu.posthog.com';
const PROJECT = 292238;
const APP_STORE_CONNECT = 'https://api.appstoreconnect.apple.com';
const ASC_KEY_ID = '8R27M2C973';
const ASC_ISSUER_ID = 'da75a7a2-5253-4ab7-9835-1a030d3ed361';
const IOS_APPS = [
  { id: '1615293231', name: 'Bønnetid' },
  { id: '6792056685', name: 'Bønnetid (gammel oppføring)' },
];
const PLATFORMS = { IOS: 'iOS', TV_OS: 'tvOS', MAC_OS: 'macOS' };
const ANDROID_APPS = [{ id: 'no.irn.prayertimes', name: 'Bønnetid' }];
const STATE_DIR = process.env.WHATSAPP_STATE_DIR ?? path.join(os.homedir(), 'Library/Application Support/bonnetid-whatsapp');
const AUTH_DIR = path.join(STATE_DIR, 'auth');
const CONFIG_FILE = path.join(STATE_DIR, 'config.json');
const PAIR_PAGE = path.join(STATE_DIR, 'pair.html');
const SNIPPET_LENGTH = 500;

const [command, ...flags] = process.argv.slice(2);
const printOnly = flags.includes('--print');

function writePairPage(body) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(PAIR_PAGE, `<meta charset="utf-8"><meta http-equiv="refresh" content="2"><body style="display:grid;place-items:center;height:100vh;margin:0;font:24px system-ui">${body}`);
}

async function showQr(qr) {
  console.log(await QRCode.toString(qr, { type: 'terminal', small: true }));
  writePairPage(`<img width="420" src="${await QRCode.toDataURL(qr, { width: 840 })}">`);
}

function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

async function posthog(pathname, body) {
  const response = await fetch(`${POSTHOG}/api/projects/${PROJECT}/${pathname}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${process.env.POSTHOG_CLI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`PostHog ${pathname}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function fetchTickets() {
  return (await posthog('conversations/tickets/?limit=100')).results;
}

function awaitsReply(ticket) {
  return ticket.last_message_from === 'customer' && ticket.status !== 'resolved';
}

function appStoreConnectToken() {
  const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })}.${base64url({ iss: ASC_ISSUER_ID, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`;
  const signature = sign('sha256', Buffer.from(unsigned), { key: createPrivateKey(process.env.ASC_KEY), dsaEncoding: 'ieee-p1363' });
  return `${unsigned}.${signature.toString('base64url')}`;
}

async function fetchIosStates() {
  const token = appStoreConnectToken();
  const states = {};
  for (const app of IOS_APPS) {
    const pathname = `/v1/apps/${app.id}/appStoreVersions?limit=20&fields[appStoreVersions]=versionString,appVersionState,platform`;
    const response = await fetch(`${APP_STORE_CONNECT}${pathname}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(`App Store Connect ${app.id}: ${response.status} ${await response.text()}`);
    for (const { attributes } of (await response.json()).data) {
      states[`${app.name} ${PLATFORMS[attributes.platform] ?? attributes.platform} ${attributes.versionString}`] = attributes.appVersionState;
    }
  }
  return states;
}

async function fetchAndroidVersions() {
  const versions = {};
  for (const app of ANDROID_APPS) {
    const response = await fetch(`https://play.google.com/store/apps/details?id=${app.id}&hl=en&gl=NO`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const version = (await response.text()).match(/\[\[\["(\d+\.\d+(?:\.\d+)?)"\]\]/)?.[1];
    if (version) versions[`${app.name} Android`] = version;
  }
  return versions;
}

function watcher(name, current, describe) {
  const file = path.join(STATE_DIR, `${name}.json`);
  const seen = readJson(file);
  const changed = seen ? Object.keys(current).filter((key) => seen[key] !== current[key]) : [];
  return {
    messages: changed.map((key) => describe(key, current[key])).filter(Boolean),
    save: () => writeJson(file, { ...seen, ...current }),
  };
}

async function ticketWatcher() {
  const byId = Object.fromEntries((await fetchTickets()).map((ticket) => [ticket.id, ticket]));
  const latest = Object.fromEntries(Object.values(byId).map((ticket) => [ticket.id, ticket.last_message_at]));
  return watcher('tickets', latest, (id) => {
    const ticket = byId[id];
    if (!awaitsReply(ticket)) return null;
    return [
      `*Henvendelse #${ticket.ticket_number}*`,
      (ticket.last_message_text ?? '').replace(/\\(?=[^\w\s])/g, '').trim().slice(0, SNIPPET_LENGTH),
      `${POSTHOG}/project/${PROJECT}/support/tickets/${ticket.id}`,
    ].join('\n');
  });
}

async function iosWatcher() {
  return watcher('ios', await fetchIosStates(), (release, state) => state === 'READY_FOR_DISTRIBUTION' && `*${release}* er ute i App Store`);
}

async function androidWatcher() {
  return watcher('android', await fetchAndroidVersions(), (app, version) => `*${app} ${version}* er ute på Google Play`);
}

async function openWhatsApp({ pairing }) {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const sock = makeWASocket({ auth: state, autoConnect: false, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);
  const opened = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('WhatsApp did not connect in time')), pairing ? 180_000 : 60_000);
    sock.ev.on('connection.update', ({ connection, qr }) => {
      if (qr && !pairing) reject(new Error('Not paired. Run: npm run pair'));
      if (qr && pairing) showQr(qr);
      if (connection === 'open') {
        clearTimeout(timeout);
        resolve();
      }
    });
  });
  sock.connect().catch(() => {});
  await opened;
  return sock;
}

async function send(messages) {
  if (printOnly) {
    console.log(messages.join('\n\n---\n\n'));
    return;
  }
  const config = readJson(CONFIG_FILE);
  if (!config) throw new Error('Not paired. Run: npm run pair');
  const sock = await openWhatsApp({ pairing: false });
  for (const text of messages) await sock.sendMessage(config.groupJid, { text });
  await new Promise((resolve) => setTimeout(resolve, 3000));
  await sock.disconnect();
}

async function pair() {
  const sock = await openWhatsApp({ pairing: true });
  const groups = Object.values(await sock.groupFetchAllParticipating()).sort((a, b) => a.subject.localeCompare(b.subject));
  writePairPage('Koblet til');
  groups.forEach((group, index) => console.log(`${index + 1}. ${group.subject}`));
  let group = groups.find((candidate) => candidate.subject === flags[0]);
  if (!group && process.stdin.isTTY) {
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    group = groups[Number(await prompt.question('Group number: ')) - 1];
    prompt.close();
  }
  if (!group) {
    await sock.disconnect();
    return;
  }
  writeJson(CONFIG_FILE, { groupJid: group.id, groupName: group.subject });
  console.log(`Posting to "${group.subject}"`);
  await sock.disconnect();
}

function trend(current, previous, suffix = '%') {
  if (current === previous) return '';
  const arrow = current > previous ? '📈' : '📉';
  if (suffix === '%' && previous === 0) return ` ${arrow}`;
  const change = suffix === '%' ? 100 * (current - previous) / previous : current - previous;
  const formatted = change.toLocaleString('nb-NO', { maximumFractionDigits: 1, signDisplay: 'always' });
  return ` ${arrow} ${formatted} ${suffix}`;
}

async function digest() {
  const today = "toDate(now(), 'Europe/Oslo')";
  const period = (timestamp) => `toDate(${timestamp}, 'Europe/Oslo') >= ${today} - 2 and toDate(${timestamp}, 'Europe/Oslo') < ${today}`;
  const query = async (query) => (await posthog('query/', { query: { kind: 'HogQLQuery', query } })).results;
  const [days, sessions, [[totalInstalls]], tickets, [[previousDate, date]]] = await Promise.all([
    query(`select formatDateTime(timestamp, '%d.%m', 'Europe/Oslo'), uniq(person_id),
      uniqIf(person_id, event = 'Application Opened'), uniqIf(person_id, event = 'Application Installed'),
      uniqIf(person_id, event = 'old_app_upgrade'), uniqIf(person_id, event in ('Application Installed', 'old_app_upgrade')),
      uniqIf(person_id, event = 'onboarding_completed'), uniqIf(person_id, event = 'Application Updated'),
      countIf(event = '$exception'), uniqIf(person_id, event = '$exception')
      from events where ${period('timestamp')} group by 1`),
    query(`select formatDateTime($start_timestamp, '%d.%m', 'Europe/Oslo'), count(),
      avg(dateDiff('second', $start_timestamp, $end_timestamp)),
      median(dateDiff('second', $start_timestamp, $end_timestamp))
      from sessions where ${period('$start_timestamp')} group by 1`),
    query(`select count() from events where event = 'Application Installed' and toDate(timestamp, 'Europe/Oslo') < ${today}`),
    fetchTickets(),
    query(`select formatDateTime(${today} - 2, '%d.%m'), formatDateTime(${today} - 1, '%d.%m')`),
  ]);
  const [active, opened, installs, upgrades, combined, onboarding, updates, errors, errorUsers] =
    days.find(([label]) => label === date)?.slice(1) ?? Array(9).fill(0);
  const [previousActive, previousOpened, previousInstalls, previousUpgrades, previousCombined,
    previousOnboarding, previousUpdates, previousErrors, previousErrorUsers] =
    days.find(([label]) => label === previousDate)?.slice(1) ?? Array(9).fill(0);
  const [sessionCount, average, median] = sessions.find(([label]) => label === date)?.slice(1) ?? [0, null, null];
  const [previousSessions, previousAverage, previousMedian] =
    sessions.find(([label]) => label === previousDate)?.slice(1) ?? [0, null, null];
  const number = (value) => value.toLocaleString('nb-NO', { maximumFractionDigits: 1 });
  const metric = (label, current, previous) => `${label}: ${number(current)}${trend(current, previous)}`;
  const duration = (label, current, previous, suffix) => {
    if (current === null) return `${label}: ingen økter`;
    const seconds = Math.round(current);
    const formatted = seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} sek` : `${seconds} sek`;
    return `${label}: ${formatted}${previous === null ? '' : trend(current, previous, suffix)}`;
  };
  const errorRate = active ? 100 * errorUsers / active : null;
  const previousErrorRate = previousActive ? 100 * previousErrorUsers / previousActive : null;
  await send([
    [
      `*Bønnetid ${date}*`,
      `Endring fra ${previousDate}`,
      '',
      metric('Aktive brukere (unike)', active, previousActive),
      metric('Åpnet appen (unike)', opened, previousOpened),
      metric('Økter', sessionCount, previousSessions),
      duration('Gjennomsnittlig øktlengde', average, previousAverage, '%'),
      duration('Median øktlengde', median, previousMedian, 'sek'),
      '',
      metric('Nye installasjoner', installs, previousInstalls),
      metric('Oppgradert fra gammel app', upgrades, previousUpgrades),
      metric('Installert eller oppgradert (unike)', combined, previousCombined),
      `Registrerte installasjoner totalt: ${number(totalInstalls)}`,
      metric('Fullført oppsett', onboarding, previousOnboarding),
      metric('Appoppdateringer', updates, previousUpdates),
      '',
      metric('Registrerte feil', errors, previousErrors),
      metric('Brukere med feil (unike)', errorUsers, previousErrorUsers),
      errorRate === null ? 'Andel med feil: ingen aktive brukere' :
        `Andel med feil: ${number(errorRate)} %${previousErrorRate === null ? '' : trend(errorRate, previousErrorRate, 'prosentpoeng')}`,
      `Ubesvarte henvendelser: ${number(tickets.filter(awaitsReply).length)}`,
    ].join('\n'),
  ]);
}

async function watch() {
  const watchers = await Promise.all([ticketWatcher(), iosWatcher(), androidWatcher()]);
  const messages = watchers.flatMap((each) => each.messages);
  if (messages.length > 0) await send(messages);
  if (!printOnly) watchers.forEach((each) => each.save());
}

async function announce() {
  await send([process.env.MESSAGE]);
}

const commands = { pair, digest, watch, announce };
if (!commands[command]) throw new Error('Usage: node post.mjs pair|digest|watch|announce [--print]');
await commands[command]();
process.exit(0);
