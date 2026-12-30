// ── 시청 목록 화면 ──
// 왼쪽 시청 목록과 채널 추가 화면의 직접 추가를 다룬다.

import { addToFavoriteRoot, addToCurrentView, removeFromCurrentView } from './storage.js';
import { showToast, setMiniButtonStyle, createLiveBadge, platformIconSrc } from './ui.js';
import { t, setText, setTitle, setPlaceholder } from '../shared/i18n.js';
import { channelPlatform, channelKey } from '../shared/channel.js';
import { parseTwitchChannelId } from '../platforms/twitch.js';

const currentViewListDiv = document.getElementById('current-view-list');
const soopNoticeEl       = document.getElementById('soop-notice');
const bufferNoticeEl     = document.getElementById('buffer-notice');
const inputChannelId     = document.getElementById('input-channel-id');
const inputStreamerName  = document.getElementById('input-streamer-name');
const btnAddManual       = document.getElementById('btn-add-manual');
const labelChannelId     = document.getElementById('label-channel-id');

// 시작 부분이 넘겨주는 전체 다시 그리기
let refreshAll = () => {};

// ── 시청 목록 렌더링 ──
// 모든 채널이 동등하고 화면상의 자리는 대시보드가 기억한다. 그래서 이 목록에는
// 순서라는 개념이 없다. 어떤 채널을 띄울지만 정하는 자리다.
// 채널이 많으면 동시에 받는 영상이 늘어 회선이 감당하지 못할 수 있다.
// 막지는 않고 안내만 띄운다. 몇 개까지 괜찮은지는 회선마다 다르기 때문이다.
// 이 수부터 안내를 보여준다.
const BUFFER_WARN_COUNT = 6;

// SOOP은 동시에 4개까지만 틀어 준다. SOOP 채널이 이 수에 이르면 안내를 보여준다.
// 담는 것은 막지 않는다. 방송이 꺼진 채널도 센다.
const SOOP_PLAY_LIMIT = 4;

// favoriteKeys — 즐겨찾기에 든 채널의 열쇠 모음(Set)
export function renderWatchlist(list, favoriteKeys) {
  const container = currentViewListDiv;
  if (!container) return;
  container.innerHTML = '';

  if (soopNoticeEl) {
    const soopCount = list.filter(s => s.platform === 'soop').length;
    soopNoticeEl.style.display = soopCount >= SOOP_PLAY_LIMIT ? 'block' : 'none';
  }

  if (bufferNoticeEl) {
    bufferNoticeEl.style.display = list.length >= BUFFER_WARN_COUNT ? 'block' : 'none';
  }

  if (list.length === 0) {
    const empty = document.createElement('p');
    empty.style.cssText = 'color:#999; text-align:center; margin-top:70px; font-size:12px;';
    setText(empty, 'popup.watchEmpty');
    container.appendChild(empty);
    return;
  }

  list.forEach((streamer, index) => {
    container.appendChild(buildStreamerItem(streamer, index, list, favoriteKeys));
  });
}

// ── 시청 목록 항목 DOM 생성 ──
function buildStreamerItem(streamer, index, list, favoriteKeys) {
  const itemDiv = document.createElement('div');
  itemDiv.style.display = 'flex';
  itemDiv.style.justifyContent = 'space-between';
  itemDiv.style.alignItems = 'center';
  itemDiv.style.padding = '2px 4px';
  itemDiv.style.borderBottom = '1px solid #eee';
  itemDiv.style.fontSize = '12px';

  const textSpan = document.createElement('span');
  textSpan.style.cssText = 'display:flex; align-items:center; gap:5px; overflow:hidden;';

  const iconEl = document.createElement('img');
  iconEl.className = 'platform-icon';
  iconEl.src = platformIconSrc(streamer.platform);
  iconEl.alt = '';
  textSpan.appendChild(iconEl);

  textSpan.appendChild(createLiveBadge(streamer.channelId, streamer.platform));

  const nameStrong = document.createElement('strong');
  nameStrong.textContent = streamer.name;
  nameStrong.style.cssText = 'overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
  textSpan.appendChild(nameStrong);

  itemDiv.appendChild(textSpan);

  const actionGroup = document.createElement('div');
  actionGroup.style.display = 'flex';
  actionGroup.style.gap = '4px';

  // ★ 즐겨찾기 — 등록만 되고 해제는 되지 않는다.
  // 이미 등록된 항목은 노란 별로 표시만 하고 잠근다. 해제는 즐겨찾기 목록에서 한다.
  const inFav = favoriteKeys.has(channelKey(streamer));
  const btnFav = document.createElement('button');
  btnFav.textContent = inFav ? '★' : '☆';
  setTitle(btnFav, inFav ? 'popup.favInTitle' : 'popup.favAddTitle');
  setMiniButtonStyle(btnFav, inFav ? '#e6a817' : '#bbb');
  btnFav.disabled = inFav;
  btnFav.style.padding = '3px 0';
  btnFav.style.width = '24px';
  if (!inFav) {
    btnFav.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = { channelId: streamer.channelId, name: streamer.name, platform: channelPlatform(streamer) };
      addToFavoriteRoot(item, (added) => {
        if (!added) return;
        showToast(t('popup.favAdded', { name: streamer.name }), 'success');
        refreshAll();
      });
    });
  }
  actionGroup.appendChild(btnFav);

  // X 버튼
  const btnDel = document.createElement('button');
  btnDel.textContent = 'X';
  setMiniButtonStyle(btnDel, '#dc3545');
  btnDel.addEventListener('click', () => removeFromCurrentView(index, refreshAll));
  actionGroup.appendChild(btnDel);

  itemDiv.appendChild(actionGroup);
  return itemDiv;
}

// ── 수동 스트리머 추가 이벤트 ──
export function initWatchlistEvents(deps) {
  refreshAll = deps.refreshAll;
  if (!btnAddManual) return;

  // 플랫폼 선택 시 채널 ID 라벨/플레이스홀더 변경 + 팔로잉 섹션 토글
  document.querySelectorAll('input[name="platform-select"]').forEach(radio => {
    radio.addEventListener('change', () => {
      const platform = radio.value;

      if (inputChannelId && labelChannelId) {
        if (platform === 'soop') {
          setText(labelChannelId, 'popup.labelSoopId');
          setPlaceholder(inputChannelId, 'popup.phSoopId');
        } else if (platform === 'twitch') {
          setText(labelChannelId, 'popup.labelTwitchId');
          setPlaceholder(inputChannelId, 'popup.phTwitchId');
        } else {
          setText(labelChannelId, 'popup.labelChzzkId');
          setPlaceholder(inputChannelId, 'popup.phChzzkId');
        }
      }

      ['chzzk', 'soop', 'twitch'].forEach(id => {
        const section = document.getElementById(`${id}-following-section`);
        if (section) section.style.display = id === platform ? '' : 'none';
      });
    });
  });

  if (inputStreamerName) {
    inputStreamerName.addEventListener('input', () => {
      const filtered = inputStreamerName.value.replace(/[<>"'&]/g, '');
      if (filtered !== inputStreamerName.value) {
        inputStreamerName.value = filtered;
        showToast(t('popup.noSpecialChars'), 'error');
      }
    });
  }

  btnAddManual.addEventListener('click', () => {
    let channelId = inputChannelId.value.trim();
    const name = inputStreamerName.value.trim();
    const platform = document.querySelector('input[name="platform-select"]:checked')?.value || 'chzzk';

    if (!channelId || !name) {
      showToast(t('popup.needBoth'), 'error');
      return;
    }

    if (platform === 'chzzk') {
      if (channelId.length !== 32) {
        showToast(t('popup.chzzkIdLength'), 'error');
        return;
      }
    } else if (platform === 'soop') {
      if (!/^[a-z0-9]+$/i.test(channelId)) {
        showToast(t('popup.soopIdChars'), 'error');
        return;
      }
    } else if (platform === 'twitch') {
      channelId = parseTwitchChannelId(channelId);
      if (!channelId) {
        showToast(t('popup.twitchIdChars'), 'error');
        return;
      }
    }

    addToCurrentView({ channelId, name, platform }, (added) => {
      if (!added) {
        showToast(t('popup.alreadyWatching'), 'error');
        return;
      }
      showToast(t('popup.streamerAdded', { name }), 'success');
      if (inputChannelId) inputChannelId.value = '';
      if (inputStreamerName) inputStreamerName.value = '';
      refreshAll();
    });
  });
}
