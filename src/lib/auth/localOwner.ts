/* Keeps what this browser stores apart for each account, so someone else signing in on the same computer
   does not see it. Nothing is deleted: for people without a team, the browser holds the only copy.
   Without Supabase there are no accounts, and everything is stored as before. */
import { isSupabaseEnabled } from './supabaseClient';

const GUEST = 'guest';
const ADOPTED = 'verdio_local_adopted';
let owner = GUEST;
let adopter: string | null = null;

export function setLocalOwner(userId: string | null): void {
  owner = userId ?? GUEST;
}

/** The localStorage key for the current account. */
export function ownedKey(base: string): string {
  return isSupabaseEnabled ? `${base}::${owner}` : base;
}

/** Whether a saved record belongs to the current account. */
export function isOwnRecord(record: { ownerId?: string }): boolean {
  if (!isSupabaseEnabled) return true;
  return (record.ownerId ?? adopter) === owner;
}

export function currentOwnerId(): string {
  return owner;
}

/* Data saved before accounts were separated has no owner. It goes, once, to whoever is already signed in
   when this version first loads: that is the person who was using the app. If nobody is, it stays hidden. */
export function adoptLocalData(sessionUserId: string | null): void {
  try {
    const earlier = localStorage.getItem(ADOPTED);
    if (earlier !== null) {
      adopter = earlier || null;
      return;
    }
    adopter = sessionUserId;
    localStorage.setItem(ADOPTED, sessionUserId ?? '');
    if (!sessionUserId) return;
    const unowned = Object.keys(localStorage).filter(key => /^verdio_/.test(key) && key !== ADOPTED && !key.includes('::'));
    for (const key of unowned) {
      const value = localStorage.getItem(key);
      if (value !== null) localStorage.setItem(`${key}::${sessionUserId}`, value);
      localStorage.removeItem(key);
    }
  } catch { /* storage blocked: nothing was stored to adopt */ }
}
