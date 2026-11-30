import {
  ContactFieldKey,
  VisitingCardData,
  VisitingCardDocumentV2,
} from '../types/visitingCard';

export const STORAGE_KEY_V1 = 'qrstudio_visiting_card_v1';
export const STORAGE_KEY_V2 = 'qrstudio_visiting_card_v2';
export const MAX_UNDO_HISTORY = 30;

export const ALL_CONTACT_FIELDS: ContactFieldKey[] = [
  'phone',
  'email',
  'website',
  'address',
  'linkedin',
  'github',
  'twitter',
];

function deriveVisibleContactFields(card: Partial<VisitingCardData>): ContactFieldKey[] {
  const present = ALL_CONTACT_FIELDS.filter((key) => {
    const val = card[key];
    return typeof val === 'string' && val.trim().length > 0;
  });
  return present.length > 0 ? present : ['phone', 'email', 'website'];
}

/**
 * Normalize a v1 VisitingCardData payload (or partial v2) into a valid VisitingCardDocumentV2.
 */
export function migrateCardV1ToV2(
  raw: Partial<VisitingCardData> | Partial<VisitingCardDocumentV2> | null | undefined,
  defaults: VisitingCardData
): VisitingCardDocumentV2 {
  const base: VisitingCardData = {
    ...defaults,
    ...(raw || {}),
  };

  const rawV2 = raw as Partial<VisitingCardDocumentV2> | undefined;
  const visibleContactFields =
    Array.isArray(rawV2?.visibleContactFields) && rawV2.visibleContactFields.length > 0
      ? rawV2.visibleContactFields.filter((f): f is ContactFieldKey => ALL_CONTACT_FIELDS.includes(f))
      : deriveVisibleContactFields(base);

  return {
    ...base,
    schemaVersion: 2,
    elements: rawV2?.elements && typeof rawV2.elements === 'object' ? { ...rawV2.elements } : {},
    logoSizeMm: typeof rawV2?.logoSizeMm === 'number' ? rawV2.logoSizeMm : 12,
    visibleContactFields,
  };
}

/**
 * Load VisitingCardDocumentV2 from storage, migrating from v1 non-destructively if needed.
 */
export function loadVisitingCardFromStorage(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  defaults: VisitingCardData,
  initialOverride?: Partial<VisitingCardData>
): VisitingCardDocumentV2 {
  let parsed: Partial<VisitingCardData> | Partial<VisitingCardDocumentV2> | null = null;

  if (storage) {
    try {
      const v2Raw = storage.getItem(STORAGE_KEY_V2);
      if (v2Raw) {
        parsed = JSON.parse(v2Raw);
      } else {
        const v1Raw = storage.getItem(STORAGE_KEY_V1);
        if (v1Raw) {
          parsed = JSON.parse(v1Raw);
        }
      }
    } catch {
      parsed = null;
    }
  }

  const migrated = migrateCardV1ToV2(parsed, defaults);
  if (!initialOverride || Object.keys(initialOverride).length === 0) {
    return migrated;
  }

  return migrateCardV1ToV2({ ...migrated, ...initialOverride }, defaults);
}

/**
 * Persist VisitingCardDocumentV2 to v2 storage key.
 */
export function saveVisitingCardToStorage(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  card: VisitingCardDocumentV2
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY_V2, JSON.stringify(card));
    return true;
  } catch {
    return false;
  }
}

export interface CardHistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createCardHistory<T>(initial: T): CardHistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function pushCardHistory<T>(
  state: CardHistoryState<T>,
  nextPresent: T,
  maxHistory: number = MAX_UNDO_HISTORY
): CardHistoryState<T> {
  if (Object.is(state.present, nextPresent)) {
    return state;
  }
  const nextPast = [...state.past, state.present];
  const trimmedPast =
    nextPast.length > maxHistory ? nextPast.slice(nextPast.length - maxHistory) : nextPast;
  return {
    past: trimmedPast,
    present: nextPresent,
    future: [],
  };
}

export function undoCardHistory<T>(state: CardHistoryState<T>): CardHistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const nextPast = state.past.slice(0, -1);
  return {
    past: nextPast,
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoCardHistory<T>(state: CardHistoryState<T>): CardHistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  const nextFuture = state.future.slice(1);
  return {
    past: [...state.past, state.present],
    present: next,
    future: nextFuture,
  };
}
