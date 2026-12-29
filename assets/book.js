// Oomph menu book (owner: Development). Uses StPageFlip 2.0.7 (MIT), vendored in assets/vendor/page-flip/,
// in HTML mode (loadFromHTML: real <img> pages, no canvas).
// - Upright phone: one page at a time with a page-curl flip. Wide screens: two-page spreads, covers single.
// - Drag or swipe a corner, tap a page edge, the ‹ › buttons, or arrow / PageUp / PageDown / Home / End keys.
// - The zoom button opens the visible page(s) full screen, where native pinch-zoom and +/− work.
// - prefers-reduced-motion: pages change instantly instead of curling.
// - Self-healing: after the book opens (and after every rebuild) it checks that the current page is really
//   on screen. If not, it rebuilds once; if it is still blank it switches to a simple swipe pager
//   (one page per screen, native scroll-snap), so a customer always sees the menu.
// - Diagnostics: everything is logged in window.__oomphDiag; with ?diag=1 an overlay shows it, with a Copy button.
// No network requests besides the page images. Test hook: ?debug=bookfail forces the fallback.
(function () {
  'use strict';
  var BOOK_JS = '2026-12-29 v4';
  var LIB = 'StPageFlip 2.0.7';

  // ---------- diagnostics (always logged, overlay only with ?diag=1) ----------
  var diagOn = /[?&]diag=1\b/.test(location.search);
  var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
  function now() { return Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - t0); }
  var DIAG = window.__oomphDiag = {
    bookJs: BOOK_JS, library: LIB, userAgent: navigator.userAgent, startedAt: new Date().toISOString(),
    builds: 0, rebuildReasons: {}, fallback: null, lastHealth: null, events: [],
  };
  function sizes() {
    var vv = window.visualViewport;
    return {
      inner: innerWidth + 'x' + innerHeight, dpr: window.devicePixelRatio,
      visualViewport: vv ? Math.round(vv.width) + 'x' + Math.round(vv.height) + ' scale ' + (Math.round(vv.scale * 100) / 100) : 'n/a',
      orientation: (screen.orientation && screen.orientation.type) || (window.orientation !== undefined ? String(window.orientation) : 'n/a'),
    };
  }
  function D(type, info) {
    var e = { t: now(), type: type };
    if (info) for (var k in info) e[k] = info[k];
    DIAG.events.push(e);
    if (DIAG.events.length > 300) DIAG.events.splice(0, DIAG.events.length - 300);
    if (diagOn) drawDiag();
  }
  function log(msg) { try { console.info('[oomph book] ' + msg); } catch (e) { /* ignore */ } }
  window.addEventListener('error', function (e) {
    D('error', { message: String(e.message), source: (e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno, stack: e.error && e.error.stack ? String(e.error.stack).slice(0, 600) : '' });
  });
  window.addEventListener('unhandledrejection', function (e) { D('unhandledrejection', { message: String(e.reason && (e.reason.stack || e.reason)).slice(0, 600) }); });

  var diagBox = null, diagPre = null;
  function diagText() {
    var s = sizes();
    var lines = [
      'Oomph menu diagnostics  ' + location.pathname + location.search,
      'book.js ' + BOOK_JS + ' | ' + LIB + ' | library loaded: ' + !!(window.St && window.St.PageFlip),
      'UA: ' + navigator.userAgent,
      'viewport ' + s.inner + ' | visualViewport ' + s.visualViewport + ' | dpr ' + s.dpr + ' | orientation ' + s.orientation,
      'mode: ' + (document.body.dataset.mode || '-') + ' | page ' + (document.body.dataset.page || '-') + ' | builds ' + DIAG.builds +
        ' | rebuild reasons ' + JSON.stringify(DIAG.rebuildReasons),
      'fallback: ' + (DIAG.fallback ? JSON.stringify(DIAG.fallback) : 'no') + ' | last check: ' + (DIAG.lastHealth ? JSON.stringify(DIAG.lastHealth) : '-'),
      '--- events (ms since start) ---',
    ];
    DIAG.events.slice(-60).forEach(function (e) {
      var rest = {}; for (var k in e) if (k !== 't' && k !== 'type') rest[k] = e[k];
      lines.push(e.t + ' ' + e.type + ' ' + JSON.stringify(rest));
    });
    return lines.join('\n');
  }
  function drawDiag() {
    if (!diagBox) {
      diagBox = document.createElement('section');
      diagBox.id = 'oomph-diag';
      diagBox.setAttribute('aria-label', 'Diagnostics');
      diagBox.style.cssText = 'position:fixed;left:6px;right:6px;top:6px;z-index:99999;max-height:38vh;display:flex;flex-direction:column;' +
        'background:rgba(10,10,10,.92);color:#fff;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.5)';
      var barEl = document.createElement('div');
      barEl.style.cssText = 'display:flex;gap:8px;align-items:center;padding:6px 8px;border-bottom:1px solid #444';
      var title = document.createElement('strong'); title.textContent = 'Diagnostics'; title.style.flex = '1';
      var copy = document.createElement('button'); copy.type = 'button'; copy.textContent = 'Copy'; copy.className = 'diag-copy';
      var hide = document.createElement('button'); hide.type = 'button'; hide.textContent = 'Show'; hide.className = 'diag-hide';
      [copy, hide].forEach(function (b) { b.style.cssText = 'font:600 13px system-ui,sans-serif;padding:8px 14px;border:0;border-radius:6px;background:#fff;color:#111'; });
      copy.addEventListener('click', function () {
        var txt = diagText();
        var done = function () { copy.textContent = 'Copied ✓'; setTimeout(function () { copy.textContent = 'Copy'; }, 2000); };
        var old = function () {
          var ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { copy.textContent = 'Select the text and copy it'; }
          document.body.removeChild(ta);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, old); else old();
      });
      hide.addEventListener('click', function () { diagPre.hidden = !diagPre.hidden; hide.textContent = diagPre.hidden ? 'Show' : 'Hide'; });
      barEl.appendChild(title); barEl.appendChild(copy); barEl.appendChild(hide);
      diagPre = document.createElement('pre');
      diagPre.style.cssText = 'margin:0;padding:6px 8px;overflow:auto;white-space:pre-wrap;word-break:break-word;user-select:text;-webkit-user-select:text';
      diagPre.hidden = true;                  // starts folded (one line at the top) so it does not cover the menu; Copy works either way
      diagBox.appendChild(barEl); diagBox.appendChild(diagPre);
      (document.body || document.documentElement).appendChild(diagBox);
    }
    diagPre.textContent = diagText();
  }

  // ---------- setup ----------
  document.documentElement.classList.add('js-book');   // book.css hides the unbuilt pages (see there)
  var book = document.getElementById('book');
  if (!book) { D('abort', { why: '#book not found' }); return; }
  var stage = book.parentElement;
  var pages = Array.prototype.slice.call(book.querySelectorAll('.page'));
  var total = pages.length;
  if (!total) { D('abort', { why: 'no .page elements' }); return; }
  var firstImg = pages[0].querySelector('img');
  // Page width / height from the img's width/height ATTRIBUTES (1100 × 1528). Not img.width/height: those are
  // the rendered size, which in WebKit (iPhone Safari and Chrome) is 0 × 0 before the book is built, giving
  // NaN sizes and a 0 × 0 book. That was the blank book on the boss's iPhone.
  var RATIO = (+firstImg.getAttribute('width') || firstImg.naturalWidth) / (+firstImg.getAttribute('height') || firstImg.naturalHeight);
  if (!(RATIO > 0.2 && RATIO < 5)) RATIO = 1100 / 1528;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var forceFail = /[?&]debug=bookfail\b/.test(location.search);
  D('start', { sizes: sizes(), libraryLoaded: !!(window.St && window.St.PageFlip), forceFail: forceFail, reduceMotion: !!reduceMotion });

  var prevBtn = document.querySelector('.controls .prev');
  var nextBtn = document.querySelector('.controls .next');
  var zoomBtn = document.querySelector('.controls .zoom');
  var counter = document.querySelector('.controls .counter');
  var bar = document.querySelector('.controls .progress i');
  var hint = document.querySelector('.controls .hint');

  var pf = null, current = 0, mode = '', size = '', builtStage = null;
  var fallbackOn = false, rebuiltOnce = false;

  function stageBox() {
    var cs = getComputedStyle(stage);
    return { W: stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
             H: stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) };
  }
  // Decide single page or two-page spread, and the page size that fits the stage.
  function measure() {
    var b = stageBox(), W = b.W, H = b.H;
    var single = Math.min(W, H * RATIO);
    var spread = Math.min(W / 2, H * RATIO);
    var m = spread >= single * 0.9 ? 'spread' : 'single';  // spreads only when pages stay about as big
    var pw = Math.floor(m === 'spread' ? spread : single);
    return { mode: m, w: pw, h: Math.floor(pw / RATIO), W: Math.round(W), H: Math.round(H), hidden: !(W >= 60 && H >= 60) };
  }

  function visiblePages() {                // 1-based page numbers currently shown
    if (fallbackOn || !pf) return [current + 1];
    var spread = pf.getOrientation() === 'landscape';
    if (!spread || current === 0 || current === total - 1) return [current + 1];
    var left = current % 2 === 1 ? current : current - 1;  // with a single cover, spreads are (1,2), (3,4), …
    return [left + 1, Math.min(left + 2, total)];
  }

  // iOS can leave loading="lazy" images inside the book's transformed / clipped layers unloaded.
  // Pages on screen and the next ones are therefore switched to eager loading.
  function loadAround(v) {
    for (var n = v[0] - 1; n <= v[v.length - 1] + 2; n++) {
      if (n < 1 || n > total) continue;
      var img = pages[n - 1].querySelector('img');
      if (img.loading !== 'eager') img.loading = 'eager';
    }
  }

  function render() {
    var v = visiblePages();
    counter.textContent = (v.length > 1 ? v[0] + '–' + v[1] : v[0]) + ' / ' + total;
    if (bar) bar.style.setProperty('--p', (v[v.length - 1] / total).toFixed(3));
    prevBtn.disabled = v[0] <= 1;
    nextBtn.disabled = v[v.length - 1] >= total;
    for (var i = 0; i < total; i++) pages[i].setAttribute('aria-hidden', v.indexOf(i + 1) === -1 ? 'true' : 'false');
    document.body.dataset.page = String(v[0]);
    document.body.dataset.mode = fallbackOn ? 'fallback' : pf ? pf.getOrientation() : '';
    loadAround(v);
  }

  function onPageChange(i) {
    if (i !== current && hint && !hint.hidden) hint.hidden = true;  // hide the tip after the first turn
    current = i;
    render();
  }

  // Remove what StPageFlip put on a page (inline position styles and its stf__item / --left / --soft …
  // classes, which its own CSS positions absolutely).
  function cleanPage(p) {
    p.removeAttribute('style');
    p.className = 'page';
  }

  // StPageFlip's destroy() removes the WHOLE #book element (block.remove()). Put an empty copy of it in
  // its place first, then move the pages back into it.
  function teardown() {
    if (!pf) return;
    var fresh = book.cloneNode(false);
    fresh.classList.remove('stf__parent');
    fresh.removeAttribute('style');
    if (book.parentNode) book.parentNode.insertBefore(fresh, book); else stage.appendChild(fresh);
    var hadFocus = book.contains(document.activeElement);
    // A page still turning: finish it first so its 'flip' event (the new current page) is not lost.
    try { if (pf.getState() !== 'read') pf.getRender().finishAnimation(); } catch (e) { /* ignore */ }
    // StPageFlip's drawing loop (requestAnimationFrame) never stops, even after destroy(): the old book
    // would keep rewriting the styles of these same page elements every frame and fight the new one
    // (pages jumping, hidden or blank). Switch the old instance's drawing off first.
    try {
      var oldRender = pf.getRender();
      oldRender.render = function () {};
      oldRender.drawFrame = function () {};
    } catch (e) { D('warn', { what: 'could not stop old render loop', message: String(e) }); }
    try { pf.destroy(); } catch (e) { D('error', { what: 'destroy failed', message: String(e), stack: String(e.stack || '').slice(0, 400) }); }
    if (book.parentNode) book.parentNode.removeChild(book);
    book = fresh;
    pf = null;
    pages.forEach(function (p) { cleanPage(p); book.appendChild(p); });
    if (hadFocus) book.focus({ preventScroll: true });
  }

  function build(force, reason) {
    if (fallbackOn) return;
    if (!window.St || !window.St.PageFlip) { fallback('page-flip library missing (failed to load)'); return; }
    var m = measure();
    if (m.hidden) { D('build-wait', { reason: reason, stage: m.W + 'x' + m.H }); return; }   // ResizeObserver will call again
    if (!force && pf && book.isConnected && m.mode === mode && m.w + 'x' + m.h === size) return;
    var rebuild = !!pf;
    teardown();
    if (!book.isConnected) stage.appendChild(book);
    mode = m.mode; size = m.w + 'x' + m.h; builtStage = { W: m.W, H: m.H };
    book.style.width = (mode === 'spread' ? 2 * m.w : m.w) + 'px';
    book.style.height = m.h + 'px';
    DIAG.builds++;
    if (rebuild) DIAG.rebuildReasons[reason || 'other'] = (DIAG.rebuildReasons[reason || 'other'] || 0) + 1;
    D(rebuild ? 'rebuild' : 'build', { reason: reason || '', mode: mode, page: m.w + 'x' + m.h, stage: m.W + 'x' + m.H, sizes: sizes() });
    try {
      pf = new window.St.PageFlip(book, {
        width: m.w, height: m.h, size: 'fixed', autoSize: false,
        usePortrait: true,                       // block narrower than 2 pages → one page at a time
        showCover: true, drawShadow: true, maxShadowOpacity: 0.5,
        flippingTime: reduceMotion ? 1 : 700,
        mobileScrollSupport: false, swipeDistance: 30, showPageCorners: !reduceMotion,
        startPage: current,
      });
      pf.loadFromHTML(pages);
      pf.on('flip', function (e) { onPageChange(e.data); });
      fixPortraitDragRelease(pf);
      current = pf.getCurrentPageIndex();
    } catch (e) {
      D('error', { what: 'page-flip init failed', message: String(e), stack: String(e.stack || '').slice(0, 600) });
      fallback('page-flip init threw: ' + String(e));
      return;
    }
    render();
    scheduleHealthCheck('after ' + (rebuild ? 'rebuild' : 'build'));
  }

  // ---------- self-healing ----------
  function isOpen() { return !document.querySelector('.opening') || document.body.classList.contains('opened'); }

  // { state: 'ok' | 'busy' (a page is turning) | 'loading' (image still on its way) | 'broken', why, details }
  function health() {
    var v = visiblePages();
    var el = pages[v[0] - 1];
    var img = el.querySelector('img');
    var r = el.getBoundingClientRect();
    var det = {
      page: v[0], mode: document.body.dataset.mode, bookConnected: book.isConnected, pageInBook: book.contains(el),
      rect: Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height),
      display: getComputedStyle(el).display, img: { complete: img.complete, naturalWidth: img.naturalWidth, loading: img.loading, src: (img.currentSrc || img.src).split('/').slice(-2).join('/') },
    };
    if (fallbackOn) {
      if (!book.isConnected || !el.isConnected) return { state: 'broken', why: 'fallback pager not in page', details: det };
    } else {
      if (pf && pf.getState && pf.getState() !== 'read') return { state: 'busy', why: 'page turning', details: det };
      if (forceFail) return { state: 'broken', why: 'forced (?debug=bookfail)', details: det };
      if (!pf || !book.isConnected) return measure().hidden ? { state: 'loading', why: 'stage not laid out yet', details: det } : { state: 'broken', why: !pf ? 'book not built' : 'book not connected', details: det };
      if (!el.isConnected || !book.contains(el)) return { state: 'broken', why: 'page not in book', details: det };
    }
    if (det.display === 'none' || r.width < 20 || r.height < 20) return { state: 'broken', why: 'page not visible (' + det.display + ', ' + det.rect + ')', details: det };
    if (!img.complete) return { state: 'loading', why: 'image loading', details: det };
    // Safari can report a lazy image as complete with naturalWidth 0 before it has really loaded:
    // treat that as loading and let decode() decide.
    if (img.naturalWidth === 0) return { state: 'loading', why: 'image complete but 0 wide (decode pending)', details: det, zeroWidth: true };
    return { state: 'ok', why: '', details: det };
  }

  var checkTimers = [], zeroWidthSince = 0;
  // First check only after the opening cover's exit animation (≈0.75 s, Design's CSS) has finished.
  function scheduleHealthCheck(why) {
    if (!isOpen()) return;
    checkTimers.forEach(clearTimeout);
    checkTimers = [setTimeout(function () { checkHealth(why); }, 1200), setTimeout(function () { checkHealth(why); }, 2500)];
  }
  function checkHealth(why) {
    if (!isOpen()) return;
    var h = health();
    DIAG.lastHealth = { t: now(), state: h.state, why: h.why };
    document.body.dataset.bookHealth = h.state;
    D('check', { trigger: why || '', state: h.state, why: h.why, details: h.details });
    if (h.state === 'ok') { zeroWidthSince = 0; return; }
    if (h.state === 'busy') { setTimeout(function () { checkHealth('after page turn'); }, 900); return; }
    if (h.state === 'loading') {
      var img = pages[visiblePages()[0] - 1].querySelector('img');
      if (img.loading !== 'eager') img.loading = 'eager';
      if (h.zeroWidth) {
        zeroWidthSince = zeroWidthSince || Date.now();
        if (Date.now() - zeroWidthSince > 8000) { h = { state: 'broken', why: 'image still 0 wide after 8 s' }; }
      }
      if (h.state === 'loading') {
        var again = function () { setTimeout(function () { checkHealth('image ready'); }, 50); };
        if (img.decode) img.decode().then(again, function (err) { D('image-decode-failed', { message: String(err) }); again(); });
        else img.addEventListener('load', again, { once: true });
        setTimeout(function () { checkHealth('image timeout check'); }, 4000);
        return;
      }
    }
    if (fallbackOn) return;                      // nothing more to try
    if (!rebuiltOnce) { rebuiltOnce = true; log('book looks blank: rebuilding'); build(true, 'self-check: ' + h.why); return; }
    log('book still blank after rebuild: switching to the simple pager');
    fallback('self-check after rebuild: ' + h.why);
  }

  // ---------- fallback: simple swipe pager (one page per screen, native scroll-snap) ----------
  var fbTicking = false, fbTarget = null, fbTargetTimer = null;
  function fallback(reason) {
    if (fallbackOn) return;
    fallbackOn = true;
    DIAG.fallback = { t: now(), reason: reason };
    D('fallback', { reason: reason, sizes: sizes() });
    checkTimers.forEach(clearTimeout);
    try { teardown(); } catch (e) { D('error', { what: 'teardown failed', message: String(e) }); }
    if (!book.isConnected) stage.appendChild(book);
    book.removeAttribute('style');
    book.classList.add('fallback-track');
    book.setAttribute('tabindex', '0');
    pages.forEach(function (p) { cleanPage(p); if (p.parentNode !== book) book.appendChild(p); });
    document.body.classList.add('book-fallback');
    book.addEventListener('scroll', function () {
      if (fbTicking) return;
      fbTicking = true;
      requestAnimationFrame(function () {
        fbTicking = false;
        var w = book.clientWidth || 1;
        if (fbTarget !== null) {               // a ‹ › / key scroll is on its way: don't jump back to pages it passes
          if (Math.abs(book.scrollLeft - fbTarget * w) > 2) return;
          fbTarget = null;
        }
        var i = Math.max(0, Math.min(total - 1, Math.round(book.scrollLeft / w)));
        if (i !== current) onPageChange(i);
      });
    }, { passive: true });
    // A finger on the pager takes over from any button scroll.
    book.addEventListener('touchstart', function () { fbTarget = null; }, { passive: true });
    book.addEventListener('wheel', function () { fbTarget = null; }, { passive: true });
    book.scrollLeft = current * book.clientWidth;
    render();
    setTimeout(function () { checkHealth('after fallback'); }, 800);
  }

  // StPageFlip only completes a dragged page if it is released past x <= 0. In a two-page spread that is
  // the spine, but on an upright phone (one page) it is the book's far edge, so a slow drag snaps back.
  // Here, on one-page view, releasing past the middle of the page completes the flip instead.
  // (Wraps the library at runtime; the vendored file is unchanged.)
  // Where the finger / mouse first went down decides the intended direction: right part of the page =
  // forward (0), left part = back (1). A flip the library starts later in the same drag (e.g. a back flip
  // that begins while dragging left on the last page) springs back.
  var dragIntent = -1;
  function noteDragStart(x) {
    var r = book.getBoundingClientRect();
    var f = (x - r.left) / (r.width || 1);
    dragIntent = f >= 0.6 ? 0 : f <= 0.4 ? 1 : -1;
  }
  stage.addEventListener('mousedown', function (e) { noteDragStart(e.clientX); }, true);   // on the stage: #book is replaced on rebuild
  stage.addEventListener('touchstart', function (e) { if (e.touches[0]) noteDragStart(e.touches[0].clientX); }, { capture: true, passive: true });

  function fixPortraitDragRelease(flipBook) {
    var fc = flipBook.getFlipController && flipBook.getFlipController();
    if (!fc || typeof fc.stopMove !== 'function' || typeof fc.animateFlippingTo !== 'function') { D('warn', { what: 'drag-release fix not applied' }); return; }
    var original = fc.stopMove;
    fc.stopMove = function () {
      if (this.calc && dragIntent !== -1 && this.calc.getDirection() !== dragIntent) {
        var p = this.calc.getPosition(), r = this.getBoundsRect();
        this.animateFlippingTo(p, { x: r.pageWidth, y: this.calc.getCorner() === 'bottom' ? r.height : 0 }, false);
        return;
      }
      if (this.calc && flipBook.getOrientation() === 'portrait' && this.calc.getDirection() === dragIntent) {
        var pos = this.calc.getPosition();
        var rect = this.getBoundsRect();
        if (pos.x > 0 && pos.x <= rect.pageWidth * 0.5) {
          var y = this.calc.getCorner() === 'bottom' ? rect.height : 0;
          this.animateFlippingTo(pos, { x: -rect.pageWidth, y: y }, true);
          return;
        }
      }
      return original.apply(this, arguments);
    };
  }

  function fbGoTo(i) {
    i = Math.max(0, Math.min(total - 1, i));
    fbTarget = i;                              // quick repeated taps build on the target, not on a half-way position
    clearTimeout(fbTargetTimer);
    fbTargetTimer = setTimeout(function () { fbTarget = null; }, 1500);
    book.scrollTo({ left: i * book.clientWidth, behavior: reduceMotion ? 'auto' : 'smooth' });
    onPageChange(i);
  }
  function go(dir) {
    if (fallbackOn) { fbGoTo(current + dir); return; }
    if (!pf) return;
    if (reduceMotion) { dir > 0 ? pf.turnToNextPage() : pf.turnToPrevPage(); onPageChange(pf.getCurrentPageIndex()); }
    else { dir > 0 ? pf.flipNext() : pf.flipPrev(); }
  }
  function goTo(i) {
    if (fallbackOn) { fbGoTo(i); return; }
    if (!pf) return;
    i = Math.max(0, Math.min(total - 1, i));
    if (reduceMotion) { pf.turnToPage(i); onPageChange(pf.getCurrentPageIndex()); } else pf.flip(i);
  }

  prevBtn.addEventListener('click', function () { go(-1); });
  nextBtn.addEventListener('click', function () { go(1); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || (zoom && zoom.open)) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
    else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(total - 1); }
  });

  // Rebuild when the space for the book really changes: rotation, window resize, phone toolbar, iOS Safari
  // visual-viewport changes, the layout settling. While the toolbar animates these events fire many times,
  // so wait for 250 ms of quiet, and skip changes under 40 px (the book just stays the same size).
  var t = null, pendingReasons = {};
  function soon(reason) {
    pendingReasons[reason] = (pendingReasons[reason] || 0) + 1;
    clearTimeout(t);
    t = setTimeout(function () {
      var why = Object.keys(pendingReasons).join('+');
      var counts = pendingReasons; pendingReasons = {};
      if (fallbackOn) return;
      var m = measure();
      if (pf && builtStage && m.mode === mode && Math.abs(m.W - builtStage.W) <= 40 && Math.abs(m.H - builtStage.H) <= 40) {
        D('resize-skip', { reason: why, events: counts, stage: m.W + 'x' + m.H, builtFor: builtStage.W + 'x' + builtStage.H });
        return;
      }
      build(false, why);
    }, 250);
  }
  window.addEventListener('resize', function () { soon('resize'); });
  window.addEventListener('orientationchange', function () { soon('orientation'); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { soon('visualViewport'); });
  if (window.ResizeObserver) new ResizeObserver(function () { soon('stage-resize'); }).observe(stage);
  // Back/forward cache (Safari, Chrome): the page comes back as it was; re-check size and health.
  window.addEventListener('pageshow', function (e) {
    D('pageshow', { persisted: e.persisted });
    if (e.persisted) { soon('pageshow'); scheduleHealthCheck('pageshow'); }
  });
  // Design's opening.js shows the book by adding body.opened (also on Back/Forward via popstate).
  var wasOpen = isOpen();
  new MutationObserver(function () {
    requestAnimationFrame(function () {
      var nowOpen = isOpen();
      if (nowOpen !== wasOpen) D(nowOpen ? 'opened' : 'closed', { sizes: sizes() });
      build(false, 'opened');
      if (nowOpen && !wasOpen) scheduleHealthCheck('opened');
      wasOpen = nowOpen;
    });
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // ---- zoom view ----
  var zoom = document.querySelector('dialog.zoom-view');
  var zoomScroll = zoom && zoom.querySelector('.zoom-scroll');
  var level = 1;
  function setLevel(z) {
    level = Math.max(1, Math.min(4, z));
    zoomScroll.style.setProperty('--z', level);
    zoom.querySelector('.zoom-out').disabled = level <= 1;
    zoom.querySelector('.zoom-in').disabled = level >= 4;
  }
  if (zoom && zoomBtn) {
    zoomBtn.addEventListener('click', function () {
      var holder = document.createElement('div');
      holder.className = 'zoom-pages';
      visiblePages().forEach(function (n) {
        var src = pages[n - 1].querySelector('img');
        var img = document.createElement('img');
        img.src = src.currentSrc || src.src;
        img.alt = src.alt;
        img.width = +src.getAttribute('width') || src.naturalWidth; img.height = +src.getAttribute('height') || src.naturalHeight;
        holder.appendChild(img);
      });
      zoomScroll.replaceChildren(holder);
      setLevel(1);
      zoom.showModal();
      zoom.querySelector('.zoom-close').focus();
    });
    zoom.querySelector('.zoom-in').addEventListener('click', function () { setLevel(level + 1); });
    zoom.querySelector('.zoom-out').addEventListener('click', function () { setLevel(level - 1); });
    zoom.querySelector('.zoom-close').addEventListener('click', function () { zoom.close(); });
    zoom.addEventListener('close', function () { zoomScroll.replaceChildren(); zoomBtn.focus(); });
  }

  // Native pinch-zoom on the page: Design's CSS can react to body.zoomed.
  if (window.visualViewport) {
    var onZoom = function () { document.body.classList.toggle('zoomed', window.visualViewport.scale > 1.05); };
    window.visualViewport.addEventListener('resize', onZoom);
  }

  build(false, 'load');
  if (isOpen()) scheduleHealthCheck('load');
})();
