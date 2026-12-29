// ── 채팅창 ──
//
// 대시보드에 띄운 채널 중 하나의 채팅을 보여 주는 칸이다. 대시보드에 하나만 있다.
// 고른 채널, 콤보박스에 늘어놓을 채널 목록, 숨김 여부의 주인이다.
//
// 배치 트리에 채팅창이 들고 나는 규칙은 배치 계산이 맡는다. 여기서는 트리에 채팅창이 있으면
// 상자를 만들고 없으면 버린다. 상자는 한 번 만들면 자리만 옮길 뿐 다른 부모로 옮기지 않는다.
//
// 채팅 페이지는 플랫폼이 만든 화면을 그대로 띄운다. 치지직은 주소를 넣으면 뜨고, SOOP은 그 채널의
// 방송 칸이 열어 줘야 떠서 칸이 재생될 때까지 안내를 보여 준다. 방송 칸을 위한 처리(자동 동기화, 막힌 칸
// 알아채기 등)는 방송 칸 상자만 돌아보므로 채팅창에는 닿지 않는다.

import { stageEl } from './dom.js';
import { getCellBox, getChannelBox, setChatBox, deleteChatBox } from './cell-boxes.js';
import {
  LAYOUT_CHAT_KEY, hasLayoutChat, addLayoutChat, removeLayoutChat, firstChatRatio
} from './layout-tree.js';
import { getLayoutTree, commitLayout, getStageRect, onLayoutReplaced } from './layout-view.js';
import { startCellDrag } from './layout-drag.js';
import { getPlatform } from '../platforms/index.js';
import { setText, applyI18n } from '../shared/i18n.js';
import { channelPlatform, channelKey } from '../shared/channel.js';

// v3.0.0 전의 버전이 남긴 'dashboardChatHidden'은 지금과 다른 채팅창의 기록이라 읽지 않는다
const HIDDEN_KEY = 'dashboardChatPanelHidden';

const FRAME_NAME = 'mvChatFrame';   // 방송 칸이 채팅을 열 자리를 찾는 이름

const showBtn = document.getElementById('btn-show-chat');

let hidden      = false;
let channels    = [];     // 콤보박스에 늘어놓을 채널 { channelId, name, platform }. 시청 목록 순서
let selectedKey = null;   // 고른 채널의 열쇠. 저장하지 않으므로 대시보드를 열면 첫 채널부터 시작한다

// 방송 칸이 여는 채팅(SOOP)이 어디까지 왔는지 { key, step }. 치지직이면 null
//   'preparing' 자리를 잡아 둘 페이지를 읽는 중 → 'ready' 열 수 있음 → 'opening' 방송 칸에 시킴 → 'open' 떠 있음
let streamChat = null;

// ── 숨김 여부 ──
export function readChatHidden(callback) {
  chrome.storage.local.get([HIDDEN_KEY], (result) => {
    hidden = result[HIDDEN_KEY] === true;
    callback();
  });
}

export function isChatHidden() {
  return hidden;
}

function setHidden(value) {
  hidden = value;
  chrome.storage.local.set({ [HIDDEN_KEY]: value });
  updateShowButton();
}

function hideChat() {
  setHidden(true);
  commitLayout(removeLayoutChat(getLayoutTree()));
}

// 숨기기 전 자리가 아니라 늘 오른쪽 전체 높이로 돌아온다
function showChat() {
  const tree = getLayoutTree();
  if (channels.length === 0 || !tree) return;
  setHidden(false);
  commitLayout(addLayoutChat(tree, 'right', firstChatRatio(getStageRect())));
}

function updateShowButton() {
  showBtn.hidden   = !hidden;
  showBtn.disabled = channels.length === 0;
}

// ── 채널 목록 ──
// 고른 채널이 목록에서 빠졌을 때만 첫 채널로 바꾼다. 그대로면 채팅을 다시 읽지 않는다.
export function setChatChannels(list) {
  channels = list.map(c => ({ channelId: c.channelId, name: c.name, platform: channelPlatform(c) }));
  if (!channels.some(c => channelKey(c) === selectedKey)) selectedKey = channels[0] ? channelKey(channels[0]) : null;

  updateShowButton();
  const box = getCellBox(LAYOUT_CHAT_KEY);
  if (!box) return;
  fillChannelOptions(box);
  showSelectedChat(box);
}

// 시청 목록의 순서만 바뀌었을 때
export function orderChatChannels(keys) {
  setChatChannels([...channels].sort(
    (a, b) => keys.indexOf(channelKey(a)) - keys.indexOf(channelKey(b))));
}

export function removeChatChannel(key) {
  setChatChannels(channels.filter(c => channelKey(c) !== key));
}

// ── 채팅창 상자 만들기 ──
function createChatBox() {
  const box = document.createElement('div');
  box.className = 'cell-box is-chat';
  // 자리가 정해지기 전까지는 감춰 둔다. 배치를 계산한 뒤 배치 반영이 펼친다.
  box.style.display = 'none';
  box.innerHTML = `
    <div class="chat-bar">
      <button class="cell-tool-btn btn-cell-grab" data-i18n-title="dash.grab">⠿</button>
      <select class="chat-channel" data-i18n-title="dash.chatChannel"></select>
      <button class="cell-tool-btn btn-chat-hide" data-i18n-title="dash.chatHide">–</button>
    </div>
    <iframe class="chat-frame" name="${FRAME_NAME}" hidden></iframe>
    <div class="chat-notice" hidden></div>
  `;
  applyI18n(box);

  box.querySelector('.chat-frame').addEventListener('load', () => advanceStreamChat(box));
  box.querySelector('.btn-cell-grab').addEventListener('mousedown', (e) => startCellDrag(e, LAYOUT_CHAT_KEY));
  box.querySelector('.btn-chat-hide').addEventListener('click', hideChat);
  box.querySelector('.chat-channel').addEventListener('change', (e) => {
    selectedKey = e.target.value;
    showSelectedChat(box);
  });

  fillChannelOptions(box);
  showSelectedChat(box);
  return box;
}

// 한 스트리머가 두 플랫폼에 있으면 이름이 같으므로 플랫폼도 적는다. 플랫폼 이름은 모든 언어에서 같다
function fillChannelOptions(box) {
  const select = box.querySelector('.chat-channel');
  select.replaceChildren(...channels.map(c => {
    const option = document.createElement('option');
    option.value = channelKey(c);
    option.textContent = `${c.name} (${c.platform.toUpperCase()})`;
    return option;
  }));
  if (selectedKey) select.value = selectedKey;
}

// ── 고른 채널의 채팅 띄우기 ──
// 이미 떠 있는 채널이면 다시 읽지 않는다.
function showSelectedChat(box) {
  const channel = channels.find(c => channelKey(c) === selectedKey);
  if (!channel) return;   // 채널이 하나도 없으면 곧이어 배치에서 채팅창이 빠진다

  const frame = box.querySelector('.chat-frame');
  const source = getPlatform(channel.platform).buildChatSource(channel.channelId);
  if (!source) {
    showNoChat(box, frame);
    return;
  }

  const { url, openedByStream } = source;
  if (openedByStream) {
    showStreamChat(box, frame, url);
    return;
  }

  streamChat = null;
  frame.hidden = false;
  box.querySelector('.chat-notice').hidden = true;
  if (frame.getAttribute('src') !== url) frame.src = url;
}

// ── 띄울 채팅이 없는 플랫폼 (트위치) ──
function showNoChat(box, frame) {
  streamChat = null;
  if (frame.getAttribute('src')) frame.src = 'about:blank';   // 전에 보던 채팅을 비운다
  frame.hidden = true;
  const notice = box.querySelector('.chat-notice');
  notice.hidden = false;
  setText(notice, 'dash.chatTwitch');
}

// ── 방송 칸이 여는 채팅 (SOOP) ──
// 방송 칸을 다시 읽거나 비우면 떠 있던 채팅은 새 글을 받지 못하므로 처음부터 다시 연다.
function showStreamChat(box, frame, holderUrl) {
  const cell    = getChannelBox(selectedKey);
  const playing = !!cell?._isPlaying && !cell._isOffline;

  const asked = streamChat?.step === 'opening' || streamChat?.step === 'open';
  if (streamChat?.key !== selectedKey || (asked && !playing)) {
    streamChat = { key: selectedKey, step: 'preparing' };
    frame.src = holderUrl;
  }

  if (streamChat.step === 'ready' && playing) {
    streamChat.step = 'opening';
    cell._iframe.contentWindow.postMessage(
      { type: 'chzzk-mv-open-chat', frameName: FRAME_NAME }, new URL(holderUrl).origin);
  }

  const notice = box.querySelector('.chat-notice');
  frame.hidden  = streamChat.step !== 'open';
  notice.hidden = !frame.hidden;
  setText(notice, cell?._isOffline ? 'dash.chatOffline' : 'dash.chatWaiting');
}

// 채팅 자리에 페이지가 다 읽혔을 때. 자리를 잡아 둘 페이지였으면 이제 열 수 있고, 채팅이었으면 보여 준다
function advanceStreamChat(box) {
  if (streamChat?.step === 'preparing') streamChat.step = 'ready';
  else if (streamChat?.step === 'opening') streamChat.step = 'open';
  else return;
  showSelectedChat(box);
}

// 방송 칸의 재생이 시작됐거나, 칸을 다시 읽거나 비워 재생 전으로 돌아갔을 때
export function setStreamPlaying(cell, playing) {
  if (playing && cell._isPlaying) return;   // 딜레이 소식은 1초마다 온다
  cell._isPlaying = playing;

  const box = getCellBox(LAYOUT_CHAT_KEY);
  if (box && channelKey(cell.dataset) === selectedKey) showSelectedChat(box);
}

// ── 트리와 상자 맞추기 ──
function syncChatBox() {
  const box = getCellBox(LAYOUT_CHAT_KEY);
  if (hasLayoutChat(getLayoutTree())) {
    if (box) return;
    const created = createChatBox();
    setChatBox(LAYOUT_CHAT_KEY, created);
    stageEl.appendChild(created);
  } else if (box) {
    box.remove();
    deleteChatBox(LAYOUT_CHAT_KEY);
    streamChat = null;
  }
}

// ── 시작 ──
export function initChatPanel() {
  onLayoutReplaced(syncChatBox);
  showBtn.addEventListener('click', showChat);
}
