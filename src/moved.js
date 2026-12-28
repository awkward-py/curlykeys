// Runs first in the head. The site used to live at another address, so links that
// were shared from there open the same page here, challenge part included.
if (location.hostname === OLD_HOST) {
  location.replace(SITE_URL + location.pathname + location.search + location.hash);
}
