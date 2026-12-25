// ── 저장소 ──
// 시청 목록 · 즐겨찾기 · 설정을 읽고 쓴다. 화면은 건드리지 않는다.
// 알림을 띄우고 화면을 다시 그리는 일은 부른 쪽이 한다.

import { collectAllChannelIds } from './favorite-model.js';

// ── 즐겨찾기 트리 로드 (구 favoriteMasterList에서 자동 마이그레이션) ──
export function getFavoriteTree(callback) {
  chrome.storage.local.get(['favoriteTree', 'favoriteMasterList'], (result) => {
    if (result.favoriteTree) {
      callback(result.favoriteTree);
      return;
    }
    const items = (result.favoriteMasterList || []).map(s => ({ channelId: s.channelId, name: s.name }));
    const tree = { id: 'root', name: '즐겨찾기', items, folders: [] };
    chrome.storage.local.set({ favoriteTree: tree }, () => callback(tree));
  });
}

// ── 즐겨찾기 트리 저장 ──
export function saveFavoriteTree(tree, callback) {
  chrome.storage.local.set({ favoriteTree: tree }, callback || (() => {}));
}

// ── 즐겨찾기 맨 위 폴더에 채널 하나 더하기 ──
// 트리 어디에든 이미 있으면 더하지 않는다. callback에는 더했는지를 준다.
export function addToFavoriteRoot(item, callback) {
  getFavoriteTree((tree) => {
    if (collectAllChannelIds(tree).has(item.channelId)) { callback(false); return; }
    tree.items.push(item);
    saveFavoriteTree(tree, () => callback(true));
  });
}

// ── 시청 목록 읽기 ──
export function getCurrentViewList(callback) {
  chrome.storage.local.get(['currentViewList'], (result) => {
    callback(result.currentViewList || []);
  });
}

// ── SOOP 채널 수 제한 ──
// SOOP은 한 번에 4개까지만 틀어 준다. 그래서 시청 목록에도 SOOP 채널을 이만큼만 담는다.
// 방송이 꺼진 채널도 센다. 이 제한이 없던 버전에서 더 담아 둔 목록은 줄이지 않는다.
export const SOOP_LIMIT = 4;

export function countSoop(list) {
  return list.filter(s => s.platform === 'soop').length;
}

// 목록을 통째로 바꿀 때 쓴다. 순서대로 SOOP은 앞의 것만 남기고, 빠진 수를 함께 준다.
export function trimToSoopLimit(channels) {
  let soop = 0;
  const kept = channels.filter(ch => ch.platform !== 'soop' || ++soop <= SOOP_LIMIT);
  return { channels: kept, dropped: channels.length - kept.length };
}

// ── 시청 목록에 채널 하나 더하기 ──
// 이미 있다고 볼 기준이 부르는 곳마다 달라서 함께 받는다. callback에는 더했는지와,
// 더하지 않은 까닭이 SOOP 한도인지를 준다.
export function addToCurrentView(channel, isSame, callback) {
  getCurrentViewList((list) => {
    if (list.some(isSame)) { callback(false, false); return; }
    if (channel.platform === 'soop' && countSoop(list) >= SOOP_LIMIT) { callback(false, true); return; }
    list.push(channel);
    chrome.storage.local.set({ currentViewList: list }, () => callback(true, false));
  });
}

// ── 시청 목록에서 하나 빼기 ──
export function removeFromCurrentView(index, callback) {
  getCurrentViewList((list) => {
    list.splice(index, 1);
    chrome.storage.local.set({ currentViewList: list }, () => callback());
  });
}

// ── 시청 목록과 설정 읽기 ──
export function getViewListAndSettings(callback) {
  chrome.storage.local.get(['currentViewList', 'systemSettings'], (result) => {
    const currentList = result.currentViewList || [];

    const settings = result.systemSettings || { isAutoSync: true, limitSeconds: 10, profileDisplay: 'hover-name' };
    // 이전 버전 저장값 마이그레이션
    if (settings.profileDisplay === 'always') settings.profileDisplay = 'always-profile';
    if (settings.profileDisplay === 'hover')  settings.profileDisplay = 'hover-profile';
    if (settings.profileDisplay === 'none')   settings.profileDisplay = 'hover-name';

    callback(currentList, settings);
  });
}

// ── 설정 저장 ──
export function saveSettings(systemSettings) {
  chrome.storage.local.set({ systemSettings });
}
