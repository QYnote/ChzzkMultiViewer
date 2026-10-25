// ── 설정 화면 ──
// 기타설정 탭의 값을 보여 주고, 바뀌면 저장한다.

import { saveSettings as storeSettings } from './storage.js';
import { LANGUAGES, getLanguage } from '../shared/i18n.js';

const selLanguage       = document.getElementById('sel-language');
const chkAutoSync       = document.getElementById('chk-auto-sync');
const numLimitSeconds   = document.getElementById('num-limit-seconds');
const selProfileDisplay = document.getElementById('sel-profile-display');

// 사용자가 직접 고른 표시 언어. 고른 적이 없으면 비워 두어, 그동안은 브라우저 언어를 따르게 한다.
// 다른 설정을 저장할 때 지금 보이는 언어를 대신 적어 넣으면 "고르지 않음"이 사라지므로 따로 기억한다.
let chosenLanguage;

// 시작 부분이 넘겨주는 "언어가 바뀌었을 때 할 일"
let onLanguageChange = () => {};

// ── 언어 목록 ── 지금 언어와 상관없이 그 언어 자신의 이름으로 보인다
function fillLanguageOptions() {
  if (!selLanguage || selLanguage.options.length > 0) return;
  LANGUAGES.forEach(({ code, name }) => {
    const option = document.createElement('option');
    option.value = code;
    option.textContent = name;
    selLanguage.appendChild(option);
  });
}

// ── 저장된 설정을 화면에 보이기 ──
export function renderSettings(settings) {
  chosenLanguage = settings.language;
  fillLanguageOptions();
  if (selLanguage) selLanguage.value = getLanguage();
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
  if (chosenLanguage) systemSettings.language = chosenLanguage;
  storeSettings(systemSettings);
}

// ── 설정 탭 이벤트 바인딩 ──
export function initSettingsEvents(deps) {
  if (deps?.onLanguageChange) onLanguageChange = deps.onLanguageChange;

  const versionEl = document.getElementById('version-display');
  if (versionEl) versionEl.textContent = 'v' + chrome.runtime.getManifest().version;

  if (selLanguage) {
    fillLanguageOptions();
    selLanguage.addEventListener('change', () => {
      chosenLanguage = selLanguage.value;
      saveSettings();
      onLanguageChange(chosenLanguage);
    });
  }
  if (chkAutoSync) chkAutoSync.addEventListener('change', saveSettings);
  if (numLimitSeconds) numLimitSeconds.addEventListener('input', saveSettings);
  if (selProfileDisplay) selProfileDisplay.addEventListener('change', saveSettings);
}
