// ── 빈 칸 ──
//
// 채널 없이 자리만 차지하는 칸이다. 화면 일부를 비워 둔 채 다른 칸을 좁혀 둘 때 쓴다.
// 방송이 없으므로 조작 줄에는 손잡이와 닫기만 두고, 시청 목록과는 무관하다.
//
// 배치 트리에 빈 칸이 생기고 사라지는 규칙은 배치 계산이 맡는다.
// 여기서는 버튼과 상자를 다루고, 새 배치를 배치 반영에 넘긴다.

import { stageEl } from './dom.js';
import {
  setEmptyBox, hasEmptyBox, deleteEmptyBox, forEachEmptyBox, channelBoxCount
} from './cell-boxes.js';
import { collectLayoutEmptyIds, removeLayoutChannel, addLayoutEmpty } from './layout-tree.js';
import { getLayoutTree, commitLayout, getStageRect, onLayoutReplaced } from './layout-view.js';
import { startCellDrag } from './layout-drag.js';
import { setText, applyI18n } from '../shared/i18n.js';

const addEmptyBtn = document.getElementById('btn-add-empty');

// ── 빈 칸 상자 만들기 ──
function createEmptyBox(emptyId) {
  const box = document.createElement('div');
  box.className = 'cell-box is-empty';
  // 자리가 정해지기 전까지는 감춰 둔다. 배치를 계산한 뒤 배치 반영이 펼친다.
  box.style.display = 'none';

  const label = document.createElement('div');
  label.className = 'cell-empty-label';
  setText(label, 'dash.emptyCell');
  box.appendChild(label);

  const toolbar = document.createElement('div');
  toolbar.className = 'cell-toolbar';
  toolbar.innerHTML = `
    <button class="cell-tool-btn btn-cell-grab" data-i18n-title="dash.grab">⠿</button>
    <button class="cell-tool-btn btn-cell-remove" data-i18n-title="dash.closeEmpty">✕</button>
  `;
  applyI18n(toolbar);
  toolbar.querySelector('.btn-cell-grab').addEventListener('mousedown', (e) => {
    startCellDrag(e, emptyId);
  });
  toolbar.querySelector('.btn-cell-remove').addEventListener('click', (e) => {
    e.stopPropagation();
    removeEmptyCell(emptyId);
  });
  box.appendChild(toolbar);

  return box;
}

// ── 트리에 든 빈 칸과 상자 맞추기 ──
// 트리에 없는 상자는 버리고, 상자가 없는 빈 칸은 새로 만든다.
function syncEmptyBoxes() {
  const ids = collectLayoutEmptyIds(getLayoutTree());

  const stale = [];
  forEachEmptyBox((box, id) => {
    if (!ids.includes(id)) {
      box.remove();
      stale.push(id);
    }
  });
  stale.forEach(deleteEmptyBox);

  ids.forEach(id => {
    if (hasEmptyBox(id)) return;
    const box = createEmptyBox(id);
    setEmptyBox(id, box);
    stageEl.appendChild(box);
  });
}

// ── 빈 칸 추가 버튼 ──
// 좁혀 둘 채널이 없으면 빈 칸을 더할 이유가 없으므로 막는다.
export function updateAddEmptyButton() {
  addEmptyBtn.disabled = channelBoxCount() === 0;
}

function addEmptyCell() {
  if (channelBoxCount() === 0 || !getLayoutTree()) return;

  // 쪼갤 자리가 없으면 넣지 않는다
  const next = addLayoutEmpty(getLayoutTree(), getStageRect());
  if (!next) return;

  commitLayout(next);
}

// ── 빈 칸 닫기 ──
// 그 자리는 형제 칸이 흡수한다. 채널이 아니므로 시청 목록은 건드리지 않는다.
function removeEmptyCell(emptyId) {
  commitLayout(removeLayoutChannel(getLayoutTree(), emptyId));
}

// ── 시작 ──
// 배치가 통째로 바뀔 때마다 빈 칸 상자를 트리에 맞춘다.
export function initEmptyCells() {
  onLayoutReplaced(syncEmptyBoxes);
  addEmptyBtn.addEventListener('click', addEmptyCell);
}
