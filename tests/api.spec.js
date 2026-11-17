const { test, expect } = require("@playwright/test");

const PASSWORD = "test-admin-pass";
// 1x1 transparent PNG
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

test.describe("Static caching", () => {
  // Assets must revalidate every request: a 30-day browser cache left the
  // product owner reviewing week-stale styles (27.07.26). See index.js.
  test("assets and HTML are served no-cache so changes reach returning visitors", async ({ request }) => {
    const css = await request.get("/assets/styles.css");
    expect(css.headers()["cache-control"]).toBe("no-cache");
    const html = await request.get("/");
    expect(html.headers()["cache-control"]).toBe("no-cache");
  });
});

test.describe("API — health & auth", () => {
  test("health endpoint responds ok", async ({ request }) => {
    const r = await request.get("/api/health");
    expect(r.ok()).toBeTruthy();
    expect((await r.json()).ok).toBe(true);
  });

  test("session is unauthenticated without login", async ({ request }) => {
    const r = await request.get("/api/session");
    expect((await r.json()).authenticated).toBe(false);
  });

  test("wrong password is rejected", async ({ request }) => {
    const r = await request.post("/api/login", { data: { password: "wrong" } });
    expect(r.status()).toBe(401);
  });

  test("creating a post without auth is 401", async ({ request }) => {
    const r = await request.post("/api/posts", { data: { title: "Nope" } });
    expect(r.status()).toBe(401);
  });

  test("uploading without auth is 401", async ({ request }) => {
    const r = await request.post("/api/assets", {
      multipart: { file: { name: "x.png", mimeType: "image/png", buffer: PNG } },
    });
    expect(r.status()).toBe(401);
  });
});

test.describe("API — post lifecycle", () => {
  test("create, list, draft-hide, admin-see, delete", async ({ request }) => {
    const login = await request.post("/api/login", { data: { password: PASSWORD } });
    expect(login.ok()).toBeTruthy();

    const created = await request.post("/api/posts", {
      data: { title: "API lifecycle post", category: "Guides", author: "Tester", excerpt: "x", body: "para one\n\npara two", published: true },
    });
    expect(created.status()).toBe(201);
    const post = await created.json();
    expect(post.id).toBeTruthy();
    expect(post.published).toBe(true);

    // Public list includes published post
    let pub = await (await request.get("/api/posts")).json();
    expect(pub.some((p) => p.id === post.id)).toBeTruthy();

    // Make it a draft -> hidden from public, visible to admin
    const upd = await request.put("/api/posts/" + post.id, { data: { published: false } });
    expect(upd.ok()).toBeTruthy();
    pub = await (await request.get("/api/posts")).json();
    expect(pub.some((p) => p.id === post.id)).toBeFalsy();
    const all = await (await request.get("/api/posts?all=1")).json();
    expect(all.some((p) => p.id === post.id)).toBeTruthy();

    // Delete
    const del = await request.delete("/api/posts/" + post.id);
    expect(del.ok()).toBeTruthy();
    const after = await (await request.get("/api/posts?all=1")).json();
    expect(after.some((p) => p.id === post.id)).toBeFalsy();
  });

  test("title is required", async ({ request }) => {
    await request.post("/api/login", { data: { password: PASSWORD } });
    const r = await request.post("/api/posts", { data: { title: "   " } });
    expect(r.status()).toBe(400);
  });
});

test.describe("API — assets & media", () => {
  test("accepts a file below 99 MB and rejects the limit with a JSON error", async ({ request }) => {
    test.setTimeout(60_000);
    await request.post("/api/login", { data: { password: PASSWORD } });
    const belowLimit = Buffer.alloc(99_000_000 - 1);
    PNG.copy(belowLimit);
    const accepted = await request.post("/api/assets", {
      multipart: { file: { name: "upload-limit.png", mimeType: "image/png", buffer: belowLimit } },
    });
    expect(accepted.status(), await accepted.text()).toBe(201);
    const asset = await accepted.json();
    expect(asset.size).toBe(99_000_000 - 1);
    try {
      const rejected = await request.post("/api/assets", {
        multipart: { file: { name: "too-large.png", mimeType: "image/png", buffer: Buffer.alloc(99_000_000) } },
      });
      expect(rejected.status()).toBe(400);
      expect(await rejected.json()).toEqual({ error: "File is too large (max 99 MB)." });
    } finally {
      expect((await request.delete("/api/assets/" + asset.id)).ok()).toBeTruthy();
    }
  });

  test("upload image, range request, delete removes media", async ({ request }) => {
    await request.post("/api/login", { data: { password: PASSWORD } });

    const up = await request.post("/api/assets", {
      multipart: {
        file: { name: "dot.png", mimeType: "image/png", buffer: PNG },
        title: "A dot",
        caption: "tiny dot",
      },
    });
    expect(up.status()).toBe(201);
    const asset = await up.json();
    expect(asset.kind).toBe("image");
    expect(asset.url).toContain("/media/");

    // Full fetch
    const media = await request.get(asset.url);
    expect(media.status()).toBe(200);
    expect(media.headers()["content-type"]).toContain("image/png");
    expect(media.headers()["cache-control"]).toBe("no-cache");
    const unchanged = await request.get(asset.url, { headers: { "If-None-Match": media.headers().etag } });
    expect(unchanged.status()).toBe(304);

    // Range request -> 206 Partial Content
    const ranged = await request.get(asset.url, { headers: { Range: "bytes=0-9" } });
    expect(ranged.status()).toBe(206);
    expect(ranged.headers()["cache-control"]).toBe("no-cache");

    // Delete -> media gone
    const del = await request.delete("/api/assets/" + asset.id);
    expect(del.ok()).toBeTruthy();
    const gone = await request.get(asset.url);
    expect(gone.status()).toBe(404);
  });

  test("rejects unsupported file type", async ({ request }) => {
    await request.post("/api/login", { data: { password: PASSWORD } });
    const r = await request.post("/api/assets", {
      multipart: { file: { name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"a":1}') } },
    });
    expect(r.status()).toBe(400);
  });

  test("kind filter returns only matching assets", async ({ request }) => {
    await request.post("/api/login", { data: { password: PASSWORD } });
    await request.post("/api/assets", {
      multipart: { file: { name: "k.png", mimeType: "image/png", buffer: PNG }, title: "kind-test" },
    });
    const images = await (await request.get("/api/assets?kind=image")).json();
    expect(images.every((a) => a.kind === "image")).toBe(true);
    const videos = await (await request.get("/api/assets?kind=video")).json();
    expect(videos.every((a) => a.kind === "video")).toBe(true);
  });
});

test.describe("API — hardening (audit 2026-11-16)", () => {
  test("uploaded media is served with a sandboxed, script-free CSP", async ({ request }) => {
    await request.post("/api/login", { data: { password: PASSWORD } });
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const up = await request.post("/api/assets", {
      multipart: { file: { name: "x.svg", mimeType: "image/svg+xml", buffer: svg }, title: "csp-test-" + Date.now() },
    });
    expect(up.status()).toBe(201);
    const asset = await up.json();
    try {
      const media = await request.get(asset.url);
      const csp = media.headers()["content-security-policy"] || "";
      expect(csp).toContain("sandbox");
      expect(csp).toContain("default-src 'none'");
    } finally {
      await request.delete("/api/assets/" + asset.id);
    }
  });

  test("public asset list omits the uploader's original file name", async ({ playwright, baseURL }) => {
    const admin = await playwright.request.newContext({ baseURL });
    await admin.post("/api/login", { data: { password: PASSWORD } });
    const title = "private-name-" + Date.now();
    const up = await admin.post("/api/assets", {
      multipart: { file: { name: "Jane-Doe-at-clinic.png", mimeType: "image/png", buffer: PNG }, title },
    });
    const asset = await up.json();
    expect(asset.originalName).toBe("Jane-Doe-at-clinic.png");
    const anon = await playwright.request.newContext({ baseURL });
    try {
      const pub = (await (await anon.get("/api/assets")).json()).find((a) => a.id === asset.id);
      expect(pub).toBeTruthy();
      expect(pub.originalName).toBeUndefined();
    } finally {
      await admin.delete("/api/assets/" + asset.id);
      await admin.dispose();
      await anon.dispose();
    }
  });

  test("an unknown cover image is a 400 JSON error, not a 500", async ({ request }) => {
    await request.post("/api/login", { data: { password: PASSWORD } });
    const r = await request.post("/api/posts", { data: { title: "Bad cover " + Date.now(), coverAssetId: 99999999 } });
    expect(r.status()).toBe(400);
    expect(await r.json()).toEqual({ error: "Cover image not found." });
  });

  test("a malformed JSON body gets a JSON error", async ({ request }) => {
    await request.post("/api/login", { data: { password: PASSWORD } });
    const r = await request.post("/api/posts", {
      headers: { "Content-Type": "application/json" },
      data: "{not json",
    });
    expect(r.status()).toBe(400);
    expect(await r.json()).toEqual({ error: "Request body is not valid JSON." });
  });

  test("a malformed cookie does not break the session endpoint", async ({ request }) => {
    const r = await request.get("/api/session", { headers: { Cookie: "other=%E0%A4%A; gmvis_admin=%" } });
    expect(r.status()).toBe(200);
    expect((await r.json()).authenticated).toBe(false);
  });
});
