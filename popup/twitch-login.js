// ── 트위치 로그인 화면 ──
// 로그인 상태에 맞는 안내와 버튼을 보여 준다. 로그인 자체와 토큰은 배경 작업이 맡고, 여기서는 상태만 받는다.

import { showToast } from './ui.js';
import { t, setText } from '../shared/i18n.js';

const stateEls    = document.querySelectorAll('[data-twitch-state]');
const waitingText = document.getElementById('twitch-waiting-text');
const accountName = document.getElementById('twitch-account-name');

let shownState = null;

function send(action, callback = () => {}) {
  chrome.runtime.sendMessage({ action }, (response) => {
    callback(chrome.runtime.lastError ? null : response);
  });
}

// onChange는 로그인이나 로그아웃으로 상태가 바뀌었을 때만 부른다
function showState(onChange) {
  send('getTwitchLogin', (response) => {
    if (!response?.success) return;
    const { state, userCode, name } = response;

    stateEls.forEach(el => { el.style.display = el.dataset.twitchState === state ? '' : 'none'; });
    if (state === 'waiting') setText(waitingText, 'popup.twitchWaiting', { code: userCode });
    if (state === 'in') setText(accountName, 'popup.twitchAccount', { name });

    const wasIn = shownState === 'in';
    if (shownState !== null && wasIn !== (state === 'in')) onChange();
    shownState = state;
  });
}

// deps.onLoginChange — 로그인 여부가 바뀜, deps.onLogout — 사용자가 로그아웃을 누름
export function initTwitchLogin(deps) {
  const bind = (id, run) => document.getElementById(id).addEventListener('click', (e) => {
    e.preventDefault();
    run();
  });

  bind('btn-twitch-login', () => send('startTwitchLogin', (response) => {
    if (!response?.success) showToast(t('popup.twitchLoginFailed'), 'error');
  }));
  bind('btn-twitch-reopen', () => send('reopenTwitchLogin'));
  bind('btn-twitch-cancel', () => send('cancelTwitchLogin'));
  bind('link-twitch-logout', () => {
    deps.onLogout();
    send('logoutTwitch');
  });

  // 허용은 트위치 화면에서 하므로 팝업이 열린 채 상태가 바뀔 수 있다
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.twitchLogin || changes.twitchPending) showState(deps.onLoginChange);
  });
  showState(deps.onLoginChange);
}
