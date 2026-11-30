import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useUserStore from "@/store/userStore/userStore";
import { clearSession, saveSession, startSessionExpiry } from "../authSession";

vi.mock("../mock/flags", () => ({ USE_MOCKS: false }));

const hour = 60 * 60 * 1000;
const user = {
  id: 42,
  first_name: "Test",
  last_name: "User",
  email: "user@example.test",
  phone: "09120000002",
  access_token: "access",
  refresh_token: "refresh",
};

let stop: (() => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  clearSession();
  localStorage.clear();
});

afterEach(() => {
  stop?.();
  stop = undefined;
  vi.useRealTimers();
});

function expectSignedOut() {
  expect(useUserStore.getState().authUser).toBeNull();
  expect(localStorage.getItem("access_token")).toBeNull();
  expect(localStorage.getItem("refresh_token")).toBeNull();
}

it("clears a hydrated legacy session as soon as the app starts", async () => {
  localStorage.setItem("auth-storage", JSON.stringify({ state: { authUser: user }, version: 0 }));
  localStorage.setItem("access_token", user.access_token);
  localStorage.setItem("refresh_token", user.refresh_token);
  localStorage.setItem("userData", "stale profile");
  localStorage.setItem("teamInfo", "draft");
  await useUserStore.persist.rehydrate();
  expect(useUserStore.getState().authUser).toEqual(user);

  stop = startSessionExpiry();

  expectSignedOut();
  expect(localStorage.getItem("userData")).toBeNull();
  expect(localStorage.getItem("teamInfo")).toBe("draft");
  await useUserStore.persist.rehydrate();
  expectSignedOut();
});

it("signs out each new session one hour after it was saved", () => {
  stop = startSessionExpiry();
  for (let login = 0; login < 2; login++) {
    saveSession(user);
    vi.advanceTimersByTime(hour - 1);
    expect(useUserStore.getState().authUser).toEqual(user);
    vi.advanceTimersByTime(1);
    expectSignedOut();
  }
});

it("keeps the original deadline across reloads and checks it on returning to the page", () => {
  saveSession(user);
  const signedInAt = Date.now();
  vi.setSystemTime(signedInAt + hour / 2);
  stop = startSessionExpiry();
  expect(useUserStore.getState().authUser).toEqual(user);

  vi.setSystemTime(signedInAt + hour);
  window.dispatchEvent(new Event("pageshow"));
  expectSignedOut();
});

it("clears a session that expired while the site was closed", () => {
  saveSession(user);
  vi.setSystemTime(Date.now() + hour);
  stop = startSessionExpiry();
  expectSignedOut();
});

it("signs out this tab when another tab clears the shared session", () => {
  saveSession(user);
  stop = startSessionExpiry();
  localStorage.clear();
  window.dispatchEvent(new StorageEvent("storage", { storageArea: localStorage }));
  expectSignedOut();
});
