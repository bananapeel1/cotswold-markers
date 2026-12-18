import { vi } from "vitest";

// ---- Mock next/cache (needs a Next request context that tests don't have) ----
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  revalidateTag: vi.fn(),
}));

// ---- Mock @/lib/gcp/app (stand-in for firebase-admin/app) ----
vi.mock("@/lib/gcp/app", () => ({
  initializeApp: vi.fn(() => ({ name: "mock-app" })),
  getApps: vi.fn(() => [{ name: "mock-app" }]),
  cert: vi.fn(() => ({})),
}));

// ---- Mock @/lib/gcp/firestore (stand-in for firebase-admin/firestore) ----
const mockDoc = {
  exists: false,
  data: vi.fn(() => ({})),
  id: "mock-id",
};

const mockDocRef = {
  get: vi.fn(async () => mockDoc),
  set: vi.fn(async () => {}),
  update: vi.fn(async () => {}),
  delete: vi.fn(async () => {}),
};

const mockCollection = {
  doc: vi.fn(() => mockDocRef),
  get: vi.fn(async () => ({
    size: 0,
    docs: [],
    forEach: vi.fn(),
  })),
  where: vi.fn(() => ({
    get: vi.fn(async () => ({ size: 0 })),
  })),
  select: vi.fn((): typeof mockCollection => mockCollection),
  listDocuments: vi.fn(async () => []),
};

const mockDb = {
  collection: vi.fn(() => mockCollection),
};

vi.mock("@/lib/gcp/firestore", () => ({
  getFirestore: vi.fn(() => mockDb),
  FieldValue: {
    increment: vi.fn((n: number) => ({ _increment: n }),),
  },
}));

// ---- Mock @/lib/gcp/auth (stand-in for firebase-admin/auth) ----
const mockAuth = {
  verifySessionCookie: vi.fn(async () => {
    throw new Error("Invalid session cookie");
  }),
  verifyIdToken: vi.fn(async () => ({
    uid: "test-user-id",
    email: "test@example.com",
    name: "Test User",
  })),
};

vi.mock("@/lib/gcp/auth", () => ({
  getAuth: vi.fn(() => mockAuth),
}));

// Export mocks so tests can override behavior
export {
  mockDb,
  mockCollection,
  mockDocRef,
  mockDoc,
  mockAuth,
};
