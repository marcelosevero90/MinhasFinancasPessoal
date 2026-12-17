import {
  collection,
  doc,
  Firestore,
  getDoc,
  getDocs,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
import { CREDIT_CARD_ACCOUNTS } from '../data/categories';
import { DEFAULT_TEMPLATES } from '../data/defaultItems';
import {
  AppData,
  CardPurchase,
  CreditCardAccount,
  ItemTemplate,
  MonthData,
  ThemePreference,
} from '../types/finance';
import { getCreditCards, normalizeEntry } from './storage';

const DEVICE_ID_KEY = 'minhas_financas_device_id';

export function getLocalDeviceId(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(DEVICE_ID_KEY);
      if (existing) return existing;
      const generated =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `dev-${crypto.randomUUID()}`
          : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      window.localStorage.setItem(DEVICE_ID_KEY, generated);
      return generated;
    }
  } catch {
    // ignore
  }
  return 'dev-server';
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export interface CloudDiff {
  metaChanged: boolean;
  changedMonths: string[];
  removedMonths: string[];
}

export function computeCloudDiff(prev: AppData | null, next: AppData): CloudDiff {
  if (!prev) {
    return {
      metaChanged: true,
      changedMonths: Object.keys(next.months).sort(),
      removedMonths: [],
    };
  }

  const metaChanged =
    JSON.stringify({
      templates: prev.templates,
      creditCards: getCreditCards(prev),
      theme: prev.theme,
      sicrediDec2026Seeded: Boolean(prev.sicrediDec2026Seeded),
    }) !==
    JSON.stringify({
      templates: next.templates,
      creditCards: getCreditCards(next),
      theme: next.theme,
      sicrediDec2026Seeded: Boolean(next.sicrediDec2026Seeded),
    });

  const changedMonths: string[] = [];
  for (const mKey of Object.keys(next.months).sort()) {
    const prevMonth = prev.months[mKey];
    const nextMonth = next.months[mKey];
    if (!prevMonth || JSON.stringify(prevMonth) !== JSON.stringify(nextMonth)) {
      changedMonths.push(mKey);
    }
  }

  const removedMonths = Object.keys(prev.months)
    .filter((mKey) => !next.months[mKey])
    .sort();

  return { metaChanged, changedMonths, removedMonths };
}

export function assembleAppDataFromCloud(
  metaDoc: Record<string, unknown>,
  monthDocs: Array<Record<string, unknown>>,
): AppData {
  const rawTemplates = Array.isArray(metaDoc.templates) ? metaDoc.templates : [];
  const templates: ItemTemplate[] =
    rawTemplates.length > 0
      ? rawTemplates.map((t) => {
          const obj = t as Partial<ItemTemplate>;
          return {
            id: String(obj.id || 'tpl-item'),
            name: String(obj.name || 'Item'),
            type: obj.type === 'income' ? 'income' : 'expense',
            categoryId: String(obj.categoryId || (obj.type === 'income' ? 'extras' : 'familia')),
            isRecurring: Boolean(obj.isRecurring),
          };
        })
      : DEFAULT_TEMPLATES.map((t) => ({ ...t }));

  const rawCards = Array.isArray(metaDoc.creditCards) ? metaDoc.creditCards : null;
  const creditCards: CreditCardAccount[] = rawCards
    ? rawCards.map((c) => {
        const obj = c as Partial<CreditCardAccount>;
        return {
          templateId: String(obj.templateId || 'tpl-card'),
          name: String(obj.name || 'Cartão'),
          shortName: String(obj.shortName || obj.name || 'Cartão'),
          color: String(obj.color || '#8b5cf6'),
        };
      })
    : CREDIT_CARD_ACCOUNTS.map((c) => ({ ...c }));

  const theme: ThemePreference =
    metaDoc.theme === 'light' || metaDoc.theme === 'dark' ? metaDoc.theme : 'system';

  const months: Record<string, MonthData> = {};
  for (const mDoc of monthDocs) {
    const mKey = typeof mDoc.monthKey === 'string' ? mDoc.monthKey : '';
    if (!/^\d{4}-\d{2}$/.test(mKey)) continue;
    const rawEntries = Array.isArray(mDoc.entries) ? mDoc.entries : [];
    const rawPurchases = Array.isArray(mDoc.cardPurchases) ? mDoc.cardPurchases : [];
    months[mKey] = {
      monthKey: mKey,
      entries: rawEntries.map((e) => normalizeEntry(e as Record<string, unknown>)),
      cardPurchases: rawPurchases as CardPurchase[],
    };
  }

  return {
    version: 1,
    templates,
    months,
    creditCards,
    sicrediDec2026Seeded: metaDoc.sicrediDec2026Seeded ? true : undefined,
    theme,
  };
}

function buildMetaPayload(data: AppData, now: string, deviceId: string): Record<string, unknown> {
  return stripUndefined({
    version: 1,
    templates: data.templates,
    creditCards: getCreditCards(data),
    theme: data.theme,
    ...(data.sicrediDec2026Seeded !== undefined
      ? { sicrediDec2026Seeded: Boolean(data.sicrediDec2026Seeded) }
      : {}),
    updatedAt: now,
    updatedByDeviceId: deviceId,
  });
}

function buildMonthPayload(month: MonthData, now: string, deviceId: string): Record<string, unknown> {
  return stripUndefined({
    monthKey: month.monthKey,
    entries: month.entries,
    cardPurchases: month.cardPurchases ?? [],
    updatedAt: now,
    updatedByDeviceId: deviceId,
  });
}

export async function uploadAppDataToCloud(
  db: Firestore,
  uid: string,
  data: AppData,
): Promise<void> {
  const now = new Date().toISOString();
  const deviceId = getLocalDeviceId();
  const batch = writeBatch(db);

  const metaRef = doc(db, 'users', uid, 'finance', 'meta');
  batch.set(metaRef, buildMetaPayload(data, now, deviceId));

  const existingSnap = await getDocs(collection(db, 'users', uid, 'months'));
  for (const snapDoc of existingSnap.docs) {
    if (!data.months[snapDoc.id]) {
      batch.delete(snapDoc.ref);
    }
  }

  for (const mKey of Object.keys(data.months)) {
    const mRef = doc(db, 'users', uid, 'months', mKey);
    batch.set(mRef, buildMonthPayload(data.months[mKey]!, now, deviceId));
  }

  await batch.commit();
}

export async function syncChangedDataToCloud(
  db: Firestore,
  uid: string,
  prev: AppData | null,
  next: AppData,
): Promise<void> {
  const diff = computeCloudDiff(prev, next);
  if (!diff.metaChanged && diff.changedMonths.length === 0 && diff.removedMonths.length === 0) {
    return;
  }

  const now = new Date().toISOString();
  const deviceId = getLocalDeviceId();
  const batch = writeBatch(db);

  if (diff.metaChanged) {
    batch.set(doc(db, 'users', uid, 'finance', 'meta'), buildMetaPayload(next, now, deviceId));
  }

  for (const mKey of diff.changedMonths) {
    const month = next.months[mKey];
    if (month) {
      batch.set(doc(db, 'users', uid, 'months', mKey), buildMonthPayload(month, now, deviceId));
    }
  }

  for (const mKey of diff.removedMonths) {
    batch.delete(doc(db, 'users', uid, 'months', mKey));
  }

  await batch.commit();
}

export function subscribeCloudAppData(
  db: Firestore,
  uid: string,
  callbacks: {
    onRemoteData: (data: AppData) => void;
    onCloudEmpty: () => void;
    onError: (message: string) => void;
  },
): () => void {
  let cancelled = false;
  let unsubMeta: (() => void) | null = null;
  let unsubMonths: (() => void) | null = null;
  const localDeviceId = getLocalDeviceId();

  let latestMetaDoc: Record<string, unknown> | null = null;
  let latestMonthDocs = new Map<string, Record<string, unknown>>();

  const emitAssembled = () => {
    if (!latestMetaDoc) return;
    const assembled = assembleAppDataFromCloud(
      latestMetaDoc,
      Array.from(latestMonthDocs.values()),
    );
    callbacks.onRemoteData(assembled);
  };

  void (async () => {
    try {
      const metaRef = doc(db, 'users', uid, 'finance', 'meta');
      const monthsCol = collection(db, 'users', uid, 'months');

      const [metaSnap, monthsSnap] = await Promise.all([getDoc(metaRef), getDocs(monthsCol)]);
      if (cancelled) return;

      if (!metaSnap.exists()) {
        callbacks.onCloudEmpty();
        return;
      }

      latestMetaDoc = metaSnap.data() as Record<string, unknown>;
      latestMonthDocs = new Map();
      for (const d of monthsSnap.docs) {
        latestMonthDocs.set(d.id, d.data() as Record<string, unknown>);
      }
      emitAssembled();

      unsubMeta = onSnapshot(
        metaRef,
        (snap) => {
          if (cancelled || !snap.exists()) return;
          if (snap.metadata.hasPendingWrites) return;
          const d = snap.data() as Record<string, unknown>;
          if (d.updatedByDeviceId === localDeviceId) return;
          latestMetaDoc = d;
          emitAssembled();
        },
        (err) => {
          if (!cancelled) callbacks.onError(err.message);
        },
      );

      unsubMonths = onSnapshot(
        monthsCol,
        (snap) => {
          if (cancelled) return;
          if (snap.metadata.hasPendingWrites) return;
          let hasRemoteChange = false;
          for (const change of snap.docChanges()) {
            const d = change.doc.data() as Record<string, unknown>;
            if (d.updatedByDeviceId === localDeviceId) continue;
            if (change.type === 'removed') {
              latestMonthDocs.delete(change.doc.id);
              hasRemoteChange = true;
            } else {
              latestMonthDocs.set(change.doc.id, d);
              hasRemoteChange = true;
            }
          }
          if (hasRemoteChange) {
            emitAssembled();
          }
        },
        (err) => {
          if (!cancelled) callbacks.onError(err.message);
        },
      );
    } catch (err) {
      if (!cancelled) {
        callbacks.onError(err instanceof Error ? err.message : 'Erro ao conectar no Firestore.');
      }
    }
  })();

  return () => {
    cancelled = true;
    unsubMeta?.();
    unsubMonths?.();
  };
}
