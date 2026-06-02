import { writable } from "svelte/store";

const STORAGE_KEY = "wordychainid:muted";

export const muted = writable(false);

export function loadMutedPreference(): boolean {
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) === "true";
}

export function saveMutedPreference(value: boolean): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, String(value));
}

export function initializeMutedPreference(): void {
  muted.set(loadMutedPreference());
}

export function setMutedPreference(value: boolean): void {
  muted.set(value);
  saveMutedPreference(value);
}
