import type { Dossier, ArchiveRecord } from "../model/types";

export interface MembraneSave {
  dossier: Record<string, Dossier>;
  archive: ArchiveRecord[];
}

const key = "jdk-049-membrane-v1";

export function loadMembrane(): MembraneSave {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { dossier: {}, archive: [] };
    const data = JSON.parse(raw) as MembraneSave;
    if (!data || typeof data !== "object") throw new Error("bad save");
    return {
      dossier: data.dossier ?? {},
      archive: Array.isArray(data.archive) ? data.archive : [],
    };
  } catch {
    return { dossier: {}, archive: [] };
  }
}

export function saveMembrane(save: MembraneSave) {
  try {
    localStorage.setItem(key, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
