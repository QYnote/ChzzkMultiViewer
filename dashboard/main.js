// ── 대시보드 시작 ──
// dashboard.html이 직접 읽는 유일한 파일이다. 나머지 파일은 여기서부터 가져다 쓴다.
// 방송 화면의 소식, 팝업의 알림, 설정 변경을 받아 알맞은 곳에 넘기기만 한다.
// 판정은 각 값의 주인이 한다.

import { findChannelBoxByWindow, forEachChannelBox } from './cell-boxes.js';
import { createManualWideNotice } from './notices.js';
import { applyAutoSync, applyProfileDisplay, handleLatencyReport, handleStoppedReport } from './control.js';
import { loadDashboard, reloadIfChannelsChanged, updateTwitchProfiles } from './player.js';
import { initLayoutResize } from './layout-view.js';
import { initEmptyCells } from './empty-cell.js';
import { initChatPanel, setStreamPlaying } from './chat-panel.js';
import { markPageOpened } from './block-check.js';
import { initTwitchPlayers, handleTwitchMessage } from './twitch-player.js';
import { TWITCH_PLAYER_ORIGIN } from '../platforms/twitch.js';
import { resolveLanguage, setLanguage, applyI18n } from '../shared/i18n.js';
import { channelKey } from '../shared/channel.js';

// ── 설정 변경 감지 (팝업에서 바꾸면 새로고침 없이 반영) ──
chrome.storage.onChanged.addListener((changes) => {
  if (changes.systemSettings) {
    const settings = changes.systemSettings.newValue
      || { isAutoSync: true, limitSeconds: 10, profileDisplay: 'hover-name' };
    // 우리 글자만 그 자리에서 옮긴다. 방송 칸은 다시 읽지 않는다
    setLanguage(resolveLanguage(settings.language));
    applyI18n();
    applyAutoSync(settings);
    applyProfileDisplay(settings);
  }

  // 토큰만 바뀐 것은 거른다. 로그인하거나 로그아웃했을 때만 프로필 사진이 달라진다
  const login = changes.twitchLogin;
  if (login && !login.oldValue !== !login.newValue) updateTwitchProfiles();
});

// ── 방송 화면이 보내오는 소식 ──
window.addEventListener('message', (e) => {
  const data = e.data;
  if (e.origin === TWITCH_PLAYER_ORIGIN) {
    const twitchBox = findChannelBoxByWindow(e.source);
    if (twitchBox) handleTwitchMessage(twitchBox, data);
    return;
  }
  if (!data?.type) return;

  const box = findChannelBoxByWindow(e.source);
  if (!box) return;

  if (data.type === 'chzzk-mv-page-open') {
    markPageOpened(box);
    setStreamPlaying(box, false);
    return;
  }

  if (data.type === 'chzzk-mv-wide-done') {
    box.querySelector('.init-notice')?.remove();
    if (data.success === false) {
      box.appendChild(createManualWideNotice(() => box.querySelector('.btn-cell-refresh')?.click()));
    }
    return;
  }

  if (data.type === 'chzzk-mv-ad') {
    if (box._iframe) box._iframe._isAd = data.isAd;
    return;
  }

  if (data.type === 'chzzk-mv-stopped') {
    handleStoppedReport(box);
    return;
  }

  if (data.type === 'chzzk-mv-latency') {
    handleLatencyReport(box, data.v);
    setStreamPlaying(box, true);   // 딜레이는 재생이 시작된 뒤부터 온다
    return;
  }
});

// ── 팝업이 알려 오는 시청 목록 변경 ──
chrome.runtime.onMessage.addListener((message) => {
  if (message.action !== 'checkReload') return;
  reloadIfChannelsChanged((message.currentViewList || []).map(channelKey));
});

document.addEventListener('DOMContentLoaded', () => {
  initEmptyCells();
  initChatPanel();
  initTwitchPlayers();
  loadDashboard();
  initLayoutResize();
});

// 다른 탭에 있다가 돌아오면 신호가 끊긴 것으로 오해하지 않도록 기준 시각을 되돌린다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    forEachChannelBox(box => { box._lastLatencyTime = Date.now(); });
  }
});
