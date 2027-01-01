/* Google 登入：整頁跳轉拿 ID token，交給伺服器驗。只要求 openid，不拿姓名與信箱 */
const GOING = 'sn.going';
export async function signIn(id) {
  const r = await fetch('/api/google/start', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' }); if (!r.ok) throw new Error('server'); const { nonce } = await r.json(), state = crypto.randomUUID(); sessionStorage.setItem(GOING, JSON.stringify({ state, t: Date.now() }));
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({ client_id: id, redirect_uri: location.origin+'/', response_type: 'id_token', scope: 'openid', nonce, state, prompt: 'select_account' })); await new Promise(() => {});
}
/* 從 Google 回來：網址井號後面帶著 token，用完立刻從網址清掉。回傳要給玩家看的錯誤，沒事就是空字串 */
export async function signedIn() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!q.has('state') || !q.has('id_token') && !q.has('error')) return ''; history.replaceState(null, '', location.pathname+location.search); let m = null; try { m = JSON.parse(sessionStorage.getItem(GOING)); } catch { } sessionStorage.removeItem(GOING);
  const bad = 'Google sign-in did not go through. Try again.'; if (q.get('error') === 'access_denied') return ''; if (!m || m.state !== q.get('state') || !(Date.now()-m.t < 6e5) || !q.has('id_token')) return bad;
  try { const r = await fetch('/api/google', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: q.get('id_token') }) }); return r.ok ? '' : bad; } catch { return bad; }
}
