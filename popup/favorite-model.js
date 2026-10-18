// ── 즐겨찾기 트리 계산 ──
// 트리를 읽고 고치는 계산만 한다. 저장소와 화면은 건드리지 않는다.

// ── 폴더 ID 생성 ──
export function generateFolderId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
}

// ── 트리에서 모든 channelId 수집 ──
export function collectAllChannelIds(node) {
  const ids = new Set((node.items || []).map(i => i.channelId));
  (node.folders || []).forEach(f => collectAllChannelIds(f).forEach(id => ids.add(id)));
  return ids;
}

// ── ID로 폴더 노드 탐색 ──
export function findFolderNode(node, id) {
  if (node.id === id) return node;
  for (const f of (node.folders || [])) {
    const found = findFolderNode(f, id);
    if (found) return found;
  }
  return null;
}

// ── 폴더의 부모 노드 탐색 ──
export function findParentOfFolder(node, folderId) {
  for (const f of (node.folders || [])) {
    if (f.id === folderId) return node;
    const found = findParentOfFolder(f, folderId);
    if (found) return found;
  }
  return null;
}

// ── 트리에서 항목 제거 ──
export function removeItemFromTree(node, channelId) {
  node.items = (node.items || []).filter(i => i.channelId !== channelId);
  (node.folders || []).forEach(f => removeItemFromTree(f, channelId));
}

// ── 트리에서 폴더 채취 (제거 후 반환) ──
export function extractFolderFromTree(node, folderId) {
  const idx = (node.folders || []).findIndex(f => f.id === folderId);
  if (idx !== -1) return node.folders.splice(idx, 1)[0];
  for (const f of (node.folders || [])) {
    const found = extractFolderFromTree(f, folderId);
    if (found) return found;
  }
  return null;
}

// ── 트리에서 폴더 제거 (하위 포함 일괄 삭제) ──
export function removeFolderFromTree(node, folderId) {
  const idx = (node.folders || []).findIndex(f => f.id === folderId);
  if (idx !== -1) { node.folders.splice(idx, 1); return true; }
  for (const f of (node.folders || [])) {
    if (removeFolderFromTree(f, folderId)) return true;
  }
  return false;
}
