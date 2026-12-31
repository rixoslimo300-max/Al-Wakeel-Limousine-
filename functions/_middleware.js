// Pages' static _headers rules are not applied to responses handled by Pages
// Functions. This global middleware makes the same source-controlled security
// policy authoritative for both static assets and Function-served documents.
import {
  REFERRER_POLICY,
  STRICT_TRANSPORT_SECURITY,
  renderContentSecurityPolicy,
  renderPermissionsPolicy,
} from "../config/security-policy.mjs";
import { SITE_ORIGIN } from "../config/site-origin.mjs";

// The official host. www answers the same site, so it is sent to the canonical
// host permanently instead of publishing a second copy of every page.
const CANONICAL_HOST = new URL(SITE_ORIGIN).hostname;

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (url.hostname === "www." + CANONICAL_HOST) {
    const target = new URL(request.url);
    target.hostname = CANONICAL_HOST;
    return Response.redirect(target.toString(), 301);
  }
  const response = await next();
  const secured = new Response(response.body, response);
  secured.headers.set("Content-Security-Policy", renderContentSecurityPolicy());
  secured.headers.set("X-Frame-Options", "DENY");
  secured.headers.set("Strict-Transport-Security", STRICT_TRANSPORT_SECURITY);
  secured.headers.set("Referrer-Policy", REFERRER_POLICY);
  secured.headers.set("Permissions-Policy", renderPermissionsPolicy());
  return secured;
}
