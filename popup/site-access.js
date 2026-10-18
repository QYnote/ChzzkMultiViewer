// ── 사이트 접근 권한 ──
// 사용자가 브라우저의 확장 설정에서 사이트 접근을 꺼 두면 방송 화면이 막히고 조회가 모두 멈춘다.
// 팝업을 열 때 확인해 안내 줄을 띄우고, 허용 버튼으로 브라우저의 허용 창을 띄운다.
//
// 확장은 이 권한을 스스로 켤 수 없다. 허용 창도 사용자가 누른 순간에만 띄울 수 있어서,
// 허용 요청은 반드시 버튼 클릭 처리 안에서 곧바로 부른다.

const siteAccessBar = document.getElementById('site-access-bar');
const btnGrant      = document.getElementById('btn-grant-site-access');

// 사이트 접근 권한 전부. 하나라도 없으면 권한 없음으로 본다.
// 브라우저의 사이트 액세스 목록은 매니페스트의 두 곳에서 만들어진다 — 조회·쿠키·네트워크 규칙에 쓰는
// host_permissions, 방송 화면 안에 스크립트를 붙이는 content_scripts의 주소. 한쪽만 요청하면
// 다른 쪽이 꺼진 채 남아, 칸은 떠도 방송 화면 안의 스크립트(넓은 화면 전환 등)가 돌지 않는다.
const manifest = chrome.runtime.getManifest();
const SITE_ORIGINS = [...new Set([
  ...(manifest.host_permissions || []),
  ...(manifest.content_scripts || []).flatMap(script => script.matches || [])
])];

// ── 권한 확인 ── callback에는 전부 있는지를 준다
export function checkSiteAccess(callback) {
  chrome.permissions.contains({ origins: SITE_ORIGINS }, (granted) => callback(granted === true));
}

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
