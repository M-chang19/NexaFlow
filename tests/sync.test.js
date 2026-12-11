import assert from "node:assert/strict";
import test from "node:test";
import {
  authenticateSupabase,
  readSupabaseWorkspace,
  readSyncSettings,
  writeSupabaseWorkspace
} from "../src/sync.js";

const settings = {
  supabaseUrl: "https://project.supabase.co",
  supabaseAnonKey: "test-key"
};
const session = {
  access_token: "access",
  refresh_token: "refresh",
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "user-id" }
};

test("reads legacy self-hosted settings into the current field names", () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  globalThis.localStorage = {
    getItem: () => JSON.stringify({
      mode: "self-hosted",
      serverUrl: "https://sync.example.test",
      serverToken: "test-token"
    })
  };

  try {
    const settings = readSyncSettings();
    assert.equal(settings.selfHostedUrl, "https://sync.example.test");
    assert.equal(settings.selfHostedToken, "test-token");
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
});

test("uses the Supabase sign-up endpoint for the settings page action value", async () => {
  const originalFetch = globalThis.fetch;
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let requestedUrl = "";
  globalThis.localStorage = {
    setItem() {},
    removeItem() {}
  };
  globalThis.fetch = async url => {
    requestedUrl = String(url);
    return new Response(JSON.stringify({
      access_token: "access",
      refresh_token: "refresh",
      user: { id: "user-id" }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    await authenticateSupabase(
      settings,
      "sign-up",
      "user@example.test",
      "password"
    );
    assert.equal(requestedUrl, "https://project.supabase.co/auth/v1/signup");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
});

test("reads the normalized workspace through the atomic Supabase RPC", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  let requestBody = "";
  globalThis.fetch = async (url, options) => {
    requestUrl = String(url);
    requestBody = options.body;
    return new Response(JSON.stringify({
      state: { projects: [], tasks: [], notes: [], messages: [], goals: [], templates: [], activity: [] },
      revision: 4,
      exists: true
    }), { status: 200 });
  };

  try {
    const workspace = await readSupabaseWorkspace(settings, session);
    assert.equal(requestUrl, "https://project.supabase.co/rest/v1/rpc/nexaflow_read_workspace");
    assert.equal(requestBody, "{}");
    assert.equal(workspace.revision, 4);
    assert.deepEqual(workspace.state.tasks, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("writes a normalized workspace atomically and returns the confirmed revision", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  let requestBody;
  globalThis.fetch = async (url, options) => {
    requestUrl = String(url);
    requestBody = JSON.parse(options.body);
    return new Response("5", { status: 200 });
  };
  const workspace = { projects: [], tasks: [], notes: [], messages: [], activity: [], goals: [], templates: [] };

  try {
    const revision = await writeSupabaseWorkspace(settings, session, workspace, 4, true);
    assert.equal(requestUrl, "https://project.supabase.co/rest/v1/rpc/nexaflow_write_workspace");
    assert.deepEqual(requestBody, { p_state: workspace, p_revision: 4, p_exists: true });
    assert.equal(revision, 5);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects normalized writes when Supabase does not confirm the next revision", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("4", { status: 200 });
  const workspace = { projects: [], tasks: [], notes: [], messages: [] };

  try {
    await assert.rejects(
      writeSupabaseWorkspace(settings, session, workspace, 4, true),
      /did not confirm the workspace update/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reports serialization conflicts from the Supabase write function", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    code: "40001",
    message: "workspace revision conflict"
  }), { status: 400 });
  const workspace = { projects: [], tasks: [], notes: [], messages: [] };

  try {
    await assert.rejects(
      writeSupabaseWorkspace(settings, session, workspace, 4, true),
      /workspace changed on another device/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
