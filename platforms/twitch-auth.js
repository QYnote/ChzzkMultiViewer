// ── 트위치 로그인 ──
// 확인 코드를 받아 트위치 화면에서 허용받는 방식(Device Code Grant Flow)으로 토큰을 받고, 보관하고, 갱신한다.
// 비밀 키는 쓰지 않는다. 토큰을 읽고 쓰는 곳은 배경 작업뿐이고, 화면에는 로그인 상태와 계정 이름만 준다.
//
// ⚠️ 토큰과 확인 코드를 console에 남기거나 메시지로 돌려주지 않는다.

const ID_URL  = 'https://id.twitch.tv/oauth2';
const API_URL = 'https://api.twitch.tv/helix';
const SCOPE   = 'user:read:follows';

const LOGIN_KEY   = 'twitchLogin';     // chrome.storage.local — 암호로 바꾼 토큰과 계정
const PENDING_KEY = 'twitchPending';   // chrome.storage.session — 허용을 기다리는 확인 코드

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// 로그인하지 않았거나 풀린 상태에서 조회하면 던진다. 인터넷 끊김 등 다른 실패와 구별하기 위해서다.
export class TwitchLoggedOutError extends Error {}

// ── 앱 등록 번호 ── 저장소에 올리지 않는 파일이라 없을 수 있다. 없으면 null이다
let clientId = null;
async function getClientId() {
  if (clientId) return clientId;
  try {
    const response = await fetch(chrome.runtime.getURL('resources/official/twitch_client.json'));
    clientId = (await response.json()).clientId || null;
  } catch {}
  return clientId;
}

function postId(path, params) {
  return fetch(`${ID_URL}/${path}`, { method: 'POST', body: new URLSearchParams(params) });
}

// ── 암호로 바꾸는 열쇠 ──
// 밖으로 꺼낼 수 없는 열쇠라 chrome.storage에는 담을 수 없고, 열쇠째 담을 수 있는 IndexedDB에 둔다.
function openKeyStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('twitch-key', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('key');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function useKeyStore(mode, run) {
  const db = await openKeyStore();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('key', mode);
      const request = run(tx.objectStore('key'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const readKey = () => useKeyStore('readonly', store => store.get('main'));

async function getOrCreateKey() {
  const saved = await readKey();
  if (saved) return saved;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await useKeyStore('readwrite', store => store.put(key, 'main'));
  return key;
}

const toBase64   = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = (text) => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// ── 로그인 정보 읽고 쓰기 ──
// login = { accessToken, refreshToken, userId, name }. 로그인하지 않았으면 null이다.
let loginRead = null;   // 저장소에서 읽는 일은 배경 작업이 깨어날 때마다 한 번만 한다
let login = null;

function getLogin() {
  loginRead ??= readSavedLogin().then(saved => { login = saved; });
  return loginRead.then(() => login);
}

async function readSavedLogin() {
  const saved = (await chrome.storage.local.get(LOGIN_KEY))[LOGIN_KEY];
  if (!saved) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(saved.iv) }, await readKey(), fromBase64(saved.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    // 열쇠가 없어졌거나 값이 깨졌다. 다시 쓸 수 없으므로 지운다
    await chrome.storage.local.remove(LOGIN_KEY);
    return null;
  }
}

async function saveLogin(next) {
  await getLogin();
  login = next;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, await getOrCreateKey(), new TextEncoder().encode(JSON.stringify(next)));
  if (login !== next) return;   // 암호로 바꾸는 사이에 로그아웃했다
  await chrome.storage.local.set({ [LOGIN_KEY]: { iv: toBase64(iv), data: toBase64(data) } });
}

async function clearLogin() {
  await getLogin();
  login = null;
  await chrome.storage.local.remove(LOGIN_KEY);
}

// ── 토큰 갱신 ──
// 갱신용 토큰은 한 번만 쓸 수 있다. 여러 조회가 함께 실패해도 갱신은 한 번만 하고 그 결과를 나눠 쓴다.
let refreshing = null;

function refreshLogin(old) {
  if (login !== old) return Promise.resolve(login);   // 다른 조회가 이미 갱신했거나 로그아웃했다
  refreshing ??= requestRefresh(old).finally(() => { refreshing = null; });
  return refreshing;
}

async function requestRefresh(old) {
  const response = await postId('token', {
    client_id: await getClientId(), grant_type: 'refresh_token', refresh_token: old.refreshToken
  });
  if (response.status === 400 || response.status === 401) {
    if (login === old) await clearLogin();
    return login;
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const token = await response.json();
  if (login !== old) {   // 갱신하는 사이에 로그아웃했다
    revoke(token.access_token);
    return login;
  }
  await saveLogin({ ...old, accessToken: token.access_token, refreshToken: token.refresh_token });
  return login;
}

async function revoke(accessToken) {
  try {
    await postId('revoke', { client_id: await getClientId(), token: accessToken });
  } catch {}   // 알리지 못해도 기기에서는 이미 지웠다
}

// ── 토큰을 실어 요청 ── 토큰이 다 됐으면 갱신해 한 번 더 부른다
async function requestWithToken(send) {
  let current = await getLogin();
  if (!current) throw new TwitchLoggedOutError();
  let response = await send(current);
  if (response.status === 401) {
    current = await refreshLogin(current);
    if (!current) throw new TwitchLoggedOutError();
    response = await send(current);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// query는 [이름, 값] 목록이다. 같은 이름을 여러 번 넣을 수 있다
export async function twitchGet(path, query) {
  const id = await getClientId();
  return requestWithToken(({ accessToken }) => fetch(`${API_URL}/${path}?${new URLSearchParams(query)}`, {
    headers: { 'Authorization': `Bearer ${accessToken}`, 'Client-Id': id }
  }));
}

export async function getTwitchUserId() {
  return (await getLogin())?.userId ?? null;
}

// ── 1시간마다의 유효 확인 ── 트위치가 요구한다. 배경 작업이 시각에 맞춰 부른다
const fetchValidate = (accessToken) => fetch(`${ID_URL}/validate`, { headers: { 'Authorization': `OAuth ${accessToken}` } });

export async function checkTwitchLogin() {
  try {
    await requestWithToken(({ accessToken }) => fetchValidate(accessToken));
  } catch {}   // 로그인이 풀렸으면 이미 지웠고, 인터넷이 끊긴 것이면 로그인을 그대로 둔다
}

// ── 로그인 상태 ── 화면에 보여 줄 것만 담는다
export async function getTwitchLoginState() {
  if (!await getClientId()) return { state: 'unavailable' };
  const current = await getLogin();
  if (current) return { state: 'in', name: current.name };
  const pending = await getPending();
  if (pending) return { state: 'waiting', userCode: pending.userCode };
  return { state: 'out' };
}

async function getPending() {
  const pending = (await chrome.storage.session.get(PENDING_KEY))[PENDING_KEY];
  if (!pending) return null;
  if (Date.now() < pending.expiresAt) return pending;
  await chrome.storage.session.remove(PENDING_KEY);
  return null;
}

// ── 로그인 시작 ──
export async function startTwitchLogin() {
  const response = await postId('device', { client_id: await getClientId(), scopes: SCOPE });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const device = await response.json();

  await chrome.storage.session.set({ [PENDING_KEY]: {
    deviceCode: device.device_code,
    userCode:   device.user_code,
    url:        device.verification_uri,
    interval:   device.interval,
    expiresAt:  Date.now() + device.expires_in * 1000
  } });
  waitForApproval();
  await reopenTwitchLogin();
}

export async function reopenTwitchLogin() {
  const pending = await getPending();
  if (pending) await chrome.tabs.create({ url: pending.url });
}

export async function cancelTwitchLogin() {
  await chrome.storage.session.remove(PENDING_KEY);
}

// ── 허용을 기다리기 ──
// 팝업은 트위치 화면을 여는 순간 닫히므로 배경 작업이 기다린다. 기다리는 동안 저장소를 계속 읽어
// 브라우저가 배경 작업을 끄지 않게 한다. 그래도 꺼지면 다시 깨어날 때 이어서 기다린다.
let waiting = false;

export async function waitForApproval() {
  if (waiting) return;
  waiting = true;
  try {
    let pending;
    while ((pending = await getPending())) {
      await sleep(pending.interval * 1000);
      await tryFinishLogin(pending);
    }
  } finally {
    waiting = false;
  }
}

const isStillPending = async (pending) => (await getPending())?.deviceCode === pending.deviceCode;

async function tryFinishLogin(pending) {
  if (!await isStillPending(pending)) return;

  let token, account;
  try {
    const response = await postId('token', {
      client_id: await getClientId(), scopes: SCOPE, device_code: pending.deviceCode,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
    });
    if (response.status >= 500) return;
    token = await response.json();
    if (!response.ok) {
      // 아직 허용하지 않은 것이 아니면 이 확인 코드는 더 쓸 수 없다
      if (token.message !== 'authorization_pending' && await isStillPending(pending)) await cancelTwitchLogin();
      return;
    }
  } catch {
    return;   // 인터넷이 잠깐 끊긴 것이다. 다음 차례에 다시 묻는다
  }

  // 토큰은 이 확인 코드로 다시 받을 수 없으므로, 계정을 알아낼 때까지 놓지 않는다
  while (!account && await isStillPending(pending)) {
    try {
      const response = await fetchValidate(token.access_token);
      if (response.ok) account = await response.json();
      else if (response.status === 401) return cancelTwitchLogin();
    } catch {}
    if (!account) await sleep(pending.interval * 1000);
  }

  if (!await isStillPending(pending)) {   // 그 사이에 취소했다
    revoke(token.access_token);
    return;
  }
  await saveLogin({
    accessToken: token.access_token, refreshToken: token.refresh_token,
    userId: account.user_id, name: account.login
  });
  await chrome.storage.session.remove(PENDING_KEY);
}

// ── 로그아웃 ──
export async function logoutTwitch() {
  const current = await getLogin();
  await clearLogin();
  if (current) await revoke(current.accessToken);
}
