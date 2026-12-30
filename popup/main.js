// ── 팝업 시작 ──
// popup.html이 직접 읽는 유일한 파일이다. 나머지 파일은 여기서부터 가져다 쓴다.
// 탭 전환, 대시보드 열기, 전체 다시 그리기를 맡는다.
//
// 전체 다시 그리기는 여기가 가진다. 각 화면은 이 함수를 초기화 때 넘겨받아 부른다.
// 화면이 이 파일을 직접 가져다 쓰면 서로를 부르는 고리가 생기기 때문이다.

import { getViewListAndSettings, getFavoriteTree } from './storage.js';
import { collectAllChannelKeys } from './favorite-model.js';
import { renderWatchlist, initWatchlistEvents } from './watchlist.js';
import { renderFavoriteTree, initFavoriteTree } from './favorite-tree.js';
import {
  initFollowingEvents, initSoopFollowingEvents, initTwitchFollowingEvents, closeTwitchFollowing, applyFollowingSiteAccess
} from './following.js';
import { initTwitchLogin } from './twitch-login.js';
import { renderSettings, initSettingsEvents } from './settings.js';
import { renderSavedLists, initSavedListEvents } from './saved-lists.js';
import { findDashboardTab, notifyDashboard } from './dashboard-sync.js';
import { checkSiteAccess, showSiteAccessNotice, initSiteAccess } from './site-access.js';
import { resolveLanguage, setLanguage, applyI18n } from '../shared/i18n.js';

const tabButtons       = document.querySelectorAll('.tab-btn');
const tabContents      = document.querySelectorAll('.tab-content');
const btnOpenDashboard = document.getElementById('btn-open-dashboard');

// ── 저장소를 읽어 전체 화면 다시 그리기 ──
function refreshAll() {
  getViewListAndSettings((currentList, settings) => {
    renderSettings(settings);

    getFavoriteTree((tree) => {
      renderWatchlist(currentList, collectAllChannelKeys(tree));
      renderFavoriteTree(tree, currentList);
      renderSavedLists();
    });
  });
}

// ── 사이트 접근 권한에 따라 화면 정하기 ──
// 권한이 없으면 안내 줄을 띄우고, 권한이 있어야 동작하는 버튼(대시보드 열기, 팔로잉 불러오기)을
// 보이되 누를 수 없게 한다. 직접 추가·즐겨찾기·저장 목록·설정은 브라우저 안에서만 돌아 그대로 둔다.
function applySiteAccess(granted) {
  showSiteAccessNotice(!granted);
  if (btnOpenDashboard) btnOpenDashboard.disabled = !granted;
  applyFollowingSiteAccess(granted);
}

// ── 표시 언어 바꾸기 ──
// 그려진 글자는 문구 열쇠를 함께 들고 있어, 다시 그리지 않고 그 자리에서 옮긴다.
// 다시 그리면 펼쳐 둔 저장 목록 등이 접힌다.
function changeLanguage(code) {
  setLanguage(resolveLanguage(code));
  applyI18n();
}

document.addEventListener('DOMContentLoaded', () => {
  // 화면 글자가 처음부터 맞는 언어로 그려지도록 언어부터 정한다
  getViewListAndSettings((_list, settings) => {
    changeLanguage(settings.language);
    startPopup();
  });
});

function startPopup() {
  initTabEvent();
  initFavoriteKindEvents();
  initPlatformTabEvents();
  refreshAll();
  initButtonEvents();
  initSiteAccess({
    // 허용되면 막혔던 버튼을 살리고, 생방송 표시 등 조회를 다시 하도록 전체를 다시 그린다
    onGranted: () => {
      applySiteAccess(true);
      refreshAll();
    }
  });
  checkSiteAccess(applySiteAccess);
}

// ── 메인 탭 전환 ──
function initTabEvent() {
  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const targetTabId = button.getAttribute('data-tab');
      tabButtons.forEach(btn => btn.classList.remove('active'));
      tabContents.forEach(content => content.classList.remove('active'));
      button.classList.add('active');
      const targetContent = document.getElementById(targetTabId);
      if (targetContent) targetContent.classList.add('active');
    });
  });
}

// ── 오른쪽 화면 전환 (채널 추가 / 즐겨찾기 / 저장 목록) ──
function initFavoriteKindEvents() {
  document.querySelectorAll('.fav-kind-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.fav-kind-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.fav-kind-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.getAttribute('data-kind'));
      if (target) target.classList.add('active');
    });
  });
}

// ── 플랫폼 서브탭 (치지직/SOOP/트위치) ──
function initPlatformTabEvents() {
  document.querySelectorAll('.platform-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.platform-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      // 숨김 라디오를 체크하여 watchlist.js의 change 핸들러가 레이블·섹션 전환을 처리하도록 위임
      const radio = document.querySelector(`input[name="platform-select"][value="${btn.dataset.platform}"]`);
      if (radio) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  });
}

// ── 버튼 이벤트 바인딩 ──
function initButtonEvents() {
  const deps = { refreshAll };
  initWatchlistEvents(deps);
  initFavoriteTree(deps);
  initFollowingEvents(deps);
  initSoopFollowingEvents(deps);
  initTwitchFollowingEvents();
  // 로그인 여부에 따라 트위치 방송 중 표시를 알아내는 방법이 달라지므로 다시 그린다
  initTwitchLogin({ onLoginChange: refreshAll, onLogout: closeTwitchFollowing });
  initSettingsEvents({ onLanguageChange: changeLanguage });
  initSavedListEvents(deps);

  if (btnOpenDashboard) {
    btnOpenDashboard.addEventListener('click', () => {
      findDashboardTab((tab) => {
        if (tab) {
          chrome.tabs.update(tab.id, { active: true });
          chrome.windows.update(tab.windowId, { focused: true });
          notifyDashboard(() => window.close());
        } else {
          chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
          window.close();
        }
      });
    });
  }
}
