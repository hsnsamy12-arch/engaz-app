// Real-JWT marketplace isolation tests. Run ONLY against a disposable Supabase project.
// Required env: SUPABASE_URL, SUPABASE_ANON_KEY, CUSTOMER_A_JWT,
// CUSTOMER_B_JWT, DEPUTY_JWT, PRIMARY_OWNER_JWT.
// This test intentionally leaves audit records and uploaded probe objects behind.
import assert from "node:assert/strict";

const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const anonKey = process.env.SUPABASE_ANON_KEY || "";
const tokens = {
  a: process.env.CUSTOMER_A_JWT,
  b: process.env.CUSTOMER_B_JWT,
  deputy: process.env.DEPUTY_JWT,
  owner: process.env.PRIMARY_OWNER_JWT,
};
for (const [key, value] of Object.entries({url, anonKey, ...tokens})) {
  assert.ok(value, `Missing required test environment value: ${key}`);
}
const headers = (token, extra = {}) => ({
  apikey: anonKey,
  Authorization: `Bearer ${token || anonKey}`,
  ...extra,
});
async function api(path, token, init = {}) {
  const response = await fetch(`${url}${path}`, {
    ...init,
    headers: headers(token, init.headers || {}),
  });
  const raw = await response.text();
  let data = raw;
  try { data = raw ? JSON.parse(raw) : null; } catch {}
  return {response, data};
}
function passed(name) { console.log(`PASS ${name}`); }

const listingPayload = {
  listing_type: "vehicle",
  title: "Security isolation fixture",
  city: "الدامر",
  price_text: "test",
  details: "Disposable automated security test record",
  vehicle_make: "Test",
  vehicle_model: "Isolation",
  vehicle_year: 2020,
  vehicle_type: "صالون",
  transmission: "يدوي",
  created_by: null,
  status: "pending_review",
};
async function createListing(token) {
  const user = await api("/auth/v1/user", token);
  assert.equal(user.response.ok, true, "JWT must resolve to a Supabase user");
  const payload = {...listingPayload, created_by: user.data.id};
  const result = await api("/rest/v1/marketplace_listings?select=id,status,created_by", token, {
    method: "POST",
    headers: {"Content-Type":"application/json", Prefer:"return=representation"},
    body: JSON.stringify(payload),
  });
  assert.equal(result.response.ok, true, `Could not create fixture listing: ${JSON.stringify(result.data)}`);
  assert.ok(result.data?.[0]?.id, "Fixture listing ID missing");
  return result.data[0];
}

const aListing = await createListing(tokens.a);
const contact = await api("/rest/v1/marketplace_listing_contacts", tokens.a, {
  method: "POST",
  headers: {"Content-Type":"application/json", Prefer:"return=minimal"},
  body: JSON.stringify({
    listing_id: aListing.id,
    contact_text: "private-test-contact",
    created_by: aListing.created_by,
  }),
});
assert.equal(contact.response.ok, true, `Customer A could not store private contact: ${JSON.stringify(contact.data)}`);
passed("customer A creates a pending listing and private contact");
const bListing = await createListing(tokens.b);

const aListingRead = await api(`/rest/v1/marketplace_listings?id=eq.${bListing.id}&select=id`, tokens.a);
assert.equal(aListingRead.response.ok, true);
assert.equal(aListingRead.data.length, 0, "Customer A must not read B's pending listing");
passed("customer A cannot read customer B's pending listing");

const bListingRead = await api(`/rest/v1/marketplace_listings?id=eq.${aListing.id}&select=id`, tokens.b);
assert.equal(bListingRead.response.ok, true);
assert.equal(bListingRead.data.length, 0, "Customer B must not read A's pending listing");
passed("customer B cannot read customer A's pending listing");

const anonListingRead = await api(`/rest/v1/marketplace_listings?id=eq.${aListing.id}&select=id`, null);
assert.equal(anonListingRead.response.ok, true);
assert.equal(anonListingRead.data.length, 0, "Anonymous users must not read pending listings");
passed("anonymous visitor cannot read pending listings");

const bContactRead = await api(`/rest/v1/marketplace_listing_contacts?listing_id=eq.${aListing.id}&select=listing_id,contact_text`, tokens.b);
assert.equal(bContactRead.response.ok, true);
assert.equal(bContactRead.data.length, 0, "Customer B must not read A's private contact");
passed("customer B cannot read customer A's private contact");
const anonContactRead = await api(`/rest/v1/marketplace_listing_contacts?listing_id=eq.${aListing.id}&select=listing_id`, null);
assert.equal(anonContactRead.response.ok, true);
assert.equal(anonContactRead.data.length, 0, "Anonymous users must not read private contacts");
passed("anonymous visitor cannot read private contact details");

const ownerRead = await api(`/rest/v1/marketplace_listings?id=eq.${aListing.id}&select=id`, tokens.owner);
assert.equal(ownerRead.response.ok, true);
assert.equal(ownerRead.data.length, 1, "Primary owner must be able to review private listings");
passed("primary owner can review private listings");

const deputyRead = await api(`/rest/v1/marketplace_listings?id=eq.${aListing.id}&select=id`, tokens.deputy);
assert.equal(deputyRead.response.ok, true);
assert.equal(deputyRead.data.length, 1, "Deputy moderator must be able to review listings");
passed("deputy can review listings under delegated moderation scope");

async function rpc(name, token) {
  const result = await api(`/rest/v1/rpc/${name}`, token, {
    method:"POST", headers:{"Content-Type":"application/json"}, body:"{}",
  });
  assert.equal(result.response.ok, true, `RPC ${name} failed: ${JSON.stringify(result.data)}`);
  return result.data;
}
assert.equal(await rpc("is_engaz_primary_owner", tokens.owner), true);
assert.equal(await rpc("is_engaz_primary_owner", tokens.deputy), false);
assert.equal(await rpc("is_engaz_marketplace_moderator", tokens.deputy), true);
assert.equal(await rpc("is_engaz_marketplace_moderator", tokens.a), false);
passed("owner identity is distinct from deputy and customer roles");

const deputyUser = await api("/auth/v1/user", tokens.deputy);
const deputyRegistryWrite = await api("/rest/v1/engaz_primary_owner_registry?singleton=eq.true", tokens.deputy, {
  method:"PATCH",
  headers:{"Content-Type":"application/json", Prefer:"return=representation"},
  body:JSON.stringify({owner_user_id:deputyUser.data.id}),
});
assert.ok(!deputyRegistryWrite.response.ok || (Array.isArray(deputyRegistryWrite.data) && deputyRegistryWrite.data.length === 0),
  "Deputy must not alter the primary-owner registry");
passed("deputy cannot change primary-owner identity");

const deputyEdit = await api(`/rest/v1/marketplace_listings?id=eq.${aListing.id}`, tokens.deputy, {
  method:"PATCH",
  headers:{"Content-Type":"application/json", Prefer:"return=representation"},
  body:JSON.stringify({title:"Unauthorized deputy content edit"}),
});
assert.ok(!deputyEdit.response.ok || (Array.isArray(deputyEdit.data) && deputyEdit.data.length === 0),
  "Deputy must not rewrite listing content");
passed("deputy cannot edit listing content or ownership");

const customerPublish = await api(`/rest/v1/marketplace_listings?id=eq.${aListing.id}`, tokens.a, {
  method:"PATCH",
  headers:{"Content-Type":"application/json", Prefer:"return=representation"},
  body:JSON.stringify({status:"published"}),
});
assert.ok(!customerPublish.response.ok || (Array.isArray(customerPublish.data) && customerPublish.data.length === 0),
  "Customer must not approve or publish own listing");
passed("customer cannot approve or publish own listing");

const mediaPath = `${aListing.id}/security-isolation-probe.png`;
const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pS8AAAAASUVORK5CYII=",
  "base64"
);
const upload = await api(`/storage/v1/object/engaz-marketplace-media/${mediaPath}`, tokens.a, {
  method:"POST",
  headers:{"Content-Type":"image/png", "x-upsert":"false"},
  body:onePixelPng,
});
assert.ok(upload.response.ok, `Probe upload failed: ${JSON.stringify(upload.data)}`);
const deletion = await api(`/storage/v1/object/engaz-marketplace-media/${mediaPath}`, tokens.a, {
  method:"DELETE",
});
assert.equal(deletion.response.ok, false, "Hard deletion of marketplace media must be denied");
passed("authenticated customer cannot hard-delete marketplace Storage objects");

console.log("PASS all marketplace JWT isolation tests. Test fixtures remain in the disposable project by design.");
