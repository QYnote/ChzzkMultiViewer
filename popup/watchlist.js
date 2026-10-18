// ── 시청 목록 화면 ──
// 왼쪽 시청 목록과 채널 추가 화면의 직접 추가를 다룬다.

import { addToFavoriteRoot, addToCurrentView, removeFromCurrentView } from './storage.js';
import { showToast, setMiniButtonStyle } from './ui.js';

const currentViewListDiv = document.getElementById('current-view-list');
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

export function renderWatchlist(list, favoriteList) {
  const container = currentViewListDiv;
  if (!container) return;
  container.innerHTML = '';

  if (bufferNoticeEl) {
    bufferNoticeEl.style.display = list.length >= BUFFER_WARN_COUNT ? 'block' : 'none';
  }

  if (list.length === 0) {
    container.innerHTML = '<p style="color:#999; text-align:center; margin-top:70px; font-size:12px;">등록된 시청 스트리머가 없습니다.</p>';
    return;
  }

  list.forEach((streamer, index) => {
    container.appendChild(buildStreamerItem(streamer, index, list, favoriteList));
  });
}

// ── 생방송 여부 배지 ──
// 조회는 시간이 걸리므로 자리만 잡아 두고 답이 오면 그때 채운다.
// 답이 오지 않거나 알 수 없으면 감춘 채로 둔다.
function createLiveBadge(channelId, platform) {
  const badge = document.createElement('span');
  badge.style.cssText = 'font-size:9px; padding:1px 4px; border-radius:3px; font-weight:bold; flex-shrink:0; visibility:hidden;';
  badge.textContent = 'OFF';

  chrome.runtime.sendMessage(
    { action: 'fetchChannelLiveStatus', channelId, platform: platform || 'chzzk' },
    (response) => {
      if (chrome.runtime.lastError || !response?.success || response.openLive == null) return;
      badge.style.visibility = 'visible';
      if (response.openLive) {
        badge.textContent = 'LIVE';
        badge.style.background = '#e50914';
        badge.style.color = '#fff';
      } else {
        badge.textContent = 'OFF';
        badge.style.background = '#e1e4e6';
        badge.style.color = '#767c82';
      }
    }
  );

  return badge;
}

// ── 시청 목록 항목 DOM 생성 ──
function buildStreamerItem(streamer, index, list, favoriteList) {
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
  iconEl.src = (streamer.platform === 'soop')
    ? 'resources/soop_icon_16.jpg'
    : 'resources/chzzk_icon_16.jpg';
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
  const inFav = (favoriteList || []).some(s => s.channelId === streamer.channelId);
  const btnFav = document.createElement('button');
  btnFav.textContent = inFav ? '★' : '☆';
  btnFav.title = inFav ? '즐겨찾기에 있습니다 (해제는 즐겨찾기 목록에서)' : '즐겨찾기 추가';
  setMiniButtonStyle(btnFav, inFav ? '#e6a817' : '#bbb');
  btnFav.disabled = inFav;
  btnFav.style.padding = '3px 0';
  btnFav.style.width = '24px';
  if (!inFav) {
    btnFav.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = { channelId: streamer.channelId, name: streamer.name, platform: streamer.platform || 'chzzk' };
      addToFavoriteRoot(item, (added) => {
        if (!added) return;
        showToast(`${streamer.name}을(를) 즐겨찾기에 추가했습니다.`, 'success');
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
      const chzzkSection = document.getElementById('chzzk-following-section');
      const soopSection  = document.getElementById('soop-following-section');
      const isSoop = radio.value === 'soop';

      if (inputChannelId && labelChannelId) {
        if (isSoop) {
          labelChannelId.textContent = 'SOOP 채널 ID';
          inputChannelId.placeholder = '예: madaomm (방송 URL에서 복사)';
        } else {
          labelChannelId.textContent = '채널 고유 ID (32자리 난수)';
          inputChannelId.placeholder = '예: 2b3c4d... 주소창에서 복사';
        }
      }

      if (chzzkSection) chzzkSection.style.display = isSoop ? 'none' : '';
      if (soopSection)  soopSection.style.display  = isSoop ? '' : 'none';
    });
  });

  if (inputStreamerName) {
    inputStreamerName.addEventListener('input', () => {
      const filtered = inputStreamerName.value.replace(/[<>"'&]/g, '');
      if (filtered !== inputStreamerName.value) {
        inputStreamerName.value = filtered;
        showToast('특수문자(< > " \' &)는 사용할 수 없습니다.', 'error');
      }
    });
  }

  btnAddManual.addEventListener('click', () => {
    const channelId = inputChannelId.value.trim();
    const name = inputStreamerName.value.trim();
    const platform = document.querySelector('input[name="platform-select"]:checked')?.value || 'chzzk';

    if (!channelId || !name) {
      showToast('채널 고유 ID와 스트리머 별명을 모두 입력해 주세요.', 'error');
      return;
    }

    if (platform === 'chzzk') {
      if (channelId.length !== 32) {
        showToast('치지직 채널 ID는 32자리 문자열이어야 합니다.', 'error');
        return;
      }
    } else if (platform === 'soop') {
      if (!/^[a-z0-9]+$/i.test(channelId)) {
        showToast('SOOP 채널 ID는 영문자와 숫자만 사용 가능합니다.', 'error');
        return;
      }
    }

    const isSame = s => s.channelId === channelId && s.platform === platform;
    addToCurrentView({ channelId, name, platform }, isSame, (added) => {
      if (!added) {
        showToast('이미 현재 시청 목록에 등록되어 있는 스트리머입니다.', 'error');
        return;
      }
      showToast(`${name} 스트리머가 시청 목록에 추가되었습니다.`, 'success');
      if (inputChannelId) inputChannelId.value = '';
      if (inputStreamerName) inputStreamerName.value = '';
      refreshAll();
    });
  });
}
