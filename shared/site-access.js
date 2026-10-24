// ── 사이트 접근 권한 확인 (팝업·대시보드 공용) ──
//
// 브라우저의 사이트 액세스 목록은 매니페스트의 두 곳에서 만들어진다 — 조회·쿠키·네트워크 규칙에 쓰는
// host_permissions, 방송 화면 안에 스크립트를 붙이는 content_scripts의 주소. 한쪽만 확인하면
// 다른 쪽이 꺼진 것을 놓쳐, 칸은 떠도 방송 화면 안의 스크립트(넓은 화면 전환 등)가 돌지 않는다.
// 브라우저는 꺼진 권한 목록을 돌려주지 않으므로 매니페스트에서 모은다.

const manifest = chrome.runtime.getManifest();

export const SITE_ORIGINS = [...new Set([
  ...(manifest.host_permissions || []),
  ...(manifest.content_scripts || []).flatMap(script => script.matches || [])
])];

// ── 권한 확인 ── callback에는 전부 있는지를 준다. 하나라도 없으면 false
export function checkSiteAccess(callback) {
  chrome.permissions.contains({ origins: SITE_ORIGINS }, (granted) => callback(granted === true));
}
