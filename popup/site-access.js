// ── 사이트 접근 권한 안내 ──
// 사용자가 브라우저의 확장 설정에서 사이트 접근을 꺼 두면 방송 화면이 막히고 조회가 모두 멈춘다.
// 팝업을 열 때 확인해 안내 줄을 띄우고, 허용 버튼으로 브라우저의 허용 창을 띄운다.
//
// 확장은 이 권한을 스스로 켤 수 없다. 허용 창도 사용자가 누른 순간에만 띄울 수 있어서,
// 허용 요청은 반드시 버튼 클릭 처리 안에서 곧바로 부른다.

import { SITE_ORIGINS } from '../shared/site-access.js';

export { checkSiteAccess } from '../shared/site-access.js';

const siteAccessBar = document.getElementById('site-access-bar');
const btnGrant      = document.getElementById('btn-grant-site-access');

// ── 안내 줄 ──
export function showSiteAccessNotice(show) {
  if (siteAccessBar) siteAccessBar.classList.toggle('show', show);
}

// ── 허용 버튼 ── 허용되면 onGranted를 부른다
export function initSiteAccess(deps) {
  if (!btnGrant) return;
  btnGrant.addEventListener('click', () => {
    chrome.permissions.request({ origins: SITE_ORIGINS }, (granted) => {
      if (chrome.runtime.lastError) {
        console.error('사이트 접근 권한 요청 실패:', chrome.runtime.lastError.message);
        return;
      }
      if (granted) deps.onGranted();
    });
  });
}
