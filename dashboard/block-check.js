// ── 막힌 치지직 칸 알아채기 ──
//
// 치지직이 막는 방식을 바꾸거나 사이트 접근 권한이 꺼져 있으면, 칸에 브라우저가 대신 띄운
// "차단되었습니다" 화면이 들어간다. 대시보드는 다른 사이트인 칸 안을 들여다볼 수 없고,
// 그 화면에서는 방송 화면 안의 스크립트도 돌지 않는다. 그래서 방송 페이지가 열리자마자
// 보내는 알림을 기다리고, 정해진 시간 안에 오지 않으면 막힌 것으로 본다.
//
// 칸을 새로 만들 때(대시보드를 열거나 목록이 바뀌어 모든 칸을 다시 읽을 때)만 판별한다.
// 칸의 새로고침 버튼이나 자동 동기화로 그 칸만 다시 읽을 때는 판별하지 않는다.
// SOOP은 아직 이런 차단을 겪은 적이 없어 판별하지 않는다.

import { checkSiteAccess } from '../shared/site-access.js';
import { setText } from '../shared/i18n.js';

const PAGE_OPEN_WAIT_MS = 10000;   // 방송 페이지 뼈대는 보통 몇 초 안에 열린다. 웨일에서 시험해 10초로 정했다

const noticeEl  = document.getElementById('block-notice');
const messageEl = document.getElementById('block-notice-message');
const linkEl    = document.getElementById('block-notice-link');
const closeEl   = document.getElementById('block-notice-close');

// 이 대시보드 탭에서 안내 창을 이미 띄웠는지. 한 탭에서는 한 번만 띄운다.
let noticeShown = false;

// ── 칸 하나 지켜보기 ── 칸을 새로 만들 때 부른다
export function watchPageOpen(box) {
  if (box.dataset.platform !== 'chzzk') return;
  box._pageOpened = false;
  box._blocked = false;
  setTimeout(() => judgeBlocked(box), PAGE_OPEN_WAIT_MS);
}

// ── 방송 페이지가 열렸다는 알림 ──
// 막힌 것으로 본 뒤에 늦게 열려도 막힘을 풀어, 자동 동기화가 다시 그 칸을 돌보게 한다.
export function markPageOpened(box) {
  box._pageOpened = true;
  box._blocked = false;
}

function judgeBlocked(box) {
  if (!box.isConnected || box._pageOpened) return;   // 이미 닫힌 칸이거나 정상으로 열림
  // 방송이 꺼진 칸은 방송 화면을 비워 두므로 알림이 오지 않는 것이 정상이다
  if (box._isOffline || !box._iframe?.getAttribute('src')) return;

  box._blocked = true;
  if (noticeShown) return;
  noticeShown = true;

  // 막힌 원인을 가른다. 권한은 이때 한 번만 확인한다.
  checkSiteAccess((granted) => showBlockNotice(granted ? 'policy' : 'permission'));
}

// 트위치 칸이 권한이 없어 열리지 않았을 때. 안내 창은 플랫폼과 상관없이 한 번만 띄운다
export function showPermissionNotice() {
  if (noticeShown) return;
  noticeShown = true;
  showBlockNotice('permission');
}

// 안내 창이 떠 있는 동안은 칸들이 가려진다
export function isBlockNoticeOpen() {
  return !!noticeEl && noticeEl.classList.contains('show');
}

// ── 가운데 안내 창 ──
function showBlockNotice(reason) {
  if (!noticeEl) return;
  if (reason === 'policy') {
    setText(messageEl, 'dash.blockPolicy');
    linkEl.style.display = '';
  } else {
    setText(messageEl, 'dash.blockPermission');
    linkEl.style.display = 'none';
  }
  noticeEl.classList.add('show');
}

if (closeEl) closeEl.addEventListener('click', () => noticeEl.classList.remove('show'));
