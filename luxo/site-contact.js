/* ═══════════════════════════════════════════════════════════════════
   Website contact forms → Salon Genie (contact.html, about.html,
   events.html, membership.html).
   The salon is window.LUXO.BUSINESS_ID (luxo-config.js). While it is empty
   (window.LUXO.DEMO) nothing is sent: forms answer as if sent, marked demo.
   Sends to the Supabase function website-contact, which stores the
   message in salon.website_messages and alerts the salon (managers, and
   the front desk on shift), at once while open or at opening otherwise.

   window.vnContact.check(el, { onReady, onError }) → { token(), reset() }
     renders Cloudflare's "are you human" check (same key as the chat)
   window.vnContact.send({ name, email, phone, contact, service, message, token })
     → Promise of { ok, open_now, next_open, contact } or { ok: false, error }
═══════════════════════════════════════════════════════════════════ */
(function () {
  var FN = 'https://pbojacnagutipfhcxltj.supabase.co/functions/v1/website-contact';
  var CFG = window.LUXO || {};
  var BIZ = CFG.BUSINESS_ID || '';
  var DEMO = !BIZ;
  var SITE_KEY = '0x4AAAAAAFWHTVtszh0YkqvD';

  function loadTurnstile(cb) {
    if (window.turnstile) return cb();
    // the chat may already be loading the same script
    if (!document.getElementById('vbTsScript') && !document.getElementById('cfTsScript')) {
      var s = document.createElement('script');
      s.id = 'cfTsScript';
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      document.head.appendChild(s);
    }
    var tries = 0;
    (function wait() {
      if (window.turnstile) return cb();
      if (++tries > 100) return cb(new Error('no turnstile'));
      setTimeout(wait, 100);
    })();
  }

  function check(el, opts) {
    opts = opts || {};
    var token = '', id = null;
    if (DEMO) {
      // demo: no human check, no network
      token = 'demo';
      setTimeout(function () { if (opts.onReady) opts.onReady(); }, 0);
      return { token: function () { return token; }, reset: function () {} };
    }
    loadTurnstile(function (e) {
      if (e || !window.turnstile) { if (opts.onError) opts.onError(); return; }
      id = window.turnstile.render(el, {
        sitekey: SITE_KEY, theme: 'light',
        size: el.clientWidth >= 300 ? 'flexible' : 'compact',
        callback: function (t) { token = t; if (opts.onReady) opts.onReady(); },
        'expired-callback': function () { token = ''; },
        'error-callback': function () { token = ''; if (opts.onError) opts.onError(); },
      });
    });
    return {
      token: function () { return token; },
      reset: function () { token = ''; if (window.turnstile && id !== null) window.turnstile.reset(id); },
    };
  }

  function send(f) {
    if (DEMO) return Promise.resolve({ ok: true, open_now: true, demo: true, contact: f.contact || 'email' });
    return fetch(FN, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        business_id: BIZ, name: f.name || '', email: f.email || '', phone: f.phone || '',
        contact: f.contact || 'email', service: f.service || '', message: f.message || '',
        page: location.pathname, turnstile_token: f.token || '',
      }),
    })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'server_error' }; }); })
      .catch(function () { return { ok: false, error: 'network' }; });
  }

  // What the visitor sees after it went through
  function thanks(first, r, contact) {
    var how = contact === 'call' ? 'call you' : contact === 'text' ? 'text you'
            : contact === 'either' ? 'call or text you' : 'reply by email';
    return r.open_now
      ? 'Thanks, ' + first + '! We have your message and will ' + how + ' within one business day.'
      : 'Thanks, ' + first + "! We're closed right now, so we'll " + how + ' after we open' + (r.next_open ? ' (' + r.next_open + ')' : '') + '.';
  }

  // What went wrong, in words the visitor can act on
  function problem(e) {
    return e === 'human_check_failed' ? "The security check didn't go through. Please try it again, then send."
         : e === 'bad_request' ? 'Please check your name, email and message.'
         : e === 'too_many_tries' || e === 'busy' ? "We've received a lot of messages. Please call or text us at (773) 697-3198."
         : "Sorry, your message couldn't be sent. Please call or text us at (773) 697-3198.";
  }

  // Wire a simple inquiry form (events.html, membership.html).
  // Fields are read by name; any field beyond name/email/phone/contact/message
  // is folded into the message text, labelled, since the function takes only those.
  //   opts: { subject, labels: { fieldName: 'Label' }, checkEl, button, success, error }
  function wireForm(form, opts) {
    opts = opts || {};
    var labels = opts.labels || {};
    var human = null;
    var showError = function (t) { if (opts.error) { opts.error.textContent = t; opts.error.hidden = !t; } };
    var start = function () {
      if (human) return;
      human = check(opts.checkEl || document.createElement('div'), {
        onReady: function () { showError(''); },
        onError: function () { showError('The security check could not load. Please call or text us at (773) 697-3198.'); },
      });
    };
    form.addEventListener('focusin', start, { once: true });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      start();
      if (!human.token()) { showError('Please finish the security check, then send.'); return; }
      var val = function (n) { var el = form.elements[n]; return el ? String(el.value || '').trim() : ''; };
      var lines = [];
      if (opts.subject) lines.push(opts.subject);
      Object.keys(labels).forEach(function (k) { var v = val(k); if (v) lines.push(labels[k] + ': ' + v); });
      var note = val('message');
      if (note) lines.push('', note);
      var name = val('name').replace(/\s+/g, ' ');
      var contact = val('contact') || 'either';
      var btn = opts.button || form.querySelector('[type=submit]');
      var label = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
      showError('');
      send({ name: name, email: val('email'), phone: val('phone'), contact: contact,
             service: opts.subject || '', message: lines.join('\n'), token: human.token() })
        .then(function (r) {
          if (btn) { btn.disabled = false; btn.textContent = label; }
          if (r && r.ok) {
            form.hidden = true;
            if (opts.success) {
              opts.success.textContent = thanks(name.split(' ')[0], r, r.contact || contact);
              if (r.demo) {
                var tag = document.createElement('small');
                tag.className = 'demo-note';
                tag.textContent = ' (demo — not sent)';
                opts.success.appendChild(tag);
              }
              opts.success.hidden = false;
            }
            return;
          }
          human.reset();
          showError(problem(r && r.error));
        });
    });
  }

  window.vnContact = { check: check, send: send, thanks: thanks, problem: problem, wireForm: wireForm, demo: DEMO };
})();
