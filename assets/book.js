// Oomph menu book (owner: Development). Uses StPageFlip 2.0.7 (MIT), vendored in assets/vendor/page-flip/.
// - Upright phone: one page at a time with a page-curl flip. Wide screens: two-page spreads, covers single.
// - Drag or swipe a corner, tap a page edge, the ‹ › buttons, or arrow / PageUp / PageDown / Home / End keys.
// - The zoom button opens the visible page(s) full screen, where native pinch-zoom and +/− work.
// - prefers-reduced-motion: pages change instantly instead of curling.
// - Self-healing: after the book opens (and after every rebuild) it checks that the current page is really
//   on screen. If not, it rebuilds once; if it is still blank it switches to a simple swipe pager
//   (one page per screen, native scroll-snap), so a customer always sees the menu.
// No network requests besides the page images. Test hook: ?debug=bookfail forces the fallback.
(function () {
  'use strict';
  var book = document.getElementById('book');
  if (!book) return;
  var stage = book.parentElement;
  var pages = Array.prototype.slice.call(book.querySelectorAll('.page'));
  var total = pages.length;
  if (!total) return;
  var firstImg = pages[0].querySelector('img');
  var RATIO = firstImg.width / firstImg.height;          // page width / height, from the img attributes
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var forceFail = /[?&]debug=bookfail\b/.test(location.search);

  var prevBtn = document.querySelector('.controls .prev');
  var nextBtn = document.querySelector('.controls .next');
  var zoomBtn = document.querySelector('.controls .zoom');
  var counter = document.querySelector('.controls .counter');
  var bar = document.querySelector('.controls .progress i');
  var hint = document.querySelector('.controls .hint');

  var pf = null, current = 0, mode = '', size = '';
  var fallbackOn = false, rebuiltOnce = false;

  function log(msg) { try { console.info('[oomph book] ' + msg); } catch (e) { /* ignore */ } }

  // Decide single page or two-page spread, and the page size that fits the stage.
  function measure() {
    var cs = getComputedStyle(stage);
    var W = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var H = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var single = Math.min(W, H * RATIO);
    var spread = Math.min(W / 2, H * RATIO);
    var m = spread >= single * 0.9 ? 'spread' : 'single';  // spreads only when pages stay about as big
    var pw = Math.floor(m === 'spread' ? spread : single);
    return { mode: m, w: pw, h: Math.floor(pw / RATIO), hidden: !(W >= 60 && H >= 60) };
  }

  function visiblePages() {                // 1-based page numbers currently shown
    if (fallbackOn || !pf) return [current + 1];
    var spread = pf.getOrientation() === 'landscape';
    if (!spread || current === 0 || current === total - 1) return [current + 1];
    var left = current % 2 === 1 ? current : current - 1;  // with a single cover, spreads are (1,2), (3,4), …
    return [left + 1, Math.min(left + 2, total)];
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
  }

  function onPageChange(i) {
    if (i !== current && hint && !hint.hidden) hint.hidden = true;  // hide the tip after the first turn
    current = i;
    render();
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
    } catch (e) { log('could not stop old render loop: ' + e); }
    try { pf.destroy(); } catch (e) { log('destroy failed: ' + e); }
    if (book.parentNode) book.parentNode.removeChild(book);
    book = fresh;
    pf = null;
    pages.forEach(function (p) { cleanPage(p); book.appendChild(p); });
    if (hadFocus) book.focus({ preventScroll: true });
  }

  // Remove what StPageFlip put on a page (inline position styles and its stf__item / --left / --soft …
  // classes, which its own CSS positions absolutely).
  function cleanPage(p) {
    p.removeAttribute('style');
    p.className = 'page';
  }

  function build(force) {
    if (fallbackOn) return;
    if (!window.St || !window.St.PageFlip) { log('page-flip library missing'); fallback(); return; }
    var m = measure();
    if (m.hidden) return;                        // stage not laid out yet: ResizeObserver will call again
    if (!force && pf && book.isConnected && m.mode === mode && m.w + 'x' + m.h === size) return;
    teardown();
    if (!book.isConnected) stage.appendChild(book);
    mode = m.mode; size = m.w + 'x' + m.h;
    book.style.width = (mode === 'spread' ? 2 * m.w : m.w) + 'px';
    book.style.height = m.h + 'px';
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
      log('page-flip failed: ' + e);
      fallback();
      return;
    }
    render();
    scheduleHealthCheck();
  }

  // ---------- self-healing ----------
  function isOpen() { return !document.querySelector('.opening') || document.body.classList.contains('opened'); }

  // 'ok' | 'busy' (a page is being turned) | 'loading' (image still coming over the network) | 'broken'
  function health() {
    var v = visiblePages();
    var el = pages[v[0] - 1];
    if (fallbackOn) {
      if (!book.isConnected || !el.isConnected) return 'broken';
    } else {
      if (pf && pf.getState && pf.getState() !== 'read') return 'busy';   // mid-flip: judge it afterwards
      if (forceFail) return 'broken';
      if (!pf || !book.isConnected) return measure().hidden ? 'loading' : 'broken';
      if (!el.isConnected || !book.contains(el)) return 'broken';
    }
    var r = el.getBoundingClientRect();
    if (getComputedStyle(el).display === 'none' || r.width < 20 || r.height < 20) return 'broken';
    var img = el.querySelector('img');
    if (!img.complete) return 'loading';
    return img.naturalWidth > 0 ? 'ok' : 'broken';
  }

  var checkTimers = [];
  function scheduleHealthCheck() {
    if (!isOpen()) return;
    checkTimers.forEach(clearTimeout);
    checkTimers = [setTimeout(checkHealth, 800), setTimeout(checkHealth, 2000)];
  }
  function checkHealth() {
    if (!isOpen()) return;
    var h = health();
    document.body.dataset.bookHealth = h;
    if (h === 'ok') return;
    if (h === 'busy') { setTimeout(checkHealth, 900); return; }
    if (h === 'loading') {
      // Slow network: wait for the current page image, then look again (img.decode() also covers late decoding).
      var img = pages[visiblePages()[0] - 1].querySelector('img');
      var again = function () { setTimeout(checkHealth, 50); };
      if (img.decode) img.decode().then(again, again); else img.addEventListener('load', again, { once: true });
      return;
    }
    if (fallbackOn) return;                      // nothing more to try
    if (!rebuiltOnce) { rebuiltOnce = true; log('book looks blank: rebuilding'); build(true); return; }
    log('book still blank after rebuild: switching to the simple pager');
    fallback();
  }

  // ---------- fallback: simple swipe pager (one page per screen, native scroll-snap) ----------
  var fbTicking = false, fbTarget = null, fbTargetTimer = null;
  function fallback() {
    if (fallbackOn) return;
    fallbackOn = true;
    checkTimers.forEach(clearTimeout);
    try { teardown(); } catch (e) { log('teardown failed: ' + e); }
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
    setTimeout(checkHealth, 800);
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
    if (!fc || typeof fc.stopMove !== 'function' || typeof fc.animateFlippingTo !== 'function') return;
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

  // Rebuild when the space for the book changes: rotation, window resize, phone toolbar showing/hiding,
  // iOS Safari visual-viewport changes, the layout settling after load. build() does nothing if the size
  // is unchanged (pinch-zoom therefore costs nothing).
  var t = null;
  function soon() { clearTimeout(t); t = setTimeout(function () { build(false); }, 150); }
  window.addEventListener('resize', soon);
  window.addEventListener('orientationchange', soon);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', soon);
  if (window.ResizeObserver) new ResizeObserver(soon).observe(stage);
  // Back/forward cache (Safari, Chrome): the page comes back as it was; re-check size and health.
  window.addEventListener('pageshow', function (e) { if (e.persisted) { soon(); scheduleHealthCheck(); } });
  // Design's opening.js shows the book by adding body.opened (also on Back/Forward via popstate).
  var wasOpen = isOpen();
  new MutationObserver(function () {
    requestAnimationFrame(function () {
      build(false);
      var nowOpen = isOpen();
      if (nowOpen && !wasOpen) scheduleHealthCheck();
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
        img.width = src.width; img.height = src.height;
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

  build(false);
  if (isOpen()) scheduleHealthCheck();
})();
