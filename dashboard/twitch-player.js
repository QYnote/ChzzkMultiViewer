// ── 트위치 칸 ──
//
// 트위치 재생기가 보내는 신호를 받아 딜레이를 보여 주고, 멈춘 칸을 이어서 재생시키고,
// 재생할 수 없는 까닭을 알린다. 트위치 칸마다의 상태(box._twitch)의 주인이다.
//
// 재생기는 자기가 조금이라도 가려지거나, 줄여 그려지거나, 탭이 보이지 않으면 스스로 멈추고
// 다시 보여도 이어지지 않는다. 그래서 칸 위에는 아무것도 띄우지 않고, 우리 화면이 잠깐
// 가렸거나 탭을 떠났던 칸은 다시 보인 뒤에 재생을 시킨다.
//
// ⚠️ 신호 이름과 지시 번호는 트위치 문서에 없다. 트위치가 나눠 주는 재생기 코드가 쓰는 것이라
//    예고 없이 바뀔 수 있다. 딜레이나 이어서 재생이 멈추면 여기부터 확인한다.

import { forEachChannelBox } from './cell-boxes.js';
import { buildIframeSrc } from './frame.js';
import { getAutoSyncLimit } from './control.js';
import { isDraggingCell } from './layout-drag.js';
import { isBlockNoticeOpen, showPermissionNotice } from './block-check.js';
import { TWITCH_PLAYER_ORIGIN } from '../platforms/twitch.js';
import { checkSiteAccess } from '../shared/site-access.js';
import { setText } from '../shared/i18n.js';

const NS_STATE = 'twitch-embed-player-proxy';   // 상태 신호와 지시
const NS_EVENT = 'twitch-embed';                // 재생 시작 · 멈춤 같은 사건
const CMD_PAUSE = 2;
const CMD_PLAY  = 3;

// 이보다 작으면 재생기가 재생하지 않는다
const MIN_PLAYER_W = 300;
const MIN_PLAYER_H = 150;

const TICK_MS          = 250;
const OPEN_WAIT_MS     = 10000;   // 이 안에 신호가 하나도 없으면 열지 못한 것으로 본다
const READY_WAIT_MS    = 15000;   // 신호는 오는데 이 안에 준비되지 않으면 없는 채널로 본다
const NO_SIGNAL_MS     = 10000;   // 오던 신호가 이만큼 없으면 다시 읽는다
const COVER_MEMORY_MS  = 2000;    // 재생기는 가려진 것을 늦게 알아챈다. 이 안의 멈춤은 가려서 멈춘 것이다
const RESUME_WAIT_MS   = 1200;    // 다시 보이고 1초가 안 된 재생기는 재생 지시를 듣지 않는다
const RESUME_RETRY_MS  = 3000;
const SYNC_COOLDOWN_MS = 15000;   // 같은 칸을 연달아 따라잡지 않는 간격
const SYNC_SETTLE_MS   = 6000;    // 따라잡은 결과를 재기까지 기다리는 시간
const SYNC_MIN_GAIN    = 3;       // 따라잡아서 이만큼(초)도 줄지 않으면 원래 딜레이가 긴 방송이다

// ── 상태 ──
// pause: 'cover' 가려지거나 탭을 떠나 멈춤 · 'user' 사용자가 멈춤 · 'error' 끊겨서 멈춤 · null 멈추지 않음
function resetState(box) {
  const now = Date.now();
  box._twitch = {
    loadedAt: now, heardAt: 0, ready: false, playback: null, pause: null,
    coveredAt: now, playSentAt: 0,
    latency: null, syncedAt: 0, syncedFrom: null, floor: null
  };
}

export function initTwitchBox(box) {
  resetState(box);
}

export function reloadTwitchBox(box) {
  resetState(box);
  setLatencyLabel(box, null);
  showNotice(box, null);
  box._iframe.src = buildIframeSrc(box._iframe);
}

function send(box, eventName) {
  box._iframe.contentWindow?.postMessage({ eventName, params: null, namespace: NS_STATE }, TWITCH_PLAYER_ORIGIN);
}

// ── 재생기를 가리는 것이 있는지 ──
function isTooSmall(box) {
  return box._iframe.clientWidth < MIN_PLAYER_W || box._iframe.clientHeight < MIN_PLAYER_H;
}

function isCovered(box) {
  const full = document.fullscreenElement;   // 다른 칸이 전체 화면이면 나머지는 모두 가려진다
  return document.hidden || isDraggingCell() || isBlockNoticeOpen()
    || (!!full && full !== box._iframe) || isTooSmall(box);
}

// ── 재생기가 보내오는 신호 ──
export function handleTwitchMessage(box, data) {
  const st = box._twitch;
  if (!st || (data?.namespace !== NS_STATE && data?.namespace !== NS_EVENT)) return;
  st.heardAt = Date.now();

  if (data.namespace === NS_STATE) {
    if (data.eventName === 'UPDATE_STATE') handleState(box, data.params);
    return;
  }

  if (data.eventName === 'ready')   st.ready = true;
  if (data.eventName === 'playing') st.pause = null;
  if (data.eventName === 'error')   st.pause = 'error';
  if (data.eventName === 'pause') {
    const covered = isCovered(box) || Date.now() - st.coveredAt < COVER_MEMORY_MS;
    const syncing = Date.now() - st.syncedAt < COVER_MEMORY_MS;
    // 영상을 받지 못해 멈춘 것은 사용자가 멈춘 것이 아니다. 오류 신호는 몇 초 뒤에 오거나 오지 않는다
    if (covered || syncing) st.pause = 'cover';
    else st.pause = st.playback === 'Buffering' ? 'error' : 'user';
  }
}

function handleState(box, params) {
  const st = box._twitch;
  const sec = params?.stats?.videoStats?.hlsLatencyBroadcaster;
  st.playback = params?.playback;
  if (st.playback !== 'Playing' || !(sec > 0)) return;

  // 값이 새로 들어올 때만 판정한다. 광고처럼 방송이 아닌 것이 나오는 동안의 값은 믿을 수 없다.
  if (sec === st.latency) return;
  st.latency = sec;

  setLatencyLabel(box, sec);
  catchUpIfLate(box, sec);
}

function setLatencyLabel(box, sec) {
  const label = box.querySelector('.cell-latency-label');
  if (sec !== null) {
    setText(label, 'dash.latency', { s: sec.toFixed(1) });
    return;
  }
  delete label.dataset.i18n;
  label.textContent = '';
}

// ── 따라잡기 ──
// 잠깐 멈췄다가 재생시키면 트위치가 스스로 방송 끝 쪽으로 옮긴다. 다시 읽지 않는다.
function catchUpIfLate(box, sec) {
  const st  = box._twitch;
  const now = Date.now();

  if (st.syncedFrom !== null) {
    if (now - st.syncedAt < SYNC_SETTLE_MS) return;
    st.floor = st.syncedFrom - sec <= SYNC_MIN_GAIN ? sec : null;
    st.syncedFrom = null;
  }

  const limit = getAutoSyncLimit();
  if (limit === null || sec < limit || now - st.syncedAt < SYNC_COOLDOWN_MS) return;
  if (st.floor !== null && sec <= st.floor + SYNC_MIN_GAIN) return;
  if (st.pause || isCovered(box)) return;

  st.syncedAt   = now;
  st.syncedFrom = sec;
  send(box, CMD_PAUSE);
  setTimeout(() => send(box, CMD_PLAY), 300);
}

// ── 주기 확인 ──
function tick(box) {
  const st = box._twitch;
  if (!st) return;
  const now = Date.now();

  if (isCovered(box)) st.coveredAt = now;
  if (document.hidden) return;

  showNotice(box, findNotice(box, now));

  // 재생기에 신호가 오던 중 끊겼으면 다시 읽는다
  if (st.ready && now - st.heardAt > NO_SIGNAL_MS && getAutoSyncLimit() !== null) {
    reloadTwitchBox(box);
    return;
  }

  // 이어서 재생. 사용자가 멈춘 칸은 건드리지 않는다
  if (now - st.coveredAt < RESUME_WAIT_MS) return;
  if (st.pause === 'cover' && now - st.playSentAt > RESUME_RETRY_MS) {
    st.playSentAt = now;
    send(box, CMD_PLAY);
  } else if (st.pause === 'error' && getAutoSyncLimit() !== null && now - st.playSentAt > SYNC_COOLDOWN_MS) {
    st.playSentAt = now;
    send(box, CMD_PLAY);
  }
}

// ── 재생할 수 없는 까닭 ──
function findNotice(box, now) {
  const st = box._twitch;
  if (isTooSmall(box)) return 'dash.twitchTooSmall';
  if (st.ready) return null;
  if (!st.heardAt) return now - st.loadedAt > OPEN_WAIT_MS ? 'dash.twitchNotOpened' : null;
  return now - st.loadedAt > READY_WAIT_MS ? 'dash.twitchNotFound' : null;
}

function showNotice(box, key) {
  const notice = box.querySelector('.cell-bar-notice');
  if (notice.dataset.i18n === key || (!key && notice.hidden)) return;

  notice.hidden = !key;
  if (!key) {
    delete notice.dataset.i18n;
    return;
  }
  setText(notice, key);
  if (key === 'dash.twitchNotOpened') {
    checkSiteAccess((granted) => { if (!granted) showPermissionNotice(); });
  }
}

// ── 시작 ──
export function initTwitchPlayers() {
  setInterval(() => forEachChannelBox(tick), TICK_MS);

  // 탭이 보이지 않는 동안은 확인이 느려지므로, 떠나고 돌아온 순간을 따로 적는다.
  // 기다리는 시간도 탭이 보이는 동안만 세도록 기준 시각을 되돌린다.
  const markCovered = () => {
    const now = Date.now();
    forEachChannelBox(({ _twitch: st }) => {
      if (!st) return;
      st.coveredAt = now;
      if (document.hidden) return;
      st.loadedAt = now;
      if (st.heardAt) st.heardAt = now;
    });
  };
  document.addEventListener('visibilitychange', markCovered);
  document.addEventListener('fullscreenchange', markCovered);
}
