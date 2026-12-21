// GET /kata/admin  Where the administrator approves, declines and revokes members.
// The gate has already checked that someone is signed in; this checks that they are an administrator.
import { html } from "../../server/kata/core.js";
import { adminPage, messagePage } from "../../server/kata/pages.js";

export async function onRequestGet({ data }) {
  if (!data.session.admin) return html(messagePage("Members", "This page is for the dojo's administrator."), 403);
  return html(adminPage());
}
