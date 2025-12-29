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
  raw: unknown;
  createdAt: string;
  updatedAt: string;
};

type StoreShape = {
  installations: Map<string, StoredInstallation>;
  resourcesByInstallation: Map<string, Map<string, StoredResource>>;
};

function nowIso() {
  return new Date().toISOString();
}

function getGlobalStore(): StoreShape {
  const g = globalThis as unknown as { __morphVercelStore?: StoreShape };
  if (!g.__morphVercelStore) {
    g.__morphVercelStore = {
      installations: new Map(),
      resourcesByInstallation: new Map(),
    };
  }
  return g.__morphVercelStore;
}

export const integrationStore = {
  getInstallation(installationId: string): StoredInstallation | undefined {
    return getGlobalStore().installations.get(installationId);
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

  upsertResource(
    installationId: string,
    resourceId: string,
    patch: Omit<
      StoredResource,
      "installationId" | "resourceId" | "createdAt" | "updatedAt"
    >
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
};


