// The remote view on a phone opens the light page (mobile.html); its "Full hall" link (/?hall) stays here. A classic
// script in <head>, after /remote.js, so it runs before the hall paints. Its own file: the CSP allows no inline script.
if (window.ADM_REMOTE && matchMedia('(max-width: 640px)').matches && !new URLSearchParams(location.search).has('hall')) location.replace('/mobile.html');
