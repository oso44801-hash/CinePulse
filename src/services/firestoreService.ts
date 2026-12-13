import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_SETTINGS,
  LIMITS,
  makeSafeDocId,
  sanitizeUrlOrEmpty,
  type AccentPalette,
  type AccentTone,
  type AdminDelegate,
  type DefaultPlaybackMode,
  type GlobalSettings,
  type LibraryItem,
  type MediaType,
  type PlaybackMode,
  type TitleFormInput,
  type TitleRecord,
  type TitleStatus,
} from '../types';
import { SAMPLE_CATALOG_ENTRIES } from '../data/sampleCatalog';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function clampNum(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
}

function sanitizeGenres(raw: string[]): string[] {
  return Array.from(
    new Set(
      raw
        .map((g) => String(g || '').trim().slice(0, LIMITS.genreMaxLen))
        .filter((g) => g.length > 0),
    ),
  ).slice(0, LIMITS.genresMaxCount);
}

function normalizeTitlePayload(input: TitleFormInput) {
  const mediaType: MediaType = input.mediaType === 'series' ? 'series' : 'movie';
  const playbackMode: PlaybackMode = ['default', 'native', 'embed', 'external'].includes(input.playbackMode)
    ? input.playbackMode
    : 'default';
  const status: TitleStatus = input.status === 'draft' ? 'draft' : 'published';
  const accentTone: AccentTone = ['slate', 'emerald', 'crimson', 'amber'].includes(input.accentTone)
    ? input.accentTone
    : 'slate';
  const title = input.title.trim().slice(0, LIMITS.titleMax) || 'Sin título';
  const watchLabel = input.watchLabel.trim().slice(0, LIMITS.watchLabelMax) || 'Ver ahora';

  return {
    title,
    originalTitle: (input.originalTitle || title).trim().slice(0, LIMITS.originalTitleMax),
    mediaType,
    synopsis: input.synopsis.trim().slice(0, LIMITS.synopsisMax),
    year: clampInt(Number(input.year) || new Date().getFullYear(), LIMITS.yearMin, LIMITS.yearMax),
    rating: clampNum(Number(input.rating) || 0, 0, 10),
    ageRating: (input.ageRating || '+12').trim().slice(0, LIMITS.ageRatingMax),
    runtimeLabel: input.runtimeLabel.trim().slice(0, LIMITS.runtimeMax),
    genres: sanitizeGenres(input.genres || []),
    posterUrl: sanitizeUrlOrEmpty(input.posterUrl || ''),
    backdropUrl: sanitizeUrlOrEmpty(input.backdropUrl || ''),
    trailerUrl: sanitizeUrlOrEmpty(input.trailerUrl || ''),
    watchUrl: sanitizeUrlOrEmpty(input.watchUrl || ''),
    watchLabel,
    serverName: input.serverName.trim().slice(0, LIMITS.serverNameMax),
    playbackMode,
    status,
    featuredHero: Boolean(input.featuredHero),
    isTrending: Boolean(input.isTrending),
    isNewRelease: Boolean(input.isNewRelease),
    isOriginal: Boolean(input.isOriginal),
    isForYou: Boolean(input.isForYou),
    isHiddenGem: Boolean(input.isHiddenGem),
    isShortWatch: Boolean(input.isShortWatch),
    isDailyPick: Boolean(input.isDailyPick),
    top10Rank: clampInt(Number(input.top10Rank) || 0, 0, 10),
    tmdbId: clampInt(Number(input.tmdbId) || 0, 0, 999999999),
    accentTone,
  };
}

function mapTitleDoc(id: string, data: Record<string, unknown>): TitleRecord {
  return {
    id,
    title: String(data.title || ''),
    originalTitle: String(data.originalTitle || ''),
    mediaType: data.mediaType === 'series' ? 'series' : 'movie',
    synopsis: String(data.synopsis || ''),
    year: Number(data.year || new Date().getFullYear()),
    rating: Number(data.rating || 0),
    ageRating: String(data.ageRating || '+12'),
    runtimeLabel: String(data.runtimeLabel || ''),
    genres: Array.isArray(data.genres) ? data.genres.map(String) : [],
    posterUrl: String(data.posterUrl || ''),
    backdropUrl: String(data.backdropUrl || ''),
    trailerUrl: String(data.trailerUrl || ''),
    watchUrl: String(data.watchUrl || ''),
    watchLabel: String(data.watchLabel || 'Ver ahora'),
    serverName: String(data.serverName || ''),
    playbackMode: (['default', 'native', 'embed', 'external'].includes(String(data.playbackMode))
      ? data.playbackMode
      : 'default') as PlaybackMode,
    status: data.status === 'draft' ? 'draft' : 'published',
    featuredHero: Boolean(data.featuredHero),
    isTrending: Boolean(data.isTrending),
    isNewRelease: Boolean(data.isNewRelease),
    isOriginal: Boolean(data.isOriginal),
    isForYou: Boolean(data.isForYou),
    isHiddenGem: Boolean(data.isHiddenGem),
    isShortWatch: Boolean(data.isShortWatch),
    isDailyPick: Boolean(data.isDailyPick),
    top10Rank: Number(data.top10Rank || 0),
    tmdbId: Number(data.tmdbId || 0),
    accentTone: (['slate', 'emerald', 'crimson', 'amber'].includes(String(data.accentTone))
      ? data.accentTone
      : 'slate') as AccentTone,
    createdBy: String(data.createdBy || ''),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function ensureUserRootDoc(uid: string, displayName: string): Promise<void> {
  if (!LIMITS.idPattern.test(uid)) return;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const safeName = (displayName || 'Usuario').trim().slice(0, LIMITS.displayNameMax);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== safeName) {
      await updateDoc(ref, {
        displayName: safeName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkDelegatedAdmin(uid: string): Promise<boolean> {
  if (!LIMITS.idPattern.test(uid)) return false;
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeSettings(
  onData: (settings: GlobalSettings) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'settings/global';
  return onSnapshot(
    doc(db, 'settings', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_SETTINGS);
        return;
      }
      const d = snap.data();
      const palette: AccentPalette = ['emerald', 'crimson', 'amber'].includes(String(d.accentPalette))
        ? (d.accentPalette as AccentPalette)
        : 'emerald';
      const defaultPlaybackMode: DefaultPlaybackMode = ['native', 'embed', 'external'].includes(
        String(d.defaultPlaybackMode),
      )
        ? (d.defaultPlaybackMode as DefaultPlaybackMode)
        : 'native';

      onData({
        ...DEFAULT_SETTINGS,
        appName: String(d.appName || DEFAULT_SETTINGS.appName),
        subtitle: String(d.subtitle ?? DEFAULT_SETTINGS.subtitle),
        announcementText: String(d.announcementText || ''),
        announcementEnabled: Boolean(d.announcementEnabled),
        accentPalette: palette,
        defaultPlaybackMode,
        showContinueWatching: d.showContinueWatching !== false,
        showTrending: d.showTrending !== false,
        showNewReleases: d.showNewReleases !== false,
        showTop10: d.showTop10 !== false,
        showOriginals: d.showOriginals !== false,
        maintenanceMode: Boolean(d.maintenanceMode),
        maintenanceMessage: String(d.maintenanceMessage || DEFAULT_SETTINGS.maintenanceMessage),
        updatedBy: String(d.updatedBy || ''),
        updatedAtMs: toMillis(d.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveGlobalSettings(
  input: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>,
  adminUid: string,
): Promise<void> {
  const path = 'settings/global';
  const ref = doc(db, 'settings', 'global');
  const payload = {
    appName: (input.appName.trim() || 'CinePulse').slice(0, LIMITS.appNameMax),
    subtitle: input.subtitle.trim().slice(0, LIMITS.subtitleMax),
    announcementText: input.announcementText.trim().slice(0, LIMITS.announcementMax),
    announcementEnabled: Boolean(input.announcementEnabled),
    accentPalette: (['emerald', 'crimson', 'amber'].includes(input.accentPalette)
      ? input.accentPalette
      : 'emerald') as AccentPalette,
    defaultPlaybackMode: (['native', 'embed', 'external'].includes(input.defaultPlaybackMode)
      ? input.defaultPlaybackMode
      : 'native') as DefaultPlaybackMode,
    showContinueWatching: Boolean(input.showContinueWatching),
    showTrending: Boolean(input.showTrending),
    showNewReleases: Boolean(input.showNewReleases),
    showTop10: Boolean(input.showTop10),
    showOriginals: Boolean(input.showOriginals),
    maintenanceMode: Boolean(input.maintenanceMode),
    maintenanceMessage: input.maintenanceMessage.trim().slice(0, LIMITS.maintenanceMsgMax),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeTitles(
  isAdmin: boolean,
  onData: (titles: TitleRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'titles';
  const q = isAdmin
    ? query(collection(db, 'titles'), limit(250))
    : query(collection(db, 'titles'), where('status', '==', 'published'), limit(250));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapTitleDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || b.updatedAtMs) - (a.createdAtMs || a.updatedAtMs));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createTitle(input: TitleFormInput, adminUid: string, customId?: string): Promise<string> {
  const id = customId && LIMITS.idPattern.test(customId) ? customId : makeSafeDocId('title', input.title);
  const path = `titles/${id}`;
  const clean = normalizeTitlePayload(input);
  try {
    await setDoc(doc(db, 'titles', id), {
      ...clean,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTitleFull(id: string, input: TitleFormInput): Promise<void> {
  const path = `titles/${id}`;
  const clean = normalizeTitlePayload(input);
  try {
    await updateDoc(doc(db, 'titles', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTitleQuickLink(
  id: string,
  fields: { watchUrl: string; watchLabel: string; serverName: string; playbackMode: PlaybackMode },
): Promise<void> {
  const path = `titles/${id}`;
  const playbackMode: PlaybackMode = ['default', 'native', 'embed', 'external'].includes(fields.playbackMode)
    ? fields.playbackMode
    : 'default';
  try {
    await updateDoc(doc(db, 'titles', id), {
      watchUrl: sanitizeUrlOrEmpty(fields.watchUrl),
      watchLabel: (fields.watchLabel.trim() || 'Ver ahora').slice(0, LIMITS.watchLabelMax),
      serverName: fields.serverName.trim().slice(0, LIMITS.serverNameMax),
      playbackMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTitleStatus(id: string, nextStatus: TitleStatus): Promise<void> {
  const path = `titles/${id}`;
  try {
    await updateDoc(doc(db, 'titles', id), {
      status: nextStatus === 'draft' ? 'draft' : 'published',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTitle(id: string): Promise<void> {
  const path = `titles/${id}`;
  try {
    await deleteDoc(doc(db, 'titles', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchCreateTitles(inputs: TitleFormInput[], adminUid: string): Promise<number> {
  const CHUNK = 40;
  let created = 0;
  try {
    for (let i = 0; i < inputs.length; i += CHUNK) {
      const slice = inputs.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const item of slice) {
        const id = makeSafeDocId('tmdb', item.title);
        const clean = normalizeTitlePayload(item);
        batch.set(doc(db, 'titles', id), {
          ...clean,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      created += slice.length;
    }
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'titles (batch)');
  }
}

export async function seedSampleCatalog(adminUid: string): Promise<number> {
  const path = 'titles (seed)';
  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const entry of SAMPLE_CATALOG_ENTRIES) {
      const ref = doc(db, 'titles', entry.id);
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
      const clean = normalizeTitlePayload(entry.data);
      batch.set(ref, {
        ...clean,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserLibrary(
  uid: string,
  onData: (map: Record<string, LibraryItem>) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/library`;
  const q = query(collection(db, 'users', uid, 'library'), where('userId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const next: Record<string, LibraryItem> = {};
      for (const d of snap.docs) {
        const raw = d.data();
        next[d.id] = {
          userId: String(raw.userId || uid),
          titleId: String(raw.titleId || d.id),
          inMyList: Boolean(raw.inMyList),
          progressPercent: Number(raw.progressPercent || 0),
          lastPositionSec: Number(raw.lastPositionSec || 0),
          durationSec: Number(raw.durationSec || 0),
          lastWatchedAtMs: raw.lastWatchedAt ? toMillis(raw.lastWatchedAt) : null,
          createdAtMs: toMillis(raw.createdAt),
          updatedAtMs: toMillis(raw.updatedAt),
        };
      }
      onData(next);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function toggleMyListItem(
  uid: string,
  titleId: string,
  currentItem: LibraryItem | undefined,
): Promise<boolean> {
  const path = `users/${uid}/library/${titleId}`;
  const ref = doc(db, 'users', uid, 'library', titleId);
  const nextVal = !(currentItem?.inMyList ?? false);
  try {
    if (!currentItem) {
      await setDoc(ref, {
        userId: uid,
        titleId,
        inMyList: true,
        progressPercent: 0,
        lastPositionSec: 0,
        durationSec: 0,
        lastWatchedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    }
    if (!nextVal && currentItem.progressPercent <= 0) {
      await deleteDoc(ref);
      return false;
    }
    await updateDoc(ref, {
      inMyList: nextVal,
      updatedAt: serverTimestamp(),
    });
    return nextVal;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveWatchProgress(
  uid: string,
  titleId: string,
  currentItem: LibraryItem | undefined,
  progress: { progressPercent: number; lastPositionSec: number; durationSec: number },
): Promise<void> {
  const path = `users/${uid}/library/${titleId}`;
  const ref = doc(db, 'users', uid, 'library', titleId);
  const pct = clampNum(progress.progressPercent, 0, 100);
  const pos = clampNum(progress.lastPositionSec, 0, 86400);
  const dur = clampNum(progress.durationSec, 0, 86400);

  try {
    if (!currentItem) {
      if (pct <= 0) return;
      await setDoc(ref, {
        userId: uid,
        titleId,
        inMyList: false,
        progressPercent: pct,
        lastPositionSec: pos,
        durationSec: dur,
        lastWatchedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    if (pct <= 0 && !currentItem.inMyList) {
      await deleteDoc(ref);
      return;
    }
    await updateDoc(ref, {
      progressPercent: pct,
      lastPositionSec: pos,
      durationSec: dur,
      lastWatchedAt: pct > 0 ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeAdminDelegates(
  onData: (admins: AdminDelegate[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'admins';
  const q = query(collection(db, 'admins'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const raw = d.data();
        return {
          uid: String(raw.uid || d.id),
          label: String(raw.label || ''),
          email: String(raw.email || ''),
          addedBy: String(raw.addedBy || ''),
          addedAtMs: toMillis(raw.addedAt),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function addAdminDelegate(
  uid: string,
  label: string,
  email: string,
  addedByUid: string,
): Promise<void> {
  const cleanUid = uid.trim();
  if (!LIMITS.idPattern.test(cleanUid) || cleanUid.length > LIMITS.idMax) {
    throw new Error('El UID solo puede contener letras, números, guiones y guiones bajos.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      label: label.trim().slice(0, LIMITS.adminLabelMax),
      email: email.trim().slice(0, LIMITS.adminEmailMax),
      addedBy: addedByUid,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminDelegate(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
