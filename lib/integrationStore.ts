export type StoredInstallation = {
  installationId: string;
  teamId?: string | null;
  configurationId?: string | null;
  accessToken?: string | null;
  billingPlan?: unknown;
  raw: unknown;
  createdAt: string;
  updatedAt: string;
};

export type StoredResource = {
  installationId: string;
  resourceId: string;
  name?: string | null;
  projectId?: string | null;
  productId?: string | null;
  protectionBypass?: {
    secret: string;
    scope?: string;
    createdAt?: number;
    generatedAt: string;
  } | null;
  raw: unknown;
  createdAt: string;
  updatedAt: string;
};

export type StoredEvent = {
  id: string;
  type: string;
  at: string;
  message?: string;
  installationId?: string;
  resourceId?: string;
  data?: unknown;
};

type StoreShape = {
  installations: Map<string, StoredInstallation>;
  resourcesByInstallation: Map<string, Map<string, StoredResource>>;
  events: StoredEvent[];
};

function nowIso() {
  return new Date().toISOString();
}

function randomId(prefix: string) {
  return `${prefix}_${Math.random().toString(16).slice(2)}`;
}

function getGlobalStore(): StoreShape {
  const g = globalThis as unknown as { __morphVercelStore?: StoreShape };
  if (!g.__morphVercelStore) {
    g.__morphVercelStore = {
      installations: new Map(),
      resourcesByInstallation: new Map(),
      events: [],
    };
  }
  return g.__morphVercelStore;
}

function sortByUpdatedAtDesc<T extends { updatedAt: string }>(a: T, b: T) {
  return b.updatedAt.localeCompare(a.updatedAt);
}

export const integrationStore = {
  // --- Installations ---
  getInstallation(installationId: string): StoredInstallation | undefined {
    return getGlobalStore().installations.get(installationId);
  },

  listInstallations(): StoredInstallation[] {
    return Array.from(getGlobalStore().installations.values()).sort(sortByUpdatedAtDesc);
  },

  upsertInstallation(
    installationId: string,
    patch: Omit<StoredInstallation, "installationId" | "createdAt" | "updatedAt">
  ): StoredInstallation {
    const store = getGlobalStore();
    const existing = store.installations.get(installationId);
    const createdAt = existing?.createdAt ?? nowIso();
    const updatedAt = nowIso();
    const record: StoredInstallation = {
      installationId,
      createdAt,
      updatedAt,
      ...patch,
    };
    store.installations.set(installationId, record);
    return record;
  },

  deleteInstallation(installationId: string): void {
    const store = getGlobalStore();
    store.installations.delete(installationId);
    store.resourcesByInstallation.delete(installationId);
  },

  // --- Resources ---
  getResource(installationId: string, resourceId: string): StoredResource | undefined {
    const store = getGlobalStore();
    return store.resourcesByInstallation.get(installationId)?.get(resourceId);
  },

  listResources(installationId: string): StoredResource[] {
    const store = getGlobalStore();
    const resources = store.resourcesByInstallation.get(installationId);
    if (!resources) return [];
    return Array.from(resources.values()).sort(sortByUpdatedAtDesc);
  },

  upsertResource(
    installationId: string,
    resourceId: string,
    patch: Omit<StoredResource, "installationId" | "resourceId" | "createdAt" | "updatedAt">
  ): StoredResource {
    const store = getGlobalStore();
    const resources =
      store.resourcesByInstallation.get(installationId) ??
      new Map<string, StoredResource>();
    store.resourcesByInstallation.set(installationId, resources);

    const existing = resources.get(resourceId);
    const createdAt = existing?.createdAt ?? nowIso();
    const updatedAt = nowIso();

    const record: StoredResource = {
      installationId,
      resourceId,
      createdAt,
      updatedAt,
      ...patch,
    };
    resources.set(resourceId, record);
    return record;
  },

  deleteResource(installationId: string, resourceId: string): boolean {
    const store = getGlobalStore();
    const resources = store.resourcesByInstallation.get(installationId);
    if (!resources) return false;
    const existed = resources.delete(resourceId);
    // Clean up empty map to keep memory tidy.
    if (resources.size === 0) store.resourcesByInstallation.delete(installationId);
    return existed;
  },

  // --- Events ---
  addEvent(event: Omit<StoredEvent, "id" | "at"> & { at?: string }): StoredEvent {
    const store = getGlobalStore();
    const record: StoredEvent = {
      id: randomId("evt"),
      at: event.at ?? nowIso(),
      ...event,
    };

    // Emit a minimal log line so developers can see important events in the terminal.
    // Intentionally avoids printing large payloads (and avoids secrets).
    try {
      const ids = `${record.installationId ? ` inst=${record.installationId}` : ""}${
        record.resourceId ? ` res=${record.resourceId}` : ""
      }`;
      console.log(
        `[test-integration] EVENT ${record.type}${ids}${record.message ? ` - ${record.message}` : ""}`
      );
    } catch {
      // ignore logging failures
    }

    store.events.unshift(record);
    // cap to keep memory bounded in dev
    if (store.events.length > 200) store.events.length = 200;

    return record;
  },

  listEvents(limit = 100): StoredEvent[] {
    const store = getGlobalStore();
    return store.events.slice(0, Math.max(0, limit));
  },
};


