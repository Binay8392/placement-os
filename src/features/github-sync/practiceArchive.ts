export type PracticeSource = 'SQL' | 'War-Room' | 'Coding-Lab';
export type PracticeLanguage = 'sql' | 'javascript' | 'typescript' | 'python' | 'cpp' | 'c' | 'java';
export interface PracticeRecord {
  source: PracticeSource;
  id: string;
  language: PracticeLanguage;
  code: string;
  submitted?: { code: string; status: string };
}
const SOURCES = ['SQL', 'War-Room', 'Coding-Lab'];
const LANGUAGES = ['sql','javascript','typescript','python','cpp','c','java'];
const validId = (id: string) => /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(id);
const validCode = (v: unknown): v is string => typeof v === 'string' && v.length <= 60000;
const prefix = (uid: string) => 'preptrack-archive-v1:' + encodeURIComponent(uid) + ':';
const key = (uid: string, source: PracticeSource, id: string, language: PracticeLanguage) => prefix(uid) + source + ':' + id + ':' + language;

export function readPracticeRecords(uid: string, storage: Storage = localStorage): PracticeRecord[] {
  if (!uid || uid === 'guest') return [];
  const entries: PracticeRecord[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (!k?.startsWith(prefix(uid))) continue;
      try {
        const rec = JSON.parse(storage.getItem(k) || 'null') as PracticeRecord;
        if (!rec || !SOURCES.includes(rec.source) || !validId(rec.id) || !LANGUAGES.includes(rec.language) ||
          !validCode(rec.code) || key(uid, rec.source, rec.id, rec.language) !== k) continue;
        if (rec.submitted && (!validCode(rec.submitted.code) || typeof rec.submitted.status !== 'string')) delete rec.submitted;
        entries.push(rec);
      } catch { /* ignore malformed entries */ }
    }
  } catch { /* browser storage is optional */ }
  return entries;
}

export function readPracticeDraft(uid: string, source: PracticeSource, id: string, language: PracticeLanguage): string | undefined {
  try {
    const entry = JSON.parse(localStorage.getItem(key(uid, source, id, language)) || 'null');
    return validCode(entry?.code) ? entry.code : undefined;
  } catch { return undefined; }
}

export function savePracticeDraft(uid: string, source: PracticeSource, id: string, language: PracticeLanguage, code: string, status?: string): boolean {
  if (!uid || uid === 'guest' || !validId(id) || !SOURCES.includes(source) || !LANGUAGES.includes(language) || !validCode(code)) return false;
  try {
    const k = key(uid, source, id, language);
    let old: PracticeRecord | null = null;
    try { old = JSON.parse(localStorage.getItem(k) || 'null'); } catch { /* recover corrupted draft */ }
    const record: PracticeRecord = {source,id,language,code};
    if (status) record.submitted = {code,status};
    else if (old?.submitted && validCode(old.submitted.code) && typeof old.submitted.status === 'string') record.submitted = old.submitted;
    localStorage.setItem(k,JSON.stringify(record));
    return true;
  } catch { return false; }
}
