// ── 설정 화면 ──
// 기타설정 탭의 값을 보여 주고, 바뀌면 저장한다.

import { saveSettings as storeSettings } from './storage.js';

const chkAutoSync       = document.getElementById('chk-auto-sync');
const numLimitSeconds   = document.getElementById('num-limit-seconds');
const selProfileDisplay = document.getElementById('sel-profile-display');

// ── 저장된 설정을 화면에 보이기 ──
export function renderSettings(settings) {
  if (chkAutoSync) chkAutoSync.checked = settings.isAutoSync;
  if (numLimitSeconds) numLimitSeconds.value = settings.limitSeconds;
  if (selProfileDisplay) selProfileDisplay.value = settings.profileDisplay || 'hover-name';
}

// ── 설정 저장 ──
function saveSettings() {
  const systemSettings = {
    isAutoSync: chkAutoSync ? chkAutoSync.checked : true,
    limitSeconds: numLimitSeconds ? (parseInt(numLimitSeconds.value, 10) || 10) : 10,
    profileDisplay: selProfileDisplay ? selProfileDisplay.value : 'hover-name'
  };
  storeSettings(systemSettings);
}

// ── 설정 탭 이벤트 바인딩 ──
export function initSettingsEvents() {
  const versionEl = document.getElementById('version-display');
  if (versionEl) versionEl.textContent = 'v' + chrome.runtime.getManifest().version;

  if (chkAutoSync) chkAutoSync.addEventListener('change', saveSettings);
  if (numLimitSeconds) numLimitSeconds.addEventListener('input', saveSettings);
  if (selProfileDisplay) selProfileDisplay.addEventListener('change', saveSettings);
}
