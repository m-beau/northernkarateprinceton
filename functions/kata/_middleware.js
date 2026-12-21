// The gate in front of the members space. Every request under /kata/ passes through here, including
// the pages, images, guide books and data files, so nothing is served to someone who isn't signed in.
import { getSession, json, redirect } from "../../server/kata/core.js";

// The only addresses a signed-out visitor may use: the sign-in page and the two calls it makes.
const OPEN = new Set(["/kata/signin", "/kata/api/request", "/kata/api/verify"]);

export async function onRequest(context) {
  const { request, env, next, data } = context;
  const path = new URL(request.url).pathname.replace(/\/+$/, "");

  if (!env.DB) return new Response("The members space isn't set up yet.", { status: 503, headers: { "Cache-Control": "no-store" } });

  const session = await getSession(env, request);
  data.session = session;

  let res;
  if (session || OPEN.has(path)) {
    res = await next();
  } else if (path.startsWith("/kata/api/")) {
    res = json({ error: "signed_out" }, 401);
  } else if (request.method === "GET" && (request.headers.get("Sec-Fetch-Dest") === "document" || (request.headers.get("Accept") || "").includes("text/html"))) {
    res = redirect("/kata/signin");
  } else {
    res = new Response("Please sign in.", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  res = new Response(res.body, res); // a copy whose headers can be changed
  res.headers.set("X-Robots-Tag", "noindex");
  if (session) {
    // Members' browsers may keep pictures for a day. Everything else is checked with the server each time,
    // and nothing is ever kept by a shared cache.
    const type = res.headers.get("Content-Type") || "";
    if (!/no-store/.test(res.headers.get("Cache-Control") || "")) {
      res.headers.set("Cache-Control", type.startsWith("image/") ? "private, max-age=86400" : "private, no-cache");
    }
    if (session.setCookie) res.headers.append("Set-Cookie", session.setCookie);
  }
  return res;
}
