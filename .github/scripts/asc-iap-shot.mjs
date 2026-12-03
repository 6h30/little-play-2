// Uploads the App Store screenshots and the in-app purchase review screenshots through the
// App Store Connect API. Run by the "ASC upload screenshots" workflow (uses the repo secrets).
import crypto from 'node:crypto';
import fs from 'node:fs';

const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH, APP_ID } = process.env;
const IAP_IDS = (process.env.IAP_IDS || '').split(',').filter(Boolean);
const KEY = fs.readFileSync(ASC_KEY_PATH, 'utf8');
const b64u = b => Buffer.from(b).toString('base64url');
let token = '', tokenAt = 0;
function jwt() {
  if (Date.now() - tokenAt < 600000 && token) return token;
  const head = b64u(JSON.stringify({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64u(JSON.stringify({ iss: ASC_ISSUER_ID, iat: now, exp: now + 1000, aud: 'appstoreconnect-v1' }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + body), { key: KEY, dsaEncoding: 'ieee-p1363' });
  token = head + '.' + body + '.' + b64u(sig); tokenAt = Date.now(); return token;
}
async function api(method, path, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + path, {
    method, headers: { Authorization: 'Bearer ' + jwt(), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text(); let j = null; try { j = text ? JSON.parse(text) : null; } catch { }
  if (!r.ok) { const e = new Error(`${method} ${path} -> ${r.status} ${text.slice(0, 400)}`); e.status = r.status; throw e; }
  return j;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function uploadAsset(createPath, createBody, buf, fileName, patchPath) {
  const created = await api('POST', createPath, createBody(fileName, buf.length));
  const id = created.data.id;
  for (const op of created.data.attributes.uploadOperations) {
    const headers = {}; for (const h of op.requestHeaders) headers[h.name] = h.value;
    const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!r.ok) throw new Error('chunk upload failed ' + r.status);
  }
  const md5 = crypto.createHash('md5').update(buf).digest('hex');
  await api('PATCH', patchPath(id), { data: { type: patchPath.type, id, attributes: { uploaded: true, sourceFileChecksum: md5 } } });
  return id;
}
async function waitState(getPath) {
  for (let i = 0; i < 40; i++) {
    const j = await api('GET', getPath); const s = j.data.attributes.assetDeliveryState;
    if (s && (s.state === 'COMPLETE' || s.state === 'FAILED')) return s;
    await sleep(3000);
  }
  return { state: 'TIMEOUT' };
}

// ---- main: attach the review screenshot to the app's in-app purchase ----
const { PRODUCT_ID, SHOT } = process.env;
const list = await api('GET', `/v1/apps/${process.env.APP_ID}/inAppPurchasesV2?filter[productId]=${encodeURIComponent(PRODUCT_ID)}`);
const iap = list.data[0]; if (!iap) throw new Error('in-app purchase not found: ' + PRODUCT_ID);
console.log('IAP', iap.id, iap.attributes.productId, iap.attributes.state);
const cur = await api('GET', `/v2/inAppPurchases/${iap.id}/appStoreReviewScreenshot`).catch(() => null);
if (cur && cur.data) { console.log('already has a review screenshot'); process.exit(0); }
const buf = fs.readFileSync(SHOT);
const mk = (fileName, size) => ({ data: { type: 'inAppPurchaseAppStoreReviewScreenshots', attributes: { fileName, fileSize: size }, relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } } } });
const patch = id => `/v1/inAppPurchaseAppStoreReviewScreenshots/${id}`; patch.type = 'inAppPurchaseAppStoreReviewScreenshots';
const id = await uploadAsset('/v1/inAppPurchaseAppStoreReviewScreenshots', mk, buf, 'unlock.png', patch);
const st = await waitState(`/v1/inAppPurchaseAppStoreReviewScreenshots/${id}`);
console.log('screenshot', st.state, JSON.stringify(st.errors || []).slice(0, 200));
if (st.state !== 'COMPLETE') process.exit(1);
