/* SanFlorence · forms.js: contact and waitlist, ported from the live site. */
(function () {
  'use strict';

  /* ---- Contact form: opens a pre-filled email, no backend ---- */
  var cform = document.getElementById('contactForm');
  if (cform) {
    cform.addEventListener('submit', function (e) {
      e.preventDefault();
      function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }
      var name = val('cf-name'), email = val('cf-email'), company = val('cf-company');
      var topicEl = document.getElementById('cf-topic');
      var topic = topicEl ? topicEl.value : 'General enquiry';
      var message = val('cf-message');
      var status = document.getElementById('cf-status');
      if (!name || !email || !message) {
        if (status) status.textContent = 'Please add your name, email, and a message.';
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (status) status.textContent = 'Please enter a valid email address.';
        return;
      }
      var subject = '[SanFlorence] ' + topic + ' \u2014 ' + name;
      var lines = ['Name: ' + name, 'Email: ' + email];
      if (company) lines.push('Company: ' + company);
      lines.push('Topic: ' + topic, '', message);
      window.location.href = 'mailto:hello@sanflorence.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
      if (status) status.textContent = 'Opening your email app to send…';
    });
  }

  /* ---- Waitlist: Google Sheet via Apps Script ---- */
  // Same key as the live site. Only ever set on a confirmed success.
  var SF_WL_SIGNED_UP_KEY = 'sf.waitlist.signedup.v1';
  function sfMarkSignedUp() {
    try { window.localStorage.setItem(SF_WL_SIGNED_UP_KEY, String(Date.now())); return; } catch (e) {}
    try { window.sessionStorage.setItem(SF_WL_SIGNED_UP_KEY, String(Date.now())); } catch (e) {}
  }

  var WAITLIST_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyjPb5Hg1gm-YQWzpGFdLZaBTRNmjJgyImlwmbzU4mcbqPo5Tz4v92pOn6RzBqSW5NL/exec';

  Array.prototype.forEach.call(document.querySelectorAll('form[data-waitlist]'), function (form) {
    if (!window.fetch) return;                       // no fetch: leave the form inert rather than lying
    var statusEl = form.querySelector('.form-status');
    var btn      = form.querySelector('button[type="submit"]');
    var readyAt  = Date.now();
    var busy     = false;

    function say(msg, kind) {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = 'form-status' + (kind ? ' is-' + kind : '');
    }
    function val(name) { var el = form.elements[name]; return el && el.value ? el.value : ''; }
    function uuid() {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      return 'sf-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }
    function unlock(label) {
      busy = false;
      if (btn) { btn.disabled = false; if (label) btn.textContent = label; }
    }

    // Attempt 1 is a real CORS request (URLSearchParams is CORS-safelisted, so no
    // preflight; Apps Script cannot answer one). If the reply cannot be read,
    // attempt 2 re-sends with mode 'no-cors': opaque, but delivered. Same
    // submission_id both times, so the server de-dupes.
    function send(body) {
      return fetch(WAITLIST_ENDPOINT, { method: 'POST', body: body })
        .then(function (r) { return r.text().then(function (t) { return { status: r.status, text: t }; }); })
        .then(function (res) {
          var data = null;
          try { data = JSON.parse(res.text); } catch (e) {}
          if (data && typeof data.ok === 'boolean') return { confirmed: true, data: data };
          return { confirmed: false, reason: res.status >= 500 ? 'server' : 'unreadable' };
        })
        .catch(function () {
          return fetch(WAITLIST_ENDPOINT, { method: 'POST', mode: 'no-cors', body: body })
            .then(function () { return { confirmed: false, reason: 'opaque' }; })
            .catch(function () { return { confirmed: false, reason: 'offline' }; });
        });
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (busy) return;

      var email = val('email').trim().toLowerCase();
      var insta = val('instagram').trim().replace(/^@+/, '');

      if (!email) { say("We'll need an email address to reach you.", 'err'); if (form.elements.email) form.elements.email.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        say("That email doesn't look quite right — mind checking it?", 'err');
        if (form.elements.email) form.elements.email.focus();
        return;
      }

      var body = new URLSearchParams();
      body.set('email', email);
      body.set('instagram', insta);
      body.set('source', location.pathname);          // pathname only, never a query string
      body.set('submission_id', uuid());              // idempotency key, reused across the retry
      body.set('website', val('website'));            // honeypot: must arrive empty
      body.set('elapsed', String(Date.now() - readyAt));

      busy = true;
      if (btn) btn.disabled = true;
      say('Sending…');

      send(body).then(function (r) {
        if (r.confirmed && r.data.ok && r.data.duplicate) {
          sfMarkSignedUp();
          say("You're already on the list — nothing more to do.", 'ok');
          if (btn) btn.textContent = 'Already signed up';
          return;                                     // stays disabled: confirmed
        }
        if (r.confirmed && r.data.ok) {
          sfMarkSignedUp();
          say("You're in. We'll write when there's a new app to show you.", 'ok');
          if (btn) btn.textContent = 'Signed up';
          return;                                     // stays disabled: confirmed
        }
        if (r.confirmed && !r.data.ok) {
          var msgs = {
            email:     'That email address was rejected — please check it.',
            instagram: "That doesn't look like an Instagram handle — just the username is fine.",
            busy:      'We were briefly busy. Please try again.'
          };
          say(msgs[r.data.error] || 'Something went wrong on our end. Please try again.', 'err');
          unlock('Join the waitlist');
          return;
        }
        if (r.reason === 'offline') {
          say('That didn’t go through. Try again in a moment, or email hello@sanflorence.com.', 'err');
          unlock('Try again');
          return;
        }
        // 'opaque' | 'unreadable' | 'server': sent, but NOT confirmed. Never claim success here.
        say('Thanks — your details are on their way. This browser blocked the confirmation, ' +
            'so if you don’t hear from us, email hello@sanflorence.com.', 'warn');
        unlock('Send again');
      });
    });
  });
})();
