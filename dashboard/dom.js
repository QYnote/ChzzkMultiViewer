// ── 공용 화면 요소 ──
// 여러 파일이 함께 쓰는 화면 요소만 모은다. 한 파일만 쓰는 요소는 그 파일이 직접 찾는다.
// 바꿀 수 없는 값으로 내놓으므로 다른 파일은 읽기만 한다.

export const stageEl         = document.getElementById('stage');
export const emptyNotice     = document.getElementById('empty-notice');
export const streamerCountEl = document.getElementById('streamer-count');
export const syncBadge       = document.getElementById('sync-badge');
