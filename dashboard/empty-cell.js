// ── 빈 칸 ──
//
// 채널 없이 자리만 차지하는 칸이다. 화면 일부를 비워 둔 채 다른 칸을 좁혀 둘 때 쓴다.
// 방송이 없으므로 조작 줄에는 손잡이와 닫기만 두고, 시청 목록과는 무관하다.
//
// 배치 트리에 빈 칸이 생기고 사라지는 규칙은 layout-tree.js가 맡는다.
// 여기서는 버튼과 상자, 그리고 트리를 고친 뒤 화면에 반영하는 일만 한다.

const addEmptyBtn = document.getElementById('btn-add-empty');

// ── 빈 칸 상자 만들기 ──
function createEmptyBox(emptyId) {
  const box = document.createElement('div');
  box.className = 'cell-box is-empty';
  // 자리가 정해지기 전까지는 감춰 둔다. 배치를 계산한 뒤 applyLayout이 펼친다.
  box.style.display = 'none';
  box.dataset.name = '빈 칸';   // 끌 때 마우스를 따라다니는 이름표

  const label = document.createElement('div');
  label.className = 'cell-empty-label';
  label.textContent = '빈 칸';
  box.appendChild(label);

  const toolbar = document.createElement('div');
  toolbar.className = 'cell-toolbar';
  toolbar.innerHTML = `
    <button class="cell-tool-btn btn-cell-grab" title="끌어서 자리 옮기기">⠿</button>
    <button class="cell-tool-btn btn-cell-remove" title="빈 칸 닫기">✕</button>
  `;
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
  const ids = collectLayoutEmptyIds(layoutTree);

  emptyBoxes.forEach((box, id) => {
    if (!ids.includes(id)) {
      box.remove();
      emptyBoxes.delete(id);
    }
  });

  ids.forEach(id => {
    if (emptyBoxes.has(id)) return;
    const box = createEmptyBox(id);
    emptyBoxes.set(id, box);
    stageEl.appendChild(box);
  });
}

// ── 빈 칸 추가 버튼 ──
// 좁혀 둘 채널이 없으면 빈 칸을 더할 이유가 없으므로 막는다.
function updateAddEmptyButton() {
  addEmptyBtn.disabled = loadedViewList.length === 0;
}

function addEmptyCell() {
  if (loadedViewList.length === 0 || !layoutTree) return;

  // 쪼갤 자리가 없으면 넣지 않는다
  const next = addLayoutEmpty(layoutTree, getStageRect());
  if (!next) return;

  layoutTree = next;
  syncEmptyBoxes();
  applyLayout();
  saveLayoutTree();
}

addEmptyBtn.addEventListener('click', addEmptyCell);

// ── 빈 칸 닫기 ──
// 그 자리는 형제 칸이 흡수한다. 채널이 아니므로 시청 목록은 건드리지 않는다.
function removeEmptyCell(emptyId) {
  layoutTree = removeLayoutChannel(layoutTree, emptyId);
  syncEmptyBoxes();
  applyOrClearLayout();
}
