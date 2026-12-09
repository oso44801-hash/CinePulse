import type { LibraryItem } from '../types';

const STORAGE_KEY = 'cinepulse_library_v1';

export function loadLocalLibrary(): Record<string, LibraryItem> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<LibraryItem>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, LibraryItem> = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      clean[id] = {
        userId: 'local',
        titleId: id,
        inMyList: Boolean(entry.inMyList),
        progressPercent: Math.min(100, Math.max(0, Number(entry.progressPercent || 0))),
        lastPositionSec: Math.max(0, Number(entry.lastPositionSec || 0)),
        durationSec: Math.max(0, Number(entry.durationSec || 0)),
        lastWatchedAtMs: typeof entry.lastWatchedAtMs === 'number' ? entry.lastWatchedAtMs : null,
        createdAtMs: typeof entry.createdAtMs === 'number' ? entry.createdAtMs : Date.now(),
        updatedAtMs: typeof entry.updatedAtMs === 'number' ? entry.updatedAtMs : Date.now(),
      };
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveLocalLibrary(map: Record<string, LibraryItem>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function toggleLocalMyList(
  prev: Record<string, LibraryItem>,
  titleId: string,
): { next: Record<string, LibraryItem>; added: boolean } {
  const now = Date.now();
  const current = prev[titleId];
  const nextVal = !(current?.inMyList ?? false);
  const next = { ...prev };

  if (!current) {
    next[titleId] = {
      userId: 'local',
      titleId,
      inMyList: true,
      progressPercent: 0,
      lastPositionSec: 0,
      durationSec: 0,
      lastWatchedAtMs: null,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } else if (!nextVal && current.progressPercent <= 0) {
    delete next[titleId];
  } else {
    next[titleId] = {
      ...current,
      inMyList: nextVal,
      updatedAtMs: now,
    };
  }

  saveLocalLibrary(next);
  return { next, added: nextVal };
}

export function updateLocalWatchProgress(
  prev: Record<string, LibraryItem>,
  titleId: string,
  progress: { progressPercent: number; lastPositionSec: number; durationSec: number },
): Record<string, LibraryItem> {
  const now = Date.now();
  const pct = Math.min(100, Math.max(0, Math.round(progress.progressPercent * 10) / 10));
  const pos = Math.max(0, Math.round(progress.lastPositionSec));
  const dur = Math.max(0, Math.round(progress.durationSec));
  const current = prev[titleId];
  const next = { ...prev };

  if (!current) {
    if (pct <= 0) return prev;
    next[titleId] = {
      userId: 'local',
      titleId,
      inMyList: false,
      progressPercent: pct,
      lastPositionSec: pos,
      durationSec: dur,
      lastWatchedAtMs: now,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } else if (pct <= 0 && !current.inMyList) {
    delete next[titleId];
  } else {
    next[titleId] = {
      ...current,
      progressPercent: pct,
      lastPositionSec: pos,
      durationSec: dur,
      lastWatchedAtMs: pct > 0 ? now : null,
      updatedAtMs: now,
    };
  }

  saveLocalLibrary(next);
  return next;
}
