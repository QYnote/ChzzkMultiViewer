// ── 공통 화면 도구 ──
// 여러 화면이 함께 쓰는 짧은 알림과 작은 버튼 모양. 저장소는 건드리지 않는다.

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
