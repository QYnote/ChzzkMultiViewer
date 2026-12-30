// ── 칸 안 안내 ──
// 칸 위에 겹쳐 띄우는 안내를 만든다. 언제 띄우고 지울지는 부르는 쪽이 정한다.

import { setText, applyI18n } from '../shared/i18n.js';

// ── 초기화 진행중 안내 ──
export function createInitNotice() {
  const notice = document.createElement('div');
  notice.className = 'init-notice';
  setText(notice, 'dash.initializing');
  // 와이드 전환 완료 신호가 오지 않는 경우를 대비한 안전장치
  // (전환 시도는 영상 재생 2초 뒤부터 약 18초. 영상이 늦게 시작하는 경우까지 넉넉히 잡았다)
  setTimeout(() => notice.remove(), 65000);
  return notice;
}

// ── 수동 최대화 필요 안내 ──
// shortcut은 방송 페이지가 넓은 화면에 쓰는 단축키
export function createManualWideNotice(shortcut, onRefresh) {
  const notice = document.createElement('div');
  notice.className = 'manual-wide-notice';
  notice.innerHTML = `
    <span class="manual-wide-label" data-i18n="dash.manualWide"></span>
    <span class="manual-wide-hint"></span>
    <button class="btn-manual-refresh" data-i18n="dash.refreshBtn"></button>
  `;
  applyI18n(notice);
  setText(notice.querySelector('.manual-wide-hint'), 'dash.manualWideHint', { key: shortcut });
  notice.querySelector('.btn-manual-refresh').addEventListener('click', (e) => {
    e.stopPropagation();
    onRefresh();
    notice.remove();
  });
  notice.addEventListener('click', (e) => {
    e.stopPropagation();
    notice.remove();
  });
  return notice;
}

// ── 비방송 안내 ──
export function createOfflineNotice() {
  const notice = document.createElement('div');
  notice.className = 'offline-notice';
  setText(notice, 'dash.offline');
  return notice;
}
