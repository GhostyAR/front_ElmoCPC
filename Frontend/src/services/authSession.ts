import useUserStore from "@/store/userStore/userStore";
import type { AuthUserWithTokens } from "@/types/authTypes";
import { USE_MOCKS } from "./mock/flags";

const key = (name: string) => USE_MOCKS ? `elmocpc:mock:${name}` : name;
const sessionExpiresAtKey = "elmocpc:sessionExpiresAt";
const sessionDuration = 60 * 60 * 1000;

export function getAccessToken(): string | null {
  return localStorage.getItem(key("access_token"));
}

export function saveSession(user: AuthUserWithTokens): void {
  if (!USE_MOCKS) {
    localStorage.setItem(sessionExpiresAtKey, String(Date.now() + sessionDuration));
  }
  localStorage.setItem(key("access_token"), user.access_token);
  localStorage.setItem(key("refresh_token"), user.refresh_token);
  useUserStore.getState().setAuth(user);
}

export function clearSession(): void {
  if (!USE_MOCKS) localStorage.removeItem(sessionExpiresAtKey);
  localStorage.removeItem(key("access_token"));
  localStorage.removeItem(key("refresh_token"));
  localStorage.removeItem(key("userData"));
  useUserStore.getState().clearAuth();
}

export function startSessionExpiry(): () => void {
  if (USE_MOCKS) return () => {};

  let timer: number | undefined;
  const checkExpiry = () => {
    window.clearTimeout(timer);
    const expiresAt = localStorage.getItem(sessionExpiresAtKey);
    const remaining = Number(expiresAt) - Date.now();
    if (Number.isFinite(remaining) && remaining > 0 && remaining <= sessionDuration) {
      timer = window.setTimeout(checkExpiry, remaining);
      return;
    }

    if (
      expiresAt !== null ||
      useUserStore.getState().authUser ||
      getAccessToken() !== null ||
      localStorage.getItem("refresh_token") !== null ||
      localStorage.getItem("userData") !== null
    ) {
      clearSession();
    }
  };

  const syncSession = (event: StorageEvent) => {
    if (event.storageArea !== localStorage || (event.key !== "auth-storage" && event.key !== null)) return;
    checkExpiry();
    void useUserStore.persist.rehydrate();
  };

  checkExpiry();
  const unsubscribe = useUserStore.subscribe(checkExpiry);
  window.addEventListener("pageshow", checkExpiry);
  window.addEventListener("storage", syncSession);
  document.addEventListener("visibilitychange", checkExpiry);

  return () => {
    unsubscribe();
    window.clearTimeout(timer);
    window.removeEventListener("pageshow", checkExpiry);
    window.removeEventListener("storage", syncSession);
    document.removeEventListener("visibilitychange", checkExpiry);
  };
}

export function getWizardStorageKey(name: string): string {
  if (!USE_MOCKS) return name;
  const userId = useUserStore.getState().authUser?.id ?? "guest";
  return key(`wizard:${userId}:${name}`);
}

export function clearWizardDraft(): void {
  for (const field of ["teamId", "teamInfo", "member1", "member2", "currentStep"]) {
    localStorage.removeItem(getWizardStorageKey(field));
  }
}
