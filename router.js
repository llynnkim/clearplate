// Navigate with the URL hash (#/g/123/board). Works on any static host.
export function go(path) {
  window.location.hash = path;
}
