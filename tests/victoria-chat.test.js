// node --test tests/ — the website chat (victoria-chat.js) in a fake browser (jsdom).
// The Salon Genie functions are faked; nothing goes over the network.
//   New clients (#985): "Have you been to Victoria Nails before?" before the
//   booking steps; a first visit gets Book online + Call and no form; a
//   no_client answer keeps the form and adds the same two buttons (booking),
//   or puts them next to Check again (My appointment).
//   Jobs (#985): careers_url → "See open positions"; a [[tag]] the page
//   doesn't know never shows.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'victoria-chat.js'), 'utf8');
const BOOKING = 'https://booking.galaxyaccess.us/victoria349';
const TEL = 'tel:8479319359';
const ymd = (n) => { const d = new Date(Date.now() + n * 86400000); return d.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); };

function page(opts = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://victorianailssalon.com/index.html', runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const w = dom.window;
  const calls = [];
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.turnstile = { render(el, o) { setTimeout(() => o.callback('tok'), 0); return 'ts1'; }, remove() {} };
  w.fetch = async (url, init) => {
    const body = init && init.body ? JSON.parse(init.body) : {};
    calls.push({ url: String(url), body });
    let out;
    if (/victoria-chat$/.test(url)) out = opts.chat ? opts.chat(body) : { reply: 'Hi!' };
    else if (body.action === 'check') out = { ok: true };
    else if (body.action === 'services') out = { ok: true, services: [{ id: 's1', name: 'Gel Manicure', category: 'Manicure', minutes: 45, price: 40 }], bookable_through: ymd(7), techs: [] };
    else if (body.action === 'slots') out = { ok: true, slots: [{ time: '14:00', tech: 'Kelly', tech_id: 'k1' }] };
    else if (body.action === 'book') out = opts.book ? opts.book(body) : { ok: false, error: 'no_client' };
    else if (body.action === 'lookup') out = { ok: true, appointments: [] };
    else out = { ok: false, error: 'bad_request' };
    return { ok: true, status: 200, json: async () => out };
  };
  w.eval(SRC);
  const doc = w.document;
  const msgs = () => doc.getElementById('vcpMessages');
  const text = () => msgs().textContent.replace(/\s+/g, ' ');
  const buttons = () => [...msgs().querySelectorAll('button')];
  const tap = (re) => {
    const b = buttons().filter((x) => re.test(x.textContent) && !x.disabled).pop();
    assert.ok(b, 'no button ' + re + ' in: ' + buttons().map((x) => x.textContent).join(' | '));
    b.click();
  };
  const links = (scope) => [...(scope || msgs()).querySelectorAll('a')].map((a) => ({ text: a.textContent, href: a.getAttribute('href'), target: a.getAttribute('target') }));
  const wait = async (ms = 30) => { for (let i = 0; i < 5; i++) await new Promise((r) => w.setTimeout(r, ms)); };
  return { w, doc, calls, msgs, text, buttons, tap, links, wait };
}
const bookActions = (p) => p.calls.filter((c) => /victoria-book$/.test(c.url)).map((c) => c.body.action);

// the two buttons, both there
function assertNewClientButtons(p, scope) {
  const l = links(scope || p.msgs());
  assert.ok(l.some((a) => /Book online/.test(a.text) && a.href === BOOKING), 'Book online → ' + BOOKING + ' in ' + JSON.stringify(l));
  assert.ok(l.some((a) => /Call \(847\) 931-9359/.test(a.text) && a.href === TEL), 'Call → ' + TEL + ' in ' + JSON.stringify(l));
}
function links(scope) { return [...scope.querySelectorAll('a')].map((a) => ({ text: a.textContent, href: a.getAttribute('href'), target: a.getAttribute('target') })); }

test('booking asks "Have you been to Victoria Nails before?" first, before anything is loaded', async () => {
  const p = page();
  p.w.vBook.start();
  await p.wait();
  assert.match(p.text(), /Have you been to Victoria Nails before\?/);
  assert.ok(p.buttons().some((b) => /Yes, I've been before/.test(b.textContent)));
  assert.ok(p.buttons().some((b) => /First visit/.test(b.textContent)));
  assert.deepEqual(bookActions(p), []);
});

test('first visit: Book online + Call buttons, no form, nothing booked', async () => {
  const p = page();
  p.w.vBook.start();
  await p.wait();
  p.tap(/First visit/);
  await p.wait();
  assert.match(p.text(), /Welcome! First visits are booked on our booking page\./);
  assertNewClientButtons(p);
  assert.equal(p.msgs().querySelectorAll('input').length, 0, 'no form');
  assert.equal(p.msgs().querySelector('.vb-card'), null, 'no booking card left open');
  assert.deepEqual(bookActions(p), []);
});

test('returning client: the chat booking as before, asked only once per visit', async () => {
  const p = page();
  p.w.vBook.start();
  await p.wait();
  p.tap(/Yes, I've been before/);
  await p.wait();
  assert.ok(bookActions(p).includes('services'));
  assert.doesNotMatch(p.text(), /Welcome! First visits/);
  const asked = (p.text().match(/Have you been to Victoria Nails before\?/g) || []).length;
  p.w.vBook.start();
  await p.wait();
  assert.equal((p.text().match(/Have you been to Victoria Nails before\?/g) || []).length, asked, 'not asked again');
});

async function toTheForm(p) {
  p.w.vBook.afterReply('book a gel manicure tomorrow', '', 'none');
  p.w.vBook.start();
  await p.wait();
  p.tap(/Yes, I've been before/);
  await p.wait();
  // service → day → time → technician, whichever buttons each step shows
  for (let i = 0; i < 8 && !p.doc.getElementById('vbPhone'); i++) {
    const sel = [...p.msgs().querySelectorAll('select')];
    if (sel.length) {
      for (const s of sel) { const o = [...s.options].find((x) => x.value); if (o) { s.value = o.value; s.dispatchEvent(new p.w.Event('change')); } }
    }
    const b = p.buttons().filter((x) => !x.disabled && !/Never mind|Pick another|Change service|See all|More dates|Something else/i.test(x.textContent));
    assert.ok(b.length, 'stuck at: ' + p.text().slice(-200));
    b[0].click();
    await p.wait();
  }
  assert.ok(p.doc.getElementById('vbPhone'), 'reached the form');
}

test('booking no_client: the check-your-details text stays, and Book online + Call are added', async () => {
  const p = page();
  await toTheForm(p);
  const card = p.msgs().querySelector('.vb-card');
  assert.equal(links(card).filter((a) => a.href === TEL).length, 0, 'no Call button before a no_client');
  p.doc.getElementById('vbPhone').value = '(630) 555-0100';
  p.doc.getElementById('vbFirst').value = 'Ann';
  p.doc.getElementById('vbFirst').dispatchEvent(new p.w.Event('input'));
  await p.wait();
  p.tap(/Confirm booking/);
  await p.wait();
  assert.ok(bookActions(p).includes('book'));
  assert.match(p.text(), /Please check the cell and first name from your last visit/);
  assert.ok(p.doc.getElementById('vbPhone'), 'the form is still there to fix a typo');
  assertNewClientButtons(p, p.msgs().querySelector('.vb-card'));
});

test('My appointment, nothing found: Book online + Call next to Check again', async () => {
  const p = page();
  const mine = p.doc.querySelector('.vcp-prompt[data-vb="mine"]');
  assert.ok(mine, 'My appointment chip');
  mine.click();
  await p.wait();
  p.doc.querySelectorAll('#vcpMessages input')[0].value = '(630) 555-0100';
  const inputs = [...p.doc.querySelectorAll('#vcpMessages input')];
  inputs[1].value = 'Ann';
  inputs.forEach((x) => x.dispatchEvent(new p.w.Event('input')));
  await p.wait();
  const go = p.buttons().filter((b) => b.className.includes('vb-main') && !b.disabled).pop();
  go.click();
  await p.wait();
  const card = p.msgs().querySelector('.vb-card');
  assert.ok([...card.querySelectorAll('button')].some((b) => /Check again/.test(b.textContent)));
  assertNewClientButtons(p, card);
});

test('one booking URL: the old Book online link uses the same page', () => {
  assert.equal((SRC.match(/booking\.galaxyaccess\.us\/victoria349/g) || []).length, 1, 'the URL appears once');
});

async function send(p, text) {
  p.doc.getElementById('vcpInput').value = text;
  p.doc.getElementById('vcpSend').click();
  await p.wait(80);
}

test('careers_url: a "See open positions" button to our careers page, in this tab', async () => {
  const p = page({ chat: () => ({ reply: 'Yes! We are hiring licensed nail technicians.', offer: 'none', careers_url: 'https://victorianailssalon.com/careers.html' }) });
  await send(p, 'are you hiring?');
  const a = links(p.msgs()).find((x) => /See open positions/.test(x.text));
  assert.ok(a, 'button shown');
  assert.equal(a.href, 'https://victorianailssalon.com/careers.html');
  assert.equal(a.target, null);
});

test('careers_url: another site opens in a new tab; a non-https link is ignored; none → no button', async () => {
  const other = page({ chat: () => ({ reply: 'We are hiring.', careers_url: 'https://jobs.example.com/apply' }) });
  await send(other, 'jobs?');
  assert.equal(links(other.msgs()).find((x) => /See open positions/.test(x.text)).target, '_blank');
  const bad = page({ chat: () => ({ reply: 'We are hiring.', careers_url: 'javascript:alert(1)' }) });
  await send(bad, 'jobs?');
  assert.ok(!links(bad.msgs()).some((x) => /See open positions/.test(x.text)));
  const none = page({ chat: () => ({ reply: 'Hi there!' }) });
  await send(none, 'hello');
  assert.ok(!links(none.msgs()).some((x) => /See open positions/.test(x.text)));
});

test('a tag the page doesn\'t know never shows, and the chat keeps working', async () => {
  const p = page({ chat: () => ({ reply: 'We are hiring!\n[[careers]]', offer: 'careers' }) });
  await send(p, 'are you hiring?');
  assert.match(p.text(), /We are hiring!/);
  assert.doesNotMatch(p.text(), /\[\[|careers\]\]/);
  assert.doesNotMatch(p.text(), /having a little trouble/);
  const q = page({ chat: () => ({ reply: 'Sure. [[some_new_tag: anything]]', offer: 'something_new' }) });
  await send(q, 'hello');
  assert.match(q.text(), /Sure\./);
  assert.doesNotMatch(q.text(), /\[\[/);
});
