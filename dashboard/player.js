// ── 칸 불러오기 ──
// 시청 목록을 읽어 방송 칸을 만들고 닫는다. 생방송 여부를 확인한다.
// 불러온 채널 목록과 생방송 확인 주기의 주인이다.

import { stageEl, emptyNotice, streamerCountEl } from './dom.js';
import {
  setChannelBox, getChannelBox, deleteChannelBox, forEachChannelBox
} from './cell-boxes.js';
import { buildIframeSrc, createIframe } from './frame.js';
import { createInitNotice, createOfflineNotice } from './notices.js';
import { createCellOverlay, createTwitchBar } from './panel.js';
import { initTwitchBox, reloadTwitchBox } from './twitch-player.js';
import { syncLayoutWithList, closeLayoutChannel, hasSameLayoutChannels } from './layout-tree.js';
import {
  getLayoutTree, commitLayout, resetLayoutView, readLayoutTree, getStageRect
} from './layout-view.js';
import { updateAddEmptyButton } from './empty-cell.js';
import {
  readChatHidden, isChatHidden, setChatChannels, orderChatChannels, removeChatChannel, setStreamPlaying
} from './chat-panel.js';
import { applyAutoSync, applyProfileDisplay } from './control.js';
import { watchPageOpen } from './block-check.js';
import { resolveLanguage, setLanguage, applyI18n, setTitle } from '../shared/i18n.js';
import { channelPlatform, channelKey } from '../shared/channel.js';

let liveStatusTimer = null;
let loadedViewList  = [];   // 지금 대시보드에 불러온 채널의 열쇠들

// ── 생방송 여부 조회 ──
function checkLiveStatus(channelId, platform, callback) {
  chrome.runtime.sendMessage({ action: 'fetchChannelLiveStatus', channelId, platform: platform || 'chzzk' }, (response) => {
    if (chrome.runtime.lastError || !response?.success) { callback(null); return; }
    callback(response.openLive);
  });
}

// ── 채널 프로필 사진 조회 (칸을 만들 때 1회) ──
function fetchChannelImage(channelId, platform, callback) {
  chrome.runtime.sendMessage({ action: 'fetchChannelLiveStatus', channelId, platform: platform || 'chzzk' }, (response) => {
    if (chrome.runtime.lastError || !response?.success) { callback(null); return; }
    callback(response.channelImageUrl);
  });
}

// ── 프로필 사진 ──
// 칸 높이의 1/4, 원본 크기, 상한 중 가장 작은 값을 쓴다. 칸 크기가 바뀌면 다시 계산한다.
const PROFILE_MAX_PX = 64;

function createCellProfileImg(imageUrl, box) {
  const img = document.createElement('img');
  img.className = 'cell-profile-img';
  img.src = imageUrl;

  function resize() {
    const naturalSize = img.naturalHeight || Infinity;
    const targetSize = Math.min(box.clientHeight / 4, naturalSize, PROFILE_MAX_PX);
    img.style.width = targetSize + 'px';
    img.style.height = targetSize + 'px';
  }

  img.addEventListener('load', resize);
  new ResizeObserver(resize).observe(box);

  return img;
}

function updateOfflineNotice(box, channelId, iframe) {
  checkLiveStatus(channelId, iframe?.dataset.platform, (openLive) => {
    const isOffline = openLive === false;
    box._isOffline = isOffline;
    box.classList.toggle('is-offline', isOffline);

    // 방송이 없으면 영상이 시작되지 않아 와이드 전환 신호도 오지 않으므로 안내를 지운다
    if (isOffline) box.querySelector('.init-notice')?.remove();

    let notice = box.querySelector('.offline-notice');
    if (isOffline) {
      if (!notice) {
        notice = createOfflineNotice();
        box.appendChild(notice);
      }
      notice.style.display = 'flex';
      if (iframe && iframe.getAttribute('src')) iframe.removeAttribute('src');
      setStreamPlaying(box, false);
    } else {
      if (notice) notice.style.display = 'none';
      if (iframe && !iframe.getAttribute('src')) iframe.src = buildIframeSrc(iframe);
    }
  });
}

// ── 전체 채널의 방송 여부 재확인 (1분 주기) ──
function refreshLiveStatusAll() {
  forEachChannelBox((box) => {
    if (box.dataset.platform === 'twitch') return;   // 방송 꺼짐은 재생기가 스스로 보여 준다
    updateOfflineNotice(box, box.dataset.channelId, box._iframe);
  });
}

// ── 팝업이 알려 온 시청 목록 반영 ──
// 배치는 채널마다 자기 자리를 가지므로 목록 순서가 바뀌어도 화면은 그대로다.
// 들어 있는 채널이 같으면 다시 읽지 않는다. 다시 읽으면 방송만 끊긴다.
export function reloadIfChannelsChanged(incoming) {
  if (hasSameLayoutChannels(incoming, loadedViewList)) {
    loadedViewList = incoming;
    orderChatChannels(incoming);
  } else {
    loadDashboard();
  }
}

// ── 대시보드 전체 로드 ──
export function loadDashboard() {
  if (liveStatusTimer) {
    clearInterval(liveStatusTimer);
    liveStatusTimer = null;
  }

  // 상자를 모두 버리고 새로 만든다. 방송이 다시 읽히므로 목록이 바뀔 때만 부른다.
  const oldKeys = [];
  forEachChannelBox((box, key) => { box.remove(); oldKeys.push(key); });
  oldKeys.forEach(deleteChannelBox);

  readChatHidden(() => chrome.storage.local.get(['currentViewList', 'systemSettings'], (result) => {
    const list     = result.currentViewList || [];
    const settings = result.systemSettings  || { isAutoSync: true, limitSeconds: 10, profileDisplay: 'hover-name' };
    loadedViewList = list.map(channelKey);

    streamerCountEl.textContent = list.length;
    emptyNotice.style.display = list.length === 0 ? 'flex' : 'none';

    setLanguage(resolveLanguage(settings.language));
    applyI18n();
    applyAutoSync(settings);
    applyProfileDisplay(settings);

    // 고른 채널이 남아 있으면 채팅은 다시 읽지 않는다
    setChatChannels(list);

    if (list.length === 0) {
      updateAddEmptyButton();
      resetLayoutView();
      return;
    }

    list.forEach(streamer => {
      const box = createChannelBox(streamer);
      setChannelBox(channelKey(streamer), box);
      stageEl.appendChild(box);
    });
    updateAddEmptyButton();

    readLayoutTree((saved) => {
      // 목록이 저장된 배치와 다르면 이 안에서 빈 칸이 모두 빠진다
      commitLayout(syncLayoutWithList(saved, list, getStageRect(), !isChatHidden()));
    });

    liveStatusTimer = setInterval(refreshLiveStatusAll, 60000);
  }));
}

// ── 방송 화면 상자 만들기 ──
// 한 번 만들면 화면 안에서 자리만 옮길 뿐, 다른 부모로 옮기지 않는다.
function createChannelBox(streamer) {
  const platform = channelPlatform(streamer);
  const box = document.createElement('div');
  box.className = 'cell-box';
  // 자리가 정해지기 전까지는 감춰 둔다. 배치를 계산한 뒤 배치 반영이 펼친다.
  box.style.display = 'none';
  box.dataset.channelId = streamer.channelId;
  box.dataset.name = streamer.name;
  box.dataset.platform = platform;

  // 음량은 지정하지 않는다. 방송 페이지가 채널마다 기억해 둔 크기가 그대로 적용된다.
  const iframe = createIframe(streamer.channelId, platform);
  iframe.className = 'cell-frame';
  box._iframe = iframe;
  box._lastLatencyTime = Date.now();   // 자동 동기화가 첫 신호를 기다리는 기준 시각

  // 닫기 버튼은 조작 줄의 가장 오른쪽에 붙인다
  const btnRemove = document.createElement('button');
  btnRemove.className = 'cell-tool-btn btn-cell-remove';
  setTitle(btnRemove, 'dash.closeChannel');
  btnRemove.textContent = '✕';
  btnRemove.addEventListener('click', (e) => {
    e.stopPropagation();
    removeChannelFromDashboard(channelKey(streamer));
  });

  if (platform === 'twitch') {
    fillTwitchBox(box, streamer, iframe, btnRemove);
    return box;
  }

  box.appendChild(iframe);
  box.appendChild(createCellOverlay(streamer, iframe, box));
  box.querySelector('.cell-toolbar').appendChild(btnRemove);

  const nameTag = document.createElement('div');
  nameTag.className = 'cell-name-tag';
  nameTag.textContent = streamer.name;
  box.appendChild(nameTag);

  box.appendChild(createInitNotice());
  updateOfflineNotice(box, streamer.channelId, iframe);
  watchPageOpen(box);

  fetchChannelImage(streamer.channelId, platform, (imageUrl) => {
    if (imageUrl) box.appendChild(createCellProfileImg(imageUrl, box));
  });

  return box;
}

// ── 트위치 칸 채우기 ──
// 방송 화면 위에 겹치는 것이 없어야 재생되므로, 조작 줄 · 방송 화면을 위아래로 나란히 둔다.
// 안내는 재생할 수 없을 때만 방송 화면 자리에 띄운다.
function fillTwitchBox(box, streamer, iframe, btnRemove) {
  box.classList.add('is-twitch');

  const bar = createTwitchBar(streamer, () => reloadTwitchBox(box));
  bar.appendChild(btnRemove);

  const screen = document.createElement('div');
  screen.className = 'cell-bar-screen';
  const notice = document.createElement('div');
  notice.className = 'cell-bar-notice';
  notice.hidden = true;
  screen.append(iframe, notice);

  box.append(bar, screen);
  initTwitchBox(box);

  updateTwitchProfile(box);
}

// ── 트위치 칸의 프로필 사진 ──
// 크기와 조작 줄 높이는 dashboard.html의 스타일이 정한다. 여기서 계산하면 칸이 줄어들 때 한 박자
// 늦어, 그사이 영상 자리가 너무 작아져 멈춘다.
// 사진 주소는 트위치에 로그인했을 때만 온다.
function updateTwitchProfile(box) {
  fetchChannelImage(box.dataset.channelId, 'twitch', (imageUrl) => {
    const shown = box.querySelector('.cell-profile-img');
    if (!imageUrl || shown) {
      box.classList.toggle('has-profile', !!imageUrl);
      return;
    }
    const img = document.createElement('img');
    img.className = 'cell-profile-img';
    img.src = imageUrl;
    img.addEventListener('load', () => {
      box.style.setProperty('--profile-natural', img.naturalHeight + 'px');
      box.appendChild(img);
      box.classList.add('has-profile');
    });
  });
}

export function updateTwitchProfiles() {
  forEachChannelBox((box) => {
    if (box.dataset.platform === 'twitch') updateTwitchProfile(box);
  });
}

// ── 채널 하나 닫기 ──
// 시청 목록에서 빼고, 그 칸이 있던 자리는 형제 칸이 흡수한다.
// 채널 칸을 모두 닫아도 빈 칸이 남아 있으면 배치를 지우지 않는다.
function removeChannelFromDashboard(key) {
  chrome.storage.local.get(['currentViewList'], (result) => {
    const list = (result.currentViewList || []).filter(s => channelKey(s) !== key);
    // 저장된 목록에는 팝업에서 바꾸고 아직 반영하지 않은 채널이 섞여 있을 수 있다.
    // 그 목록으로 덮어쓰면 다음에 대시보드를 열 때 바뀐 것이 없다고 보므로, 닫은 채널만 뺀다.
    loadedViewList = loadedViewList.filter(k => k !== key);

    chrome.storage.local.set({ currentViewList: list }, () => {
      getChannelBox(key)?.remove();
      deleteChannelBox(key);
      streamerCountEl.textContent = loadedViewList.length;

      updateAddEmptyButton();
      removeChatChannel(key);

      commitLayout(closeLayoutChannel(getLayoutTree(), key));
    });
  });
}
