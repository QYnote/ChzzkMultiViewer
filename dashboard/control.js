// ── 자동 동기화 · 채널 표시 방식 ──
// 자동 동기화 설정과 무신호 확인 주기의 주인이다. 딜레이 소식을 받아 다시 읽거나 따라잡을지도 여기서 판정한다.

import { stageEl, syncBadge } from './dom.js';
import { forEachChannelBox } from './cell-boxes.js';
import { buildIframeSrc } from './frame.js';
import { setText } from '../shared/i18n.js';

const SYNC_COOLDOWN = 15000;             // 같은 칸을 연달아 새로고침하거나 따라잡지 않는 간격

let autoSyncSettings = { isAutoSync: true, limitSeconds: 10 };
let noSignalTimer    = null;

// ── 자동 동기화 ──
// 영상 신호가 한동안 없으면 그 칸만 다시 읽어들인다.
export function applyAutoSync(settings) {
  autoSyncSettings = settings;
  if (noSignalTimer) { clearInterval(noSignalTimer); noSignalTimer = null; }

  if (settings.isAutoSync && settings.limitSeconds > 0) {
    syncBadge.classList.add('active');
    setText(syncBadge, 'dash.syncBadge', { s: settings.limitSeconds });
    forEachChannelBox(box => { box._lastLatencyTime = Date.now(); });

    noSignalTimer = setInterval(() => {
      forEachChannelBox(box => {
        if (box.dataset.platform === 'twitch') return;   // 트위치 칸은 twitch-player.js가 돌본다
        const iframe = box._iframe;
        // 막힌 칸은 다시 읽어도 풀리지 않으므로 뺀다
        if (!iframe || !iframe.getAttribute('src') || box._isOffline || box._blocked || !box._lastLatencyTime) return;
        // 광고 중에는 영상 신호가 끊긴 것으로 보지 않는다
        if (iframe._isAd) {
          box._lastLatencyTime = Date.now();
        } else if (Date.now() - box._lastLatencyTime > 10000) {
          iframe.src = iframe.src;
          box._lastLatencyTime = Date.now();
        }
      });
    }, 5000);
  } else {
    syncBadge.classList.remove('active');
    delete syncBadge.dataset.i18n;
    syncBadge.textContent = '';
  }
}

// ── 허용 지연 시간 ── 자동 동기화를 껐으면 null
export function getAutoSyncLimit() {
  return autoSyncSettings.isAutoSync && autoSyncSettings.limitSeconds > 0 ? autoSyncSettings.limitSeconds : null;
}

// ── 딜레이 소식 처리 ──
// 칸에 딜레이를 보여 주고, 허용 지연 시간을 넘으면 그 칸만 다시 읽는다.
// SOOP은 다시 읽으면 광고가 또 나오므로, 방송 화면에 재생 위치를 앞으로 옮기라고 시킨다.
export function handleLatencyReport(box, sec) {
  const label = box.querySelector('.cell-latency-label');
  if (label) setText(label, 'dash.latency', { s: sec.toFixed(1) });
  box._lastLatencyTime = Date.now();

  const now = Date.now();
  if (!box._isOffline && !box._iframe?._isAd && autoSyncSettings.isAutoSync
      && sec >= autoSyncSettings.limitSeconds
      && box._iframe?.getAttribute('src')
      && (!box._lastSyncTime || now - box._lastSyncTime > SYNC_COOLDOWN)) {
    if (box.dataset.platform === 'soop') {
      box._iframe.contentWindow.postMessage({ type: 'chzzk-mv-catch-up' }, new URL(box._iframe.src).origin);
    } else {
      box._iframe.src = buildIframeSrc(box._iframe);
    }
    box._lastSyncTime = now;
  }
}

// ── 정지 상태 소식 처리 (SOOP) ──
// 정지한 칸은 영상 신호가 없는 것이 정상이므로, 무신호로 다시 읽지 않게 기준 시각을 당긴다.
export function handleStoppedReport(box) {
  box._lastLatencyTime = Date.now();
}

// ── 채널 표시 방식 적용 ──
export function applyProfileDisplay(settings) {
  if (!stageEl) return;
  // 이전 버전 저장값 마이그레이션
  let display = settings.profileDisplay || 'hover-name';
  if (display === 'always') display = 'always-profile';
  if (display === 'hover')  display = 'hover-profile';
  if (display === 'none')   display = 'hover-name';
  stageEl.dataset.profileDisplay = display;
}
