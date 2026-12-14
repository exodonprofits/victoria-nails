// Where every "Book" link on the site goes. This is the one place to change it.
//
// Every booking link carries a data-book attribute and keeps the Galaxy URL in
// its href, so it still works if this file fails to load. The chat
// (victoria-chat.js) and the homepage "Book Online" card read
// window.VN_BOOKING_URL from here too.
//
// Not covered by this file: the structured data for Google (the "urlTemplate"
// line in index.html and contact.html) is read straight from the HTML, so
// change those two by hand when the booking URL changes.
(function () {
  var BOOKING_URL = 'https://booking.galaxyaccess.us/victoria349';

  window.VN_BOOKING_URL = BOOKING_URL;

  function apply() {
    var links = document.querySelectorAll('a[data-book]');
    for (var i = 0; i < links.length; i++) links[i].href = BOOKING_URL;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
