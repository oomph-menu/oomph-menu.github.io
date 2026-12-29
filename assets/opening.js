// Opening screen (owner: Design). "View menu" goes to #book, so the phone's back button returns to the cover.
(function () {
  'use strict';
  var body = document.body, opening = document.querySelector('.opening');
  var reader = document.querySelector('.reader'), book = document.getElementById('book');
  if (!opening || !reader || !book) return;
  function sync(moveFocus) {
    var open = location.hash === '#book';
    body.classList.toggle('opened', open);
    reader.inert = !open;
    opening.inert = open;
    window.scrollTo(0, 0);
    reader.scrollTop = 0;                       // the #book anchor must not push the header off screen
    if (moveFocus) (open ? book : opening.querySelector('.open')).focus({ preventScroll: true });
  }
  opening.querySelector('.open').addEventListener('click', function (e) {
    e.preventDefault();
    history.pushState(null, '', '#book');       // no anchor jump, and Back still works
    sync(true);
  });
  window.addEventListener('popstate', function () { sync(true); });
  window.addEventListener('load', function () { reader.scrollTop = 0; });
  sync(false);
})();
