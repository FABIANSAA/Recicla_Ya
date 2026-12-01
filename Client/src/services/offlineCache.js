const memoryStore = new Map();
const pendingQueue = [];

export function saveCache(key, value) {
  memoryStore.set(key, { value, savedAt: Date.now() });
}

export function readCache(key) {
  const entry = memoryStore.get(key);
  return entry ? entry.value : null;
}

export function enqueueAction(action) {
  pendingQueue.push({ ...action, queuedAt: Date.now() });
}

export function getQueuedActions() {
  return [...pendingQueue];
}

export function clearQueuedActions() {
  pendingQueue.length = 0;
}
