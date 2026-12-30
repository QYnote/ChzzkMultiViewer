// ── 표시 언어 (팝업·대시보드 공용) ──
//
// 이 프로그램이 만든 글자만 옮긴다. 칸 안의 치지직·SOOP·트위치 방송 화면, 채널 이름, 사용자가 붙인 이름은
// 옮기지 않는다. 플랫폼 이름은 모든 언어에서 CHZZK · SOOP · TWITCH로 쓴다.
//
// 번역 문구는 언어마다 파일 하나에 들고(messages/), 사용자가 고른 언어만 저장소의 시스템 설정에 둔다.
// 고르지 않았으면 브라우저 화면 언어를 따르고, 셋 중 어느 것도 아니면 영어로 보인다.
//
// 화면에 붙이는 글자는 setText 등으로 넣는다. 문구 열쇠를 요소에 함께 적어 두므로, 언어를 바꾸면
// applyI18n 한 번으로 이미 그려진 요소까지 그 자리에서 다시 옮겨진다(방송 칸은 다시 읽지 않는다).

import ko from './messages/ko.js';
import en from './messages/en.js';
import ja from './messages/ja.js';

const MESSAGES = { ko, en, ja };
const FALLBACK = 'en';

// 언어 목록은 지금 언어와 상관없이 그 언어 자신의 이름으로 보인다
export const LANGUAGES = [
  { code: 'ko', name: '한국어' },
  { code: 'en', name: 'English' },
  { code: 'ja', name: '日本語' },
];

let current = FALLBACK;

// ── 쓸 언어 정하기 ── 사용자가 고른 값 → 브라우저 화면 언어 → 영어
export function resolveLanguage(chosen) {
  if (MESSAGES[chosen]) return chosen;
  const ui = (chrome.i18n?.getUILanguage?.() || navigator.language || '').toLowerCase();
  const base = ui.split(/[-_]/)[0];   // 지역 차이(en-US, en-GB 등)는 가리지 않는다
  return MESSAGES[base] ? base : FALLBACK;
}

export function setLanguage(code) {
  current = MESSAGES[code] ? code : FALLBACK;
  document.documentElement.lang = current;
}

export function getLanguage() {
  return current;
}

// ── 문구 하나 ── {이름} 자리는 params로 채운다. 지금 언어에 없으면 한국어 문구를 쓴다
export function t(key, params) {
  const text = MESSAGES[current][key] ?? MESSAGES.ko[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (_, name) => (params[name] ?? ''));
}

// ── 요소에 문구 붙이기 ── 열쇠를 함께 적어 두어 언어를 바꿀 때 다시 옮길 수 있게 한다
function remember(el, attr, key, params) {
  el.dataset[attr] = key;
  const paramAttr = attr + 'Params';
  if (params) el.dataset[paramAttr] = JSON.stringify(params);
  else delete el.dataset[paramAttr];
}

export function setText(el, key, params) {
  remember(el, 'i18n', key, params);
  el.textContent = t(key, params);
}

export function setTitle(el, key, params) {
  remember(el, 'i18nTitle', key, params);
  el.title = t(key, params);
}

export function setPlaceholder(el, key, params) {
  remember(el, 'i18nPlaceholder', key, params);
  el.placeholder = t(key, params);
}

// ── 이미 그려진 글자 전부 다시 옮기기 ──
const TARGETS = [
  ['i18n', 'data-i18n', (el, text) => { el.textContent = text; }],
  ['i18nTitle', 'data-i18n-title', (el, text) => { el.title = text; }],
  ['i18nPlaceholder', 'data-i18n-placeholder', (el, text) => { el.placeholder = text; }],
];

export function applyI18n(root = document) {
  TARGETS.forEach(([attr, selector, put]) => {
    root.querySelectorAll(`[${selector}]`).forEach(el => {
      const raw = el.dataset[attr + 'Params'];
      put(el, t(el.dataset[attr], raw ? JSON.parse(raw) : undefined));
    });
  });
}
