const { test, expect } = require("@playwright/test");

const PUBLIC_PAGES = [
  "/", "/about.html", "/activities.html", "/news.html", "/news-article.html",
  "/blog.html", "/gallery.html",
  "/get-involved.html", "/contact.html", "/complaints.html",
  "/safeguarding.html", "/constitution.html", "/404.html",
  "/privacy.html", "/cookies.html", "/terms.html", "/sitemap.html",
];

/* ============================================================
   No pricing anywhere
   ============================================================ */
test.describe("No pricing content", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} has no price/cost wording`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const text = await page.locator("body").innerText();
      expect(text).not.toContain("£");
      expect(text).not.toMatch(/free taster/i);
      expect(text).not.toMatch(/session is free/i);
      expect(text).not.toMatch(/affordable/i);
      expect(text).not.toMatch(/kit to buy/i);
    });
  }
});

/* ============================================================
   Global "Listen to this page" TTS control
   ============================================================ */
test.describe("Page-wide TTS", () => {
  const sample = ["/", "/about.html", "/safeguarding.html", "/constitution.html", "/gallery.html", "/404.html"];
  for (const path of sample) {
    test(`${path} has the 'Listen to this page' control`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const btn = page.locator(".page-reader");
      await expect(btn).toBeVisible();
      await expect(btn).toHaveAttribute("aria-label", /listen to this page/i);
    });
  }

  test("hero 'Listen' button still present on content pages", async ({ page }) => {
    await page.goto("/about.html");
    await expect(page.locator("[data-readaloud]").first()).toBeAttached();
  });
});

/* ============================================================
   YouTube in socials + home social card
   ============================================================ */
test.describe("Social links", () => {
  test("footer has a YouTube link on content pages", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('.site-footer a[aria-label="YouTube"]')).toHaveCount(1);
  });

  test("home page has a social card featuring YouTube", async ({ page }) => {
    await page.goto("/");
    const card = page.locator(".social-card");
    await expect(card).toBeVisible();
    await expect(card.locator(".social-link")).toHaveCount(4);
    await expect(card.locator('.social-link[aria-label*="YouTube"]')).toBeVisible();
    await expect(card.locator('.social-link[aria-label*="Facebook"]')).toBeVisible();
  });

  test("contact page keeps YouTube in both footer and aside socials", async ({ page }) => {
    await page.goto("/contact.html");
    await expect(page.locator('a[aria-label="YouTube"]')).toHaveCount(2);
  });
});

/* ============================================================
   Safeguarding + Constitution pages
   ============================================================ */
test.describe("Policy pages", () => {
  test("safeguarding page loads with key safeguarding content", async ({ page }) => {
    await page.goto("/safeguarding.html");
    await expect(page.locator("h1")).toHaveText(/safeguarding policy/i);
    await expect(page.locator("body")).toContainText("999");
    await expect(page.locator("body")).toContainText(/report a concern/i);
  });

  test("constitution page loads with key governance clauses", async ({ page }) => {
    await page.goto("/constitution.html");
    await expect(page.locator("h1")).toHaveText(/constitution/i);
    await expect(page.locator("body")).toContainText(/membership/i);
    await expect(page.locator("body")).toContainText(/dissolution/i);
  });

  test("footer policy links exist and resolve", async ({ page }) => {
    await page.goto("/");
    const links = page.locator(".footer-policies a");
    await expect(links).toHaveCount(6); // + privacy, cookies, terms, site map (July 2026)
    for (const link of await links.all()) {
      const href = await link.getAttribute("href");
      const res = await page.request.get(href);
      expect(res.status(), `${href} should resolve`).toBe(200);
    }
  });
});

/* ============================================================
   Product-owner revisions
   ============================================================ */
test.describe("Product-owner revisions", () => {
  test("footer lists affiliated organisations as clickable links", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".footer-partners a")).toHaveCount(4);
    await expect(page.locator('.footer-partners a[href*="goalballuk"]')).toHaveCount(1);
    await expect(page.locator('.footer-partners a[href*="ecb.co.uk"]')).toHaveCount(1);
    await expect(page.locator('.footer-partners a[href*="bcew"]')).toHaveCount(1);
    await expect(page.locator('.footer-partners a[href*="britishblindsport"]')).toHaveCount(1);
  });

  test("complaint call-to-action is softened to 'Share a concern'", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".site-footer")).toContainText("Share a concern");
    await expect(page.locator("body")).not.toContainText("Make a complaint");
    await page.goto("/complaints.html");
    await expect(page.locator("h1")).not.toHaveText(/make a complaint/i);
  });

  test("get-involved has a sponsors section with benefits and logo slots", async ({ page }) => {
    await page.goto("/get-involved.html");
    await expect(page.locator("#spon-h")).toBeVisible();
    await expect(page.locator(".sponsor-slot")).toHaveCount(4);
    await expect(page.locator("body")).toContainText(/become a sponsor/i);
  });

  test("contact form lets you pick individual sports and answer light questions", async ({ page }) => {
    await page.goto("/contact.html");
    await expect(page.locator('input[name="c-sports"]').first()).toBeAttached();
    await expect(page.locator('input[name="c-experience"]').first()).toBeAttached();
    // "What do you do?" block removed per PO final amends 26.07 ("keep it simple")
    await expect(page.locator('input[name="c-occupation"]')).toHaveCount(0);
  });

  test("football is presented as coming soon and cricket is at Astley Bridge", async ({ page }) => {
    await page.goto("/activities.html");
    await expect(page.locator("#football")).toContainText(/coming soon/i);
    await expect(page.locator("body")).toContainText("Astley Bridge");
    await expect(page.locator("body")).not.toContainText(/sight categories/i);
  });

  test("home reflects 2024 founding and thanks volunteers", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toContainText("Est. 2024");
    await expect(page.locator("body")).not.toContainText("Est. 2019");
    await expect(page.locator("#vol-h")).toBeVisible();
    await expect(page.locator("#vol-h")).toHaveText("Powered by volunteers");
  });

  test("activities page links to YouTube", async ({ page }) => {
    await page.goto("/activities.html");
    await expect(page.locator('main a[aria-label*="YouTube"]')).toHaveCount(1);
  });
});

/* ============================================================
   Product-owner feedback V1 (July 2026 spreadsheet)
   ============================================================ */
test.describe("PO feedback V1 — home", () => {
  test("home H1 is the SEO title with the strapline below it", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText(/blind & visually impaired sports/i);
    await expect(page.locator("body")).toContainText("Sport without limits. Community without barriers.");
  });

  test("the three promises use the light rows, not purple-on-purple", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".promise-row")).toHaveCount(3);
    await expect(page.locator(".promise-row").last()).toContainText(/community first/i);
  });

  test("accessibility button announces itself as screen settings", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".a11y-fab")).toHaveAttribute("aria-label", /screen settings/i);
  });

  test("about page tells Our Journey with the champions milestone", async ({ page }) => {
    await page.goto("/about.html");
    await expect(page.locator("body")).toContainText("Our Journey");
    await expect(page.locator("body")).toContainText(/champions in our first season/i);
    await expect(page.locator(".keyline-box")).toHaveCount(2);
  });
});

/* ============================================================
   Product-owner feedback V2 (July 2026 spreadsheets)
   ============================================================ */
test.describe("PO feedback V2 — shared chrome carried across every page", () => {
  // The V2 header (social icons + a dedicated menu bar) and footer ("Stay in
  // touch" social quadrant, 5 columns, contact under the logo) were signed off
  // on the home page and must be identical on all public pages — see M1.
  test("every public page uses the home header (menu bar + header social icons)", async ({ page }) => {
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      await expect(page.locator(".menu-bar #menu"), `${path} menu bar`).toHaveCount(1);
      await expect(page.locator(".header-socials"), `${path} header socials`).toHaveCount(1);
    }
  });

  test("every public page uses the home footer (5-col grid + 'Stay in touch' socials)", async ({ page }) => {
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      await expect(page.locator(".site-footer .footer-grid.cols-5"), `${path} footer grid`).toHaveCount(1);
      await expect(page.locator(".site-footer")).toContainText("Stay in touch");
      await expect(page.locator(".site-footer .socials a[aria-label='Facebook']")).toHaveCount(1);
    }
  });

  test("the old 'disc' Facebook icon is gone everywhere (now a plain 'f')", async ({ page }) => {
    // The client asked for the Facebook mark to be a white 'f' inside the circle,
    // not the old disc-with-cut-out glyph. Lock the old path out site-wide.
    for (const path of PUBLIC_PAGES) {
      const res = await page.request.get(path);
      const html = await res.text();
      expect(html, `${path} still ships the old Facebook disc path`).not.toContain("M22 12a10 10 0 1 0-11.6 9.9");
    }
  });
});

test.describe("PO feedback V2 — About & Activities content", () => {
  test("about 'Mission & vision' block gains a 'Why we exist' heading and 'Our purpose'", async ({ page }) => {
    await page.goto("/about.html");
    await expect(page.locator("body")).toContainText("Why we exist");
    await expect(page.locator(".keyline-box").first()).toContainText("Our purpose");
    await expect(page.locator("body")).not.toContainText("Our mission");
  });

  test("about 'meet the teams' uses the new heading and volunteer-led copy", async ({ page }) => {
    await page.goto("/about.html");
    await expect(page.locator("body")).toContainText("The people who power our sports");
    await expect(page.locator("body")).not.toContainText("The people behind each sport");
  });

  test("activities 'Watch us on YouTube' button uses the gold style", async ({ page }) => {
    await page.goto("/activities.html");
    await expect(page.locator('main a[aria-label*="YouTube"]')).toHaveClass(/\bgold\b/);
  });
});

/* ============================================================
   Product-owner feedback V1 for News / Blog / Get Involved
   (26.07.26 spreadsheet)
   ============================================================ */
test.describe("PO feedback — news, blog, get involved (July 2026)", () => {
  test("news hero uses the approved intro line", async ({ page }) => {
    await page.goto("/news.html");
    await expect(page.locator("body")).toContainText(
      "Match reports, club news and upcoming events — so you never miss a session, fixture or social."
    );
  });

  test("news articles carry colour-coded category chips and link to the detail page", async ({ page }) => {
    await page.goto("/news.html");
    const chips = page.locator(".cards .cat");
    await expect(chips).toHaveCount(6);
    await expect(page.locator(".cat-cricket")).toBeVisible();
    // every Read more goes to a real article page, not "#"
    const links = page.locator('a.card[href^="news-article.html?a="]');
    await expect(links).toHaveCount(6);
  });

  test("news detail page renders the requested article, and the latest without a slug", async ({ page }) => {
    await page.goto("/news-article.html?a=goalball-cup-2026");
    await expect(page.locator("h1")).toHaveText("Falcons place third at regional goalball cup");
    await expect(page.locator("#art-body p").first()).toBeVisible();
    await page.goto("/news-article.html");
    await expect(page.locator("h1")).toHaveText("Summer cricket season kicks off at Sale");
  });

  test("text boxes are white on cream, not yellow-on-yellow", async ({ page }) => {
    await page.goto("/news.html");
    const bg = await page.locator(".event-row").first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe("rgb(255, 255, 255)");
  });

  test("get-involved uses solid purple buttons and strong tick bullets", async ({ page }) => {
    await page.goto("/get-involved.html");
    await expect(page.locator("main .btn.ghost")).toHaveCount(0);
    await expect(page.locator(".tick")).toHaveCount(11);
    const tickBg = await page.locator(".tick").first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(tickBg).toBe("rgb(91, 44, 131)"); // --purple-600
  });

  test("about banner drops the 'welcoming everyone with open arms' tail", async ({ page }) => {
    await page.goto("/about.html");
    await expect(page.locator("main .band .lede").first()).not.toContainText("welcoming everyone with open arms");
  });

  test("blog cards use the news-card design with a category chip", async ({ page, request }) => {
    // Seed a published post through the API so the card renderer has data.
    const title = `Chip check ${Date.now()}`;
    const login = await request.post("/api/login", { data: { password: "test-admin-pass" } });
    expect(login.ok()).toBeTruthy();
    const created = await request.post("/api/posts", {
      data: { title, category: "Tips", excerpt: "Chip render check.", body: "Body.", published: true },
    });
    expect(created.ok()).toBeTruthy();

    await page.goto("/blog.html");
    const card = page.locator(".card", { hasText: title });
    await expect(card.locator(".cat.cat-tips")).toBeVisible();
  });
});

/* ============================================================
   Product-owner final amends (26.07.26 "GMVIZ final amends")
   ============================================================ */
test.describe("PO final amends — get involved, news detail, contact", () => {
  test("get-involved opens with 'Join our community' and the volunteer intro", async ({ page }) => {
    await page.goto("/get-involved.html");
    await expect(page.locator("#join-h")).toHaveText("Join our community");
    await expect(page.locator("body")).toContainText("every contribution makes a difference");
    await expect(page.locator("body")).toContainText("you'll make a lasting impact");
  });

  test("news list can filter by category", async ({ page }) => {
    await page.goto("/news.html");
    const pills = page.locator('[aria-label="Filter news by category"] button');
    await expect(pills).toHaveCount(7);
    await pills.filter({ hasText: "Cricket" }).click();
    await expect(page.locator("#news-cards > a:visible")).toHaveCount(1);
    await pills.filter({ hasText: "All news" }).click();
    await expect(page.locator("#news-cards > a:visible")).toHaveCount(6);
  });

  test("news article has 'The full story' header and three related stories", async ({ page }) => {
    await page.goto("/news-article.html?a=spring-walks-2026");
    await expect(page.locator("main")).toContainText("The full story");
    await expect(page.locator("#rel-h")).toHaveText("Related stories");
    const related = page.locator("#art-related > a.card");
    await expect(related).toHaveCount(3);
    // never relates to itself
    await expect(page.locator('#art-related a[href*="spring-walks-2026"]')).toHaveCount(0);
  });

  test("home stats strip is centred as a group", async ({ page }) => {
    await page.goto("/");
    const d = await page.evaluate(() => {
      const dl = document.querySelector('section[aria-label="At a glance"] dl');
      const kids = [...dl.children].map((c) => c.getBoundingClientRect());
      const r = dl.getBoundingClientRect();
      const unionCentre = (Math.min(...kids.map((k) => k.left)) + Math.max(...kids.map((k) => k.right))) / 2;
      return Math.abs(unionCentre - (r.left + r.width / 2));
    });
    expect(d).toBeLessThan(8);
  });

  // PO 13.09.26: on phones the four figures form a 2×2 grid ("quadrant"),
  // never an uneven 3+1 wrap; desktop keeps the single spread-out row.
  test("home stats strip is a 2×2 grid on phones and one row on desktop", async ({ page }) => {
    const rowCounts = () => page.evaluate(() => {
      const kids = [...document.querySelectorAll('section[aria-label="At a glance"] dl > div')];
      const top = (k) => Math.round(k.getBoundingClientRect().top);
      const tops = [...new Set(kids.map(top))].sort((a, b) => a - b);
      return tops.map((t) => kids.filter((k) => top(k) === t).length);
    });
    await page.goto("/");
    for (const width of [360, 390, 430, 600, 740, 820]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await rowCounts(), `at ${width}px`).toEqual([2, 2]);
    }
    for (const width of [860, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await rowCounts(), `at ${width}px`).toEqual([4]);
    }
  });

  /* ---------------------------------------------------------------
     PO photos and videos (Nasim, 13.09.26): real photos replace the
     placeholders on home/about, and cricket + goalball each get a video on
     the activities page. Videos must stay captioned and described — the
     audience is blind and partially sighted, and axe's video-caption rule
     fails a <video> without a captions track.
     --------------------------------------------------------------- */
  test("home 'Who we are' shows the goalball team photo with real alt text", async ({ page }) => {
    await page.goto("/");
    const img = page.locator('section[aria-labelledby="who-h"] img');
    await expect(img).toHaveAttribute("src", /home-goalball-team\.jpg$/);
    expect((await img.getAttribute("alt")).length).toBeGreaterThan(30);
  });

  test("home activity cards: cricket and goalball have photos, the other four keep the placeholder", async ({ page }) => {
    await page.goto("/");
    const cards = page.locator("#act-cards .card");
    await expect(cards).toHaveCount(6);
    await expect(cards.nth(0).locator("img")).toHaveAttribute("src", /home-sport-cricket\.jpg$/);
    await expect(cards.nth(1).locator("img")).toHaveAttribute("src", /home-sport-goalball\.jpg$/);
    await expect(page.locator("#act-cards .card-media.ph")).toHaveCount(4);
  });

  test("about 'Meet the teams' shows the cricket and goalball photos", async ({ page }) => {
    await page.goto("/about.html");
    const cards = page.locator("main .cards article.card");
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0).locator("img")).toHaveAttribute("src", /about-falcons-t20-final\.jpg$/);
    await expect(cards.nth(0).locator("img")).toHaveAttribute("alt", /Yasmin Qureshi/);
    await expect(cards.nth(1).locator("img")).toHaveAttribute("src", /about-goalball-team\.jpg$/);
    await expect(cards.nth(2).locator(".ph")).toHaveCount(1);
  });

  test("activities has a captioned and described video for cricket and for goalball", async ({ page }) => {
    await page.goto("/activities.html");
    const expected = [
      { article: "#cricket", file: "falcons-t20-final-2026", poster: "activities-cricket-video.jpg" },
      { article: "#goalball", file: "goalball-2026", poster: "activities-goalball-video.jpg" },
    ];
    for (const e of expected) {
      const fig = page.locator(`${e.article} figure.video-figure`);
      const video = fig.locator("video");
      await expect(video).toHaveCount(1);
      await expect(video).toHaveAttribute("controls", "");
      await expect(video).toHaveAttribute("preload", "none");
      await expect(video).toHaveAttribute("poster", new RegExp(e.poster + "$"));
      expect((await video.getAttribute("aria-label")).length).toBeGreaterThan(20);
      await expect(video.locator("source")).toHaveAttribute("src", new RegExp(`assets/video/${e.file}\\.mp4$`));
      await expect(video.locator('track[kind="captions"]')).toHaveCount(1);
      await expect(video.locator('track[kind="descriptions"]')).toHaveCount(1);
      await expect(fig.locator("figcaption")).toBeVisible();
      await expect(fig.locator("figcaption .video-desc")).not.toBeEmpty();
    }
    await expect(page.locator("main video")).toHaveCount(2);
  });

  test("video files and WebVTT tracks are served", async ({ request }) => {
    for (const f of ["falcons-t20-final-2026", "goalball-2026"]) {
      for (const kind of ["captions", "descriptions"]) {
        const r = await request.get(`/assets/video/${f}.${kind}.vtt`);
        expect(r.status(), `${f}.${kind}.vtt`).toBe(200);
        expect((await r.text()).startsWith("WEBVTT")).toBe(true);
      }
      const head = await request.head(`/assets/video/${f}.mp4`);
      expect(head.status(), `${f}.mp4`).toBe(200);
      expect(head.headers()["content-type"]).toMatch(/^video\/mp4/);
    }
  });

  test("footer columns are evenly spaced across the content column", async ({ page }) => {
    await page.goto("/");
    const m = await page.evaluate(() => {
      const grid = document.querySelector(".footer-grid.cols-5");
      const cols = [...grid.children].map((c) => c.getBoundingClientRect());
      const g = grid.getBoundingClientRect();
      const gaps = [];
      for (let i = 1; i < cols.length; i++) gaps.push(cols[i].left - cols[i - 1].right);
      return { gaps, left: cols[0].left - g.left, right: g.right - cols[cols.length - 1].right };
    });
    // even visible gaps between column contents…
    for (const gap of m.gaps) expect(Math.abs(gap - m.gaps[0])).toBeLessThan(2);
    // …flush to the content column edges (under "Home", ending at "Join in")
    expect(m.left).toBeLessThan(2);
    expect(m.right).toBeLessThan(2);
  });

  test("contact form asks for the message straight after the enquiry topic", async ({ page }) => {
    await page.goto("/contact.html");
    const order = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll("#c-topic, #c-message, input[name='c-sports']"));
      return ids.map((el) => el.id || el.name);
    });
    expect(order[0]).toBe("c-topic");
    expect(order[1]).toBe("c-message");
  });

  test("contact page reads 'Get in touch' with the simplified form", async ({ page }) => {
    await page.goto("/contact.html");
    await expect(page.locator("main")).toContainText("Get in touch");
    await expect(page.locator("body")).not.toContainText("General enquiry");
    await expect(page.locator("body")).not.toContainText("Reach us directly");
    await expect(page.locator("legend", { hasText: "Contact preference" })).toBeAttached();
    const chipBg = await page.locator(".radio-chip").first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(chipBg).not.toBe("rgba(0, 0, 0, 0)"); // pale yellow fill, not transparent
  });
});
