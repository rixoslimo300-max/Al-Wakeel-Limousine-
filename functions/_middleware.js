// Pages' static _headers rules are not applied to responses handled by Pages
// Functions. This global middleware makes the same source-controlled security
// policy authoritative for both static assets and Function-served documents.
import {
  renderContentSecurityPolicy,
} from "../config/security-policy.mjs";

export async function onRequest({ next }) {
  const response = await next();
  const secured = new Response(response.body, response);
  secured.headers.set("Content-Security-Policy", renderContentSecurityPolicy());
  secured.headers.set("X-Frame-Options", "DENY");
  return secured;
}
