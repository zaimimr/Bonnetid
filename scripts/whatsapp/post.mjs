import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import makeWASocket, { useMultiFileAuthState } from 'baileys';
import pino from 'pino';
import QRCode from 'qrcode';

const POSTHOG = 'https://eu.posthog.com';
const PROJECT = 292238;
const STATE_DIR = process.env.WHATSAPP_STATE_DIR ?? path.join(os.homedir(), 'Library/Application Support/bonnetid-whatsapp');
const AUTH_DIR = path.join(STATE_DIR, 'auth');
const CONFIG_FILE = path.join(STATE_DIR, 'config.json');
const PAIR_PAGE = path.join(STATE_DIR, 'pair.html');
const TICKETS_FILE = path.join(STATE_DIR, 'tickets.json');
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

async function digest() {
  const day = "toStartOfDay(now(), 'Europe/Oslo')";
  const { results } = await posthog('query/', {
    query: {
      kind: 'HogQLQuery',
      query: `select uniq(person_id), uniqIf(person_id, event = 'Application Installed'), uniqIf(person_id, event = 'old_app_upgrade'), countIf(event = '$exception'), uniqIf(person_id, event = '$exception'), formatDateTime(${day} - interval 1 day, '%d.%m') from events where timestamp >= ${day} - interval 1 day and timestamp < ${day}`,
    },
  });
  const [active, installs, upgrades, errors, errorUsers, date] = results[0];
  const unanswered = (await fetchTickets()).filter(awaitsReply).length;
  await send([
    [
      `*Bønnetid ${date}*`,
      `Aktive brukere: ${active}`,
      `Nye installasjoner: ${installs}`,
      `Oppgradert fra gammel app: ${upgrades}`,
      `Feil: ${errors} (${errorUsers} brukere)`,
      `Ubesvarte henvendelser: ${unanswered}`,
    ].join('\n'),
  ]);
}

async function tickets() {
  const all = await fetchTickets();
  const latest = Object.fromEntries(all.map((ticket) => [ticket.id, ticket.last_message_at]));
  const seen = readJson(TICKETS_FILE);
  if (!seen) {
    if (!printOnly) writeJson(TICKETS_FILE, latest);
    return;
  }
  const fresh = all.filter((ticket) => awaitsReply(ticket) && seen[ticket.id] !== ticket.last_message_at);
  if (fresh.length === 0) return;
  await send(
    fresh.map((ticket) =>
      [
        `*Henvendelse #${ticket.ticket_number}*`,
        (ticket.last_message_text ?? '').replace(/\\(?=[^\w\s])/g, '').trim().slice(0, SNIPPET_LENGTH),
        `${POSTHOG}/project/${PROJECT}/support/tickets/${ticket.id}`,
      ].join('\n'),
    ),
  );
  if (!printOnly) writeJson(TICKETS_FILE, { ...seen, ...latest });
}

const commands = { pair, digest, tickets };
if (!commands[command]) throw new Error('Usage: node post.mjs pair|digest|tickets [--print]');
await commands[command]();
process.exit(0);
