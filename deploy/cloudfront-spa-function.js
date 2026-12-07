// CloudFront Function (viewer-request), attach ONLY to the default (S3) behavior, not to /api/*.
// Rewrites app routes such as /hr, /login, /t/<slug>/exam to /index.html so the single-page app handles them.
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.indexOf('.') === -1) request.uri = '/index.html'; // no file extension -> app route
  return request;
}
