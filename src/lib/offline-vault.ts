export interface OfflineNoteItem {
  id: string;
  category: "LENS" | "FORMULA" | "NOTE" | "ROADMAP";
  subject: string;
  title: string;
  body: string;
  examTip?: string;
  savedAt: string;
}

export interface MistakeItem {
  id: string;
  subject: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  selectedIndex: number;
  explanation: string;
  shortcut?: string;
  savedAt: string;
}

const OFFLINE_KEY = "gurucool_offline_vault_v1";
const MISTAKE_KEY = "gurucool_mistake_notebook_v1";

export function getOfflineItems(): OfflineNoteItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(OFFLINE_KEY);
    return raw ? (JSON.parse(raw) as OfflineNoteItem[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineItem(item: Omit<OfflineNoteItem, "id" | "savedAt">): OfflineNoteItem {
  const existing = getOfflineItems();
  const next: OfflineNoteItem = {
    ...item,
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  const deduped = [next, ...existing.filter((x) => x.title !== item.title)].slice(0, 80);
  try {
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(deduped));
  } catch {}
  return next;
}

export function removeOfflineItem(id: string): OfflineNoteItem[] {
  const next = getOfflineItems().filter((x) => x.id !== id);
  try {
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getMistakeItems(): MistakeItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(MISTAKE_KEY);
    return raw ? (JSON.parse(raw) as MistakeItem[]) : [];
  } catch {
    return [];
  }
}

export function addMistakeItems(items: Omit<MistakeItem, "id" | "savedAt">[]): MistakeItem[] {
  const existing = getMistakeItems();
  const existingSet = new Set(existing.map((e) => e.question.trim().toLowerCase()));
  const fresh: MistakeItem[] = [];

  for (const item of items) {
    const key = item.question.trim().toLowerCase();
    if (!existingSet.has(key)) {
      existingSet.add(key);
      fresh.push({
        ...item,
        id: `mst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        savedAt: new Date().toISOString(),
      });
    }
  }

  const merged = [...fresh, ...existing].slice(0, 120);
  try {
    localStorage.setItem(MISTAKE_KEY, JSON.stringify(merged));
  } catch {}
  return merged;
}

export function removeMistakeItem(id: string): MistakeItem[] {
  const next = getMistakeItems().filter((x) => x.id !== id);
  try {
    localStorage.setItem(MISTAKE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}
