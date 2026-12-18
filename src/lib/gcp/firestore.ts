/**
 * Minimal Firestore client over the REST API, shaped like `firebase-admin/firestore`
 * so existing code (`getDb().collection(...).where(...).get()` etc.) keeps working.
 * Runs in Worker runtimes; see ./app.ts for why firebase-admin can't.
 *
 * Covered: collection/doc refs, get, set (with merge), update (dotted paths),
 * create, delete, add, where/orderBy/limit/select queries, getAll, batches,
 * FieldValue.increment/arrayUnion/arrayRemove/serverTimestamp/delete, Timestamp.
 * Not covered (unused in TrailTap): transactions, listeners, cursors, count().
 */
import { getApp, getProjectId, googleFetch, type App } from "./app";

const API = "https://firestore.googleapis.com/v1";

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

export class Timestamp {
  constructor(readonly seconds: number, readonly nanoseconds: number) {}

  static fromMillis(ms: number): Timestamp {
    const seconds = Math.floor(ms / 1000);
    return new Timestamp(seconds, Math.round((ms - seconds * 1000) * 1e6));
  }
  static fromDate(date: Date): Timestamp {
    return Timestamp.fromMillis(date.getTime());
  }
  static now(): Timestamp {
    return Timestamp.fromMillis(Date.now());
  }
  /** Parses an RFC 3339 timestamp, keeping nanosecond precision. */
  static fromRfc3339(value: string): Timestamp {
    const ms = Date.parse(value);
    const seconds = Math.floor(ms / 1000);
    const frac = /\.(\d+)/.exec(value)?.[1] ?? "";
    const nanoseconds = frac ? Number(frac.padEnd(9, "0").slice(0, 9)) : 0;
    return new Timestamp(seconds, nanoseconds);
  }

  toDate(): Date {
    return new Date(this.toMillis());
  }
  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6);
  }
  isEqual(other: Timestamp): boolean {
    return other.seconds === this.seconds && other.nanoseconds === this.nanoseconds;
  }
  valueOf(): string {
    return `${String(this.seconds).padStart(12, "0")}.${String(this.nanoseconds).padStart(9, "0")}`;
  }
  /** Same JSON shape as firebase-admin's Timestamp. */
  toJSON() {
    return { _seconds: this.seconds, _nanoseconds: this.nanoseconds };
  }
  toRfc3339(): string {
    const base = new Date(this.seconds * 1000).toISOString().slice(0, 19);
    return `${base}.${String(this.nanoseconds).padStart(9, "0")}Z`;
  }
}

type SentinelKind = "increment" | "arrayUnion" | "arrayRemove" | "serverTimestamp" | "delete";

class FieldValueSentinel {
  constructor(readonly kind: SentinelKind, readonly operand?: unknown) {}
}

export const FieldValue = {
  increment: (n: number) => new FieldValueSentinel("increment", n),
  arrayUnion: (...elements: unknown[]) => new FieldValueSentinel("arrayUnion", elements),
  arrayRemove: (...elements: unknown[]) => new FieldValueSentinel("arrayRemove", elements),
  serverTimestamp: () => new FieldValueSentinel("serverTimestamp"),
  delete: () => new FieldValueSentinel("delete"),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DocumentData = Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Value = Record<string, any>;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function encodeValue(v: unknown): Value {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") {
    return Number.isSafeInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === "bigint") return { integerValue: v.toString() };
  if (typeof v === "string") return { stringValue: v };
  if (v instanceof Date) return { timestampValue: Timestamp.fromDate(v).toRfc3339() };
  if (v instanceof Timestamp) return { timestampValue: v.toRfc3339() };
  if (v instanceof DocumentReference) return { referenceValue: v._name };
  if (v instanceof Uint8Array) return { bytesValue: toBase64(v) };
  if (Array.isArray(v)) return { arrayValue: v.length ? { values: v.map(encodeValue) } : {} };
  if (v instanceof FieldValueSentinel) {
    throw new Error(`FieldValue.${v.kind}() is only allowed as a top-level write value`);
  }
  if (typeof v === "object") return { mapValue: { fields: encodeFields(v as DocumentData) } };
  throw new Error(`Cannot store value of type ${typeof v} in Firestore`);
}

function encodeFields(data: DocumentData): Record<string, Value> {
  const fields: Record<string, Value> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue; // firebase-admin would throw; skipping is the safer choice
    fields[k] = encodeValue(v);
  }
  return fields;
}

function decodeValue(db: Firestore, v: Value): unknown {
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("stringValue" in v) return v.stringValue;
  if ("timestampValue" in v) return Timestamp.fromRfc3339(v.timestampValue);
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map((x: Value) => decodeValue(db, x));
  if ("mapValue" in v) return decodeFields(db, v.mapValue.fields ?? {});
  if ("referenceValue" in v) return db.doc(db._relativePath(v.referenceValue));
  if ("bytesValue" in v) return fromBase64(v.bytesValue);
  if ("geoPointValue" in v) {
    return { latitude: v.geoPointValue.latitude ?? 0, longitude: v.geoPointValue.longitude ?? 0 };
  }
  return null;
}

function decodeFields(db: Firestore, fields: Record<string, Value>): DocumentData {
  const out: DocumentData = {};
  for (const [k, v] of Object.entries(fields)) out[k] = decodeValue(db, v);
  return out;
}

// ---------------------------------------------------------------------------
// Field paths and write preparation
// ---------------------------------------------------------------------------

function quoteSegment(seg: string): string {
  return /^[a-zA-Z_][a-zA-Z_0-9]*$/.test(seg)
    ? seg
    : "`" + seg.replace(/\\/g, "\\\\").replace(/`/g, "\\`") + "`";
}

function fieldPathString(segments: string[]): string {
  return segments.map(quoteSegment).join(".");
}

function transformFor(segments: string[], s: FieldValueSentinel): Value {
  const fieldPath = fieldPathString(segments);
  switch (s.kind) {
    case "increment":
      return { fieldPath, increment: encodeValue(s.operand) };
    case "arrayUnion":
      return { fieldPath, appendMissingElements: { values: (s.operand as unknown[]).map(encodeValue) } };
    case "arrayRemove":
      return { fieldPath, removeAllFromArray: { values: (s.operand as unknown[]).map(encodeValue) } };
    case "serverTimestamp":
      return { fieldPath, setToServerValue: "REQUEST_TIME" };
    default:
      throw new Error(`Unsupported transform ${s.kind}`);
  }
}

interface Prepared {
  fields: DocumentData; // still plain JS values (sentinels removed)
  transforms: Value[];
  deletes: string[][]; // FieldValue.delete() paths
}

/** Pulls sentinels out of `data`, recording transforms/deletes with their full paths. */
function extractSentinels(data: DocumentData, prefix: string[], out: Prepared): DocumentData {
  const clean: DocumentData = {};
  for (const [k, v] of Object.entries(data)) {
    const path = [...prefix, k];
    if (v instanceof FieldValueSentinel) {
      if (v.kind === "delete") out.deletes.push(path);
      else out.transforms.push(transformFor(path, v));
    } else if (isPlainObject(v)) {
      clean[k] = extractSentinels(v, path, out);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

/** Leaf paths of a nested plain object (what `set(..., { merge: true })` writes). */
function leafPaths(data: DocumentData, prefix: string[] = []): string[][] {
  const paths: string[][] = [];
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    const path = [...prefix, k];
    if (isPlainObject(v) && Object.keys(v).length > 0) paths.push(...leafPaths(v, path));
    else paths.push(path);
  }
  return paths;
}

function setNested(target: DocumentData, segments: string[], value: unknown) {
  let obj = target;
  for (const seg of segments.slice(0, -1)) {
    if (!isPlainObject(obj[seg])) obj[seg] = {};
    obj = obj[seg];
  }
  obj[segments[segments.length - 1]] = value;
}

export interface SetOptions {
  merge?: boolean;
}

function buildSetWrite(ref: DocumentReference, data: DocumentData, options?: SetOptions): Value {
  const prepared: Prepared = { fields: {}, transforms: [], deletes: [] };
  const fields = extractSentinels(data, [], prepared);
  const write: Value = { update: { name: ref._name, fields: encodeFields(fields) } };
  if (options?.merge) {
    // Only touch the leaves we were given; empty mask + transforms leaves the rest alone
    const mask = [...leafPaths(fields), ...prepared.deletes].map(fieldPathString);
    write.updateMask = { fieldPaths: mask };
  }
  if (prepared.transforms.length) write.updateTransforms = prepared.transforms;
  return write;
}

function buildUpdateWrite(ref: DocumentReference, data: DocumentData): Value {
  const prepared: Prepared = { fields: {}, transforms: [], deletes: [] };
  const nested: DocumentData = {};
  const mask: string[][] = [];
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    const segments = key.split(".");
    if (value instanceof FieldValueSentinel) {
      if (value.kind === "delete") mask.push(segments);
      else prepared.transforms.push(transformFor(segments, value));
      continue;
    }
    const clean = isPlainObject(value) ? extractSentinels(value, segments, prepared) : value;
    setNested(nested, segments, clean);
    mask.push(segments);
  }
  mask.push(...prepared.deletes);
  const write: Value = {
    update: { name: ref._name, fields: encodeFields(nested) },
    updateMask: { fieldPaths: mask.map(fieldPathString) },
    currentDocument: { exists: true },
  };
  if (prepared.transforms.length) write.updateTransforms = prepared.transforms;
  return write;
}

function buildCreateWrite(ref: DocumentReference, data: DocumentData): Value {
  const write = buildSetWrite(ref, data);
  write.currentDocument = { exists: false };
  return write;
}

// ---------------------------------------------------------------------------
// Snapshots and results
// ---------------------------------------------------------------------------

export class WriteResult {
  constructor(readonly writeTime: Timestamp) {}
}

export class DocumentSnapshot {
  constructor(
    readonly ref: DocumentReference,
    private readonly _data: DocumentData | undefined,
    readonly createTime?: Timestamp,
    readonly updateTime?: Timestamp,
    readonly readTime?: Timestamp
  ) {}

  get id(): string {
    return this.ref.id;
  }
  get exists(): boolean {
    return this._data !== undefined;
  }
  data(): DocumentData | undefined {
    return this._data;
  }
  get(field: string): unknown {
    let v: unknown = this._data;
    for (const seg of field.split(".")) {
      if (!v || typeof v !== "object") return undefined;
      v = (v as DocumentData)[seg];
    }
    return v;
  }
}

export class QueryDocumentSnapshot extends DocumentSnapshot {
  override data(): DocumentData {
    return super.data()!;
  }
}

export class QuerySnapshot {
  constructor(readonly query: Query, readonly docs: QueryDocumentSnapshot[], readonly readTime?: Timestamp) {}
  get size(): number {
    return this.docs.length;
  }
  get empty(): boolean {
    return this.docs.length === 0;
  }
  forEach(callback: (doc: QueryDocumentSnapshot) => void): void {
    this.docs.forEach(callback);
  }
}

function snapshotFromDocument(db: Firestore, doc: Value, readTime?: string): QueryDocumentSnapshot {
  return new QueryDocumentSnapshot(
    db.doc(db._relativePath(doc.name)),
    decodeFields(db, doc.fields ?? {}),
    doc.createTime ? Timestamp.fromRfc3339(doc.createTime) : undefined,
    doc.updateTime ? Timestamp.fromRfc3339(doc.updateTime) : undefined,
    readTime ? Timestamp.fromRfc3339(readTime) : undefined
  );
}

// ---------------------------------------------------------------------------
// References and queries
// ---------------------------------------------------------------------------

function autoId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  let id = "";
  for (const b of bytes) id += chars[b % chars.length];
  return id;
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export class DocumentReference {
  constructor(readonly firestore: Firestore, readonly path: string) {}

  get id(): string {
    return this.path.slice(this.path.lastIndexOf("/") + 1);
  }
  get parent(): CollectionReference {
    return new CollectionReference(this.firestore, this.path.slice(0, this.path.lastIndexOf("/")));
  }
  /** Full resource name used by the REST API. */
  get _name(): string {
    return `${this.firestore._documentsRoot}/${this.path}`;
  }

  collection(path: string): CollectionReference {
    return new CollectionReference(this.firestore, `${this.path}/${path}`);
  }

  async get(): Promise<DocumentSnapshot> {
    try {
      const res = await this.firestore._fetch(`${API}/${this.firestore._documentsRoot}/${encodePath(this.path)}`);
      const doc = await res.json();
      return snapshotFromDocument(this.firestore, doc);
    } catch (e) {
      if ((e as { code?: number }).code === 5) return new DocumentSnapshot(this, undefined);
      throw e;
    }
  }

  async set(data: DocumentData, options?: SetOptions): Promise<WriteResult> {
    return (await this.firestore._commit([buildSetWrite(this, data, options)]))[0];
  }
  async update(data: DocumentData): Promise<WriteResult> {
    return (await this.firestore._commit([buildUpdateWrite(this, data)]))[0];
  }
  async create(data: DocumentData): Promise<WriteResult> {
    return (await this.firestore._commit([buildCreateWrite(this, data)]))[0];
  }
  async delete(): Promise<WriteResult> {
    return (await this.firestore._commit([{ delete: this._name }]))[0];
  }
  isEqual(other: DocumentReference): boolean {
    return other.path === this.path;
  }
}

type WhereOp = "<" | "<=" | "==" | "!=" | ">=" | ">" | "array-contains" | "array-contains-any" | "in" | "not-in";

const OPS: Record<WhereOp, string> = {
  "<": "LESS_THAN",
  "<=": "LESS_THAN_OR_EQUAL",
  "==": "EQUAL",
  "!=": "NOT_EQUAL",
  ">=": "GREATER_THAN_OR_EQUAL",
  ">": "GREATER_THAN",
  "array-contains": "ARRAY_CONTAINS",
  "array-contains-any": "ARRAY_CONTAINS_ANY",
  in: "IN",
  "not-in": "NOT_IN",
};

interface QueryState {
  filters: Value[];
  orderBy: Value[];
  limit?: number;
  select?: string[];
}

export class Query {
  constructor(
    readonly firestore: Firestore,
    /** Collection path, e.g. "users" or "users/abc/scans". */
    readonly _collectionPath: string,
    protected readonly _state: QueryState = { filters: [], orderBy: [] }
  ) {}

  private _with(patch: Partial<QueryState>): Query {
    return new Query(this.firestore, this._collectionPath, { ...this._state, ...patch });
  }

  where(field: string, op: WhereOp, value: unknown): Query {
    const fieldRef = { fieldPath: fieldPathString(field.split(".")) };
    let filter: Value;
    if (value === null && (op === "==" || op === "!=")) {
      filter = { unaryFilter: { field: fieldRef, op: op === "==" ? "IS_NULL" : "IS_NOT_NULL" } };
    } else if (typeof value === "number" && Number.isNaN(value) && (op === "==" || op === "!=")) {
      filter = { unaryFilter: { field: fieldRef, op: op === "==" ? "IS_NAN" : "IS_NOT_NAN" } };
    } else {
      const op2 = OPS[op];
      if (!op2) throw new Error(`Unsupported where() operator "${op}"`);
      filter = { fieldFilter: { field: fieldRef, op: op2, value: encodeValue(value) } };
    }
    return this._with({ filters: [...this._state.filters, filter] });
  }

  orderBy(field: string, direction: "asc" | "desc" = "asc"): Query {
    const order = {
      field: { fieldPath: fieldPathString(field.split(".")) },
      direction: direction === "desc" ? "DESCENDING" : "ASCENDING",
    };
    return this._with({ orderBy: [...this._state.orderBy, order] });
  }

  limit(n: number): Query {
    return this._with({ limit: n });
  }

  select(...fields: string[]): Query {
    return this._with({ select: fields });
  }

  async get(): Promise<QuerySnapshot> {
    const slash = this._collectionPath.lastIndexOf("/");
    const parent = slash === -1 ? "" : `/${encodePath(this._collectionPath.slice(0, slash))}`;
    const collectionId = this._collectionPath.slice(slash + 1);

    const structuredQuery: Value = { from: [{ collectionId }] };
    const { filters, orderBy, limit, select } = this._state;
    if (filters.length === 1) structuredQuery.where = filters[0];
    else if (filters.length > 1) structuredQuery.where = { compositeFilter: { op: "AND", filters } };
    if (orderBy.length) structuredQuery.orderBy = orderBy;
    if (limit !== undefined) structuredQuery.limit = limit;
    if (select) {
      const fields = select.length ? select : ["__name__"];
      structuredQuery.select = { fields: fields.map((f) => ({ fieldPath: fieldPathString(f.split(".")) })) };
    }

    const res = await this.firestore._fetch(`${API}/${this.firestore._documentsRoot}${parent}:runQuery`, {
      method: "POST",
      body: JSON.stringify({ structuredQuery }),
    });
    const rows = (await res.json()) as Array<{ document?: Value; readTime?: string }>;
    const docs = rows
      .filter((r) => r.document)
      .map((r) => snapshotFromDocument(this.firestore, r.document!, r.readTime));
    const readTime = rows.find((r) => r.readTime)?.readTime;
    return new QuerySnapshot(this, docs, readTime ? Timestamp.fromRfc3339(readTime) : undefined);
  }
}

export class CollectionReference extends Query {
  constructor(firestore: Firestore, readonly path: string) {
    super(firestore, path);
  }
  get id(): string {
    return this.path.slice(this.path.lastIndexOf("/") + 1);
  }
  get parent(): DocumentReference | null {
    const slash = this.path.lastIndexOf("/");
    return slash === -1 ? null : new DocumentReference(this.firestore, this.path.slice(0, slash));
  }
  doc(id?: string): DocumentReference {
    return new DocumentReference(this.firestore, `${this.path}/${id ?? autoId()}`);
  }
  async add(data: DocumentData): Promise<DocumentReference> {
    const ref = this.doc();
    await ref.create(data);
    return ref;
  }
}

// ---------------------------------------------------------------------------
// Batches and the client
// ---------------------------------------------------------------------------

export class WriteBatch {
  private writes: Value[] = [];
  constructor(private readonly firestore: Firestore) {}

  set(ref: DocumentReference, data: DocumentData, options?: SetOptions): WriteBatch {
    this.writes.push(buildSetWrite(ref, data, options));
    return this;
  }
  update(ref: DocumentReference, data: DocumentData): WriteBatch {
    this.writes.push(buildUpdateWrite(ref, data));
    return this;
  }
  create(ref: DocumentReference, data: DocumentData): WriteBatch {
    this.writes.push(buildCreateWrite(ref, data));
    return this;
  }
  delete(ref: DocumentReference): WriteBatch {
    this.writes.push({ delete: ref._name });
    return this;
  }
  async commit(): Promise<WriteResult[]> {
    if (!this.writes.length) return [];
    return this.firestore._commit(this.writes);
  }
}

export class Firestore {
  readonly _documentsRoot: string;

  constructor(readonly app: App) {
    this._documentsRoot = `projects/${getProjectId(app)}/databases/(default)/documents`;
  }

  /** Accepted for compatibility with firebase-admin; REST is the only transport here. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  settings(_settings: Record<string, unknown>): void {}

  collection(path: string): CollectionReference {
    return new CollectionReference(this, path);
  }
  doc(path: string): DocumentReference {
    return new DocumentReference(this, path);
  }
  batch(): WriteBatch {
    return new WriteBatch(this);
  }

  async getAll(...refs: DocumentReference[]): Promise<DocumentSnapshot[]> {
    if (!refs.length) return [];
    const res = await this._fetch(`${API}/${this._documentsRoot}:batchGet`, {
      method: "POST",
      body: JSON.stringify({ documents: refs.map((r) => r._name) }),
    });
    const rows = (await res.json()) as Array<{ found?: Value; missing?: string; readTime?: string }>;
    const byName = new Map<string, DocumentSnapshot>();
    for (const row of rows) {
      if (row.found) byName.set(row.found.name, snapshotFromDocument(this, row.found, row.readTime));
    }
    // Results come back in any order; return them in request order like firebase-admin
    return refs.map((r) => byName.get(r._name) ?? new DocumentSnapshot(r, undefined));
  }

  /** "projects/p/databases/(default)/documents/a/b" → "a/b" */
  _relativePath(name: string): string {
    return name.startsWith(`${this._documentsRoot}/`) ? name.slice(this._documentsRoot.length + 1) : name;
  }

  _fetch(url: string, init?: RequestInit): Promise<Response> {
    return googleFetch(this.app, url, init);
  }

  async _commit(writes: Value[]): Promise<WriteResult[]> {
    const res = await this._fetch(`${API}/${this._documentsRoot}:commit`, {
      method: "POST",
      body: JSON.stringify({ writes }),
    });
    const body = (await res.json()) as { writeResults?: Array<{ updateTime?: string }>; commitTime: string };
    const commitTime = Timestamp.fromRfc3339(body.commitTime);
    return writes.map(
      (_, i) =>
        new WriteResult(
          body.writeResults?.[i]?.updateTime ? Timestamp.fromRfc3339(body.writeResults[i].updateTime!) : commitTime
        )
    );
  }
}

const clients = new WeakMap<App, Firestore>();

export function getFirestore(app: App = getApp()): Firestore {
  let db = clients.get(app);
  if (!db) {
    db = new Firestore(app);
    clients.set(app, db);
  }
  return db;
}
