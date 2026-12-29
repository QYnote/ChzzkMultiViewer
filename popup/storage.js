// ── 저장소 ──
// 시청 목록 · 즐겨찾기 · 설정을 읽고 쓴다. 화면은 건드리지 않는다.
// 알림을 띄우고 화면을 다시 그리는 일은 부른 쪽이 한다.

import { collectAllChannelKeys } from './favorite-model.js';
import { channelKey } from '../shared/channel.js';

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
    if (collectAllChannelKeys(tree).has(channelKey(item))) { callback(false); return; }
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

// ── 시청 목록에 채널 하나 더하기 ──
// 이미 있으면 더하지 않는다. callback에는 더했는지를 준다.
export function addToCurrentView(channel, callback) {
  getCurrentViewList((list) => {
    if (list.some(s => channelKey(s) === channelKey(channel))) { callback(false); return; }
    list.push(channel);
    chrome.storage.local.set({ currentViewList: list }, () => callback(true));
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
