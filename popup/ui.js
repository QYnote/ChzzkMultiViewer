// ── 공통 화면 도구 ──
// 여러 화면이 함께 쓰는 짧은 알림, 작은 버튼 모양, 생방송 배지. 저장소는 건드리지 않는다.

// ── 토스트 알림 ──
let toastTimer = null;

export function showToast(message, type) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  if (toastTimer) clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = 'show ' + (type === 'error' ? 'error' : 'success');
  toastTimer = setTimeout(() => { toast.className = ''; }, 2500);
}

// ── 플랫폼 아이콘 ── 플랫폼 값이 없으면 치지직이다
export function platformIconSrc(platform) {
  if (platform === 'soop')   return 'resources/official/soop_icon_16.jpg';
  if (platform === 'twitch') return 'resources/official/twitch_icon.svg';
  return 'resources/official/chzzk_icon_16.jpg';
}

// ── 공통 버튼 스타일 ──
export function setMiniButtonStyle(btn, bgColor) {
  btn.style.backgroundColor = bgColor;
  btn.style.color = 'white';
  btn.style.border = 'none';
  btn.style.padding = '3px 8px';
  btn.style.fontSize = '11px';
  btn.style.borderRadius = '3px';
  btn.style.cursor = 'pointer';
  btn.style.width = 'auto';
}

// ── 생방송 여부 배지 ──
// 조회는 시간이 걸리므로 자리만 잡아 두고 답이 오면 그때 채운다.
// 답이 오지 않거나 알 수 없으면 감춘 채로 둔다.
export function createLiveBadge(channelId, platform) {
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
