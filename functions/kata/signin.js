// GET /kata/signin  The sign-in page. With ?t=..., the page an emailed link opens.
import { html, redirect } from "../../server/kata/core.js";
import { signInPage, confirmPage } from "../../server/kata/pages.js";

export async function onRequestGet({ request, env, data }) {
  const url = new URL(request.url);
  const token = url.searchParams.get("t");
  if (token) return html(confirmPage(token));
  if (data.session) return redirect("/kata/");
  return html(signInPage({ siteKey: env.TURNSTILE_SITE_KEY || "", notice: url.searchParams.get("e") || "" }));
}
