/* SanFlorence · site.js: away-tab title, theme switch, navigation, apps menu, mobile sheet, scroll reveal. */

/* ---- Away-tab title. While the tab sits in the background its title asks where the visitor went;
   the real title is back the moment they return. Carried over from the previous site.
   A page that is being left also turns hidden, so that case is skipped: otherwise the browser's
   history would list the page under the away title. ---- */
(function () {
  'use strict';
  var AWAY = '\uD83D\uDC40 Where\u2019d you go?';
  var real = null;
  var leaving = false;
  window.addEventListener('pagehide', function () { leaving = true; });
  window.addEventListener('pageshow', function () { leaving = false; });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (leaving || real !== null) return;
      real = document.title;
      document.title = AWAY;
    } else if (real !== null) {
      document.title = real;
      real = null;
    }
  });
})();

(function () {
  'use strict';
  var doc = document;
  var nav = doc.querySelector('[data-nav]');

  /* ---- Light / dark. Light is the default; dark only after the visitor picks it. The inline script
     in <head> sets data-theme first; this covers it if that script was blocked ---- */
  var root = doc.documentElement;
  var themeBtn = doc.querySelector('[data-theme-toggle]');
  var themeMeta = doc.querySelector('meta[name="theme-color"]');
  var schemeMeta = doc.querySelector('meta[name="color-scheme"]');
  var animTimer = 0;
  var storedTheme = function () {
    try {
      var t = window.localStorage.getItem('sf-theme');
      return t === 'light' || t === 'dark' ? t : null;
    } catch (e) { return null; }
  };
  var setTheme = function (theme) {
    root.setAttribute('data-theme', theme);
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#0A0B0E' : '#F5F6F8');
    if (schemeMeta) schemeMeta.setAttribute('content', theme);
    if (themeBtn) themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  };
  setTheme(root.getAttribute('data-theme') || storedTheme() || 'light');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        clearTimeout(animTimer);
        root.classList.add('theme-anim');
        animTimer = setTimeout(function () { root.classList.remove('theme-anim'); }, 260);
      }
      setTheme(next);
      try { window.localStorage.setItem('sf-theme', next); } catch (e) { /* storage blocked: the choice lasts for this page */ }
    });
  }
  /* A page restored by Back keeps its old theme; catch up with the stored choice */
  window.addEventListener('pageshow', function (e) {
    var t = e.persisted && storedTheme();
    if (t) setTheme(t);
  });

  /* ---- Scroll reveal ---- */
  var reveals = doc.querySelectorAll('.reveal, [data-statement]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---- Rooms: light follows a mouse and one poster steps forward; a tap on the wall opens the app ---- */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  Array.prototype.forEach.call(doc.querySelectorAll('[data-room]'), function (room) {
    var wall = room.querySelector('[data-wall]');
    var link = room.querySelector('.room__name a');
    if (!wall || !link) return;
    wall.addEventListener('click', function () { link.click(); });
    if (!fine) return;
    var posters = wall.children, focus = null;
    var setFocus = function (el) {
      if (el === focus) return;
      if (focus) focus.classList.remove('is-focus');
      focus = el;
      if (focus) focus.classList.add('is-focus');
      wall.classList.toggle('has-focus', !!focus);
    };
    room.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = room.getBoundingClientRect();
      room.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
      room.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      room.classList.add('is-lit');
      var hit = null;
      for (var i = 0; i < posters.length; i++) {
        var b = posters[i].getBoundingClientRect();
        if (e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top - 14 && e.clientY <= b.bottom + 14) { hit = posters[i]; break; }
      }
      setFocus(hit);
    });
    room.addEventListener('pointerleave', function () { room.classList.remove('is-lit'); setFocus(null); });
  });

  /* ---- The footer scene moves only while it is on screen ---- */
  var scene = doc.querySelector('.footer__scene');
  if (scene) {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        scene.classList.toggle('is-live', entries[0].isIntersecting);
      }, { rootMargin: '120px' }).observe(scene);
    } else {
      scene.classList.add('is-live');
    }
  }

  /* ---- Between pages. Where the browser animates the change of page (css/70-transitions.css), the icon
     of the app that was pressed travels to the top of that app's page. A page may give a name to one
     element only, so the name is put on the pressed icon at the moment of the press. ---- */
  if (window.CSS && CSS.supports && CSS.supports('view-transition-name', 'none')) {
    var traveller = null;
    doc.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target.closest ? e.target.closest('a[href]') : null;
      var pic = link && link.target !== '_blank' && link.origin === window.location.origin
        ? link.querySelector('.app-icon') : null;
      var own = doc.querySelector('.ap-hero__app .app-icon');
      if (traveller) traveller.style.viewTransitionName = '';
      if (own) own.style.viewTransitionName = pic && pic !== own ? 'none' : '';
      traveller = pic;
      if (pic) pic.style.viewTransitionName = 'app-icon';
    });
  }

  if (!nav) return;

  /* ---- Bar turns solid once the page has moved ---- */
  var onScroll = function () { nav.classList.toggle('is-stuck', window.scrollY > 12); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- Apps menu: click or keyboard always works; hover opens it for a mouse ---- */
  var item = nav.querySelector('[data-menu]');
  if (item) {
    var trigger = item.querySelector('.nav__trigger');
    var closeTimer = 0;
    var setMenu = function (open) {
      clearTimeout(closeTimer);
      item.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
    };
    var menuOpen = function () { return item.classList.contains('is-open'); };
    trigger.addEventListener('click', function () { setMenu(!menuOpen()); });
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      item.addEventListener('pointerenter', function () { setMenu(true); });
      item.addEventListener('pointerleave', function () { closeTimer = setTimeout(function () { setMenu(false); }, 160); });
    }
    item.addEventListener('focusout', function (e) { if (!item.contains(e.relatedTarget)) setMenu(false); });
    doc.addEventListener('click', function (e) { if (menuOpen() && !item.contains(e.target)) setMenu(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuOpen()) { setMenu(false); trigger.focus(); }
    });
  }

  /* ---- Mobile sheet ---- */
  var toggle = nav.querySelector('.nav__toggle');
  var sheet = nav.querySelector('.sheet');
  if (toggle && sheet) {
    var setOpen = function (open) {
      nav.classList.toggle('is-open', open);
      doc.documentElement.style.overflow = open ? 'hidden' : '';
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    var isOpen = function () { return nav.classList.contains('is-open'); };
    toggle.addEventListener('click', function () { setOpen(!isOpen()); });
    sheet.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { setOpen(false); toggle.focus(); }
    });
    window.addEventListener('resize', function () {
      if (isOpen() && window.innerWidth > 820) setOpen(false);
    }, { passive: true });
  }
})();
