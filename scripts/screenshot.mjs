// Automated visual & interactive acceptance probe for AstroGearWiki using local Windows Edge.
// Usage:
//   1. Against static export output (`apps/site/out`):
//      node scripts/screenshot.mjs [sceneName...]
//   2. Against a running dev/preview server:
//      node scripts/screenshot.mjs --url http://127.0.0.1:3000 [sceneName...]
// Outputs PNG screenshots and JSON summary report to `artifacts/screens/`.

import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const OUT_DIR = "apps/site/out";
const SHOT_DIR = "artifacts/screens";
const REPORT_FILE = join(SHOT_DIR, "report.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

// Detects leaked untranslated i18n dictionary keys like "fov.pageTitle" or "nav.rigBuilder"
const LEAKED_I18N_KEY_RE =
  /\b(?:nav|home|fov|rig|gear|detail|compare|vs|backfocus|warning|lifecycle|footer|common|error|brand|country|directory|data|guides|glossary|search|category|compliance|affiliate|provenance)\.[a-z][a-zA-Z0-9_]+\b/g;

function parseCliArgs(argv) {
  let targetOrigin = null;
  let skipProbes = false;
  const requestedScenes = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--url") {
      const next = argv[i + 1];
      if (!next) {
        throw new Error("Missing URL value after --url (expected e.g. --url http://127.0.0.1:3000)");
      }
      targetOrigin = next.replace(/\/+$/, "");
      i += 1;
    } else if (arg.startsWith("--url=")) {
      targetOrigin = arg.slice("--url=".length).replace(/\/+$/, "");
    } else if (arg === "--skip-probes") {
      skipProbes = true;
    } else if (!arg.startsWith("--")) {
      requestedScenes.push(arg);
    }
  }

  return { targetOrigin, skipProbes, requestedScenes };
}

function resolveStaticFile(pathname) {
  let decodedPath = "/";
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    decodedPath = pathname;
  }

  const safeRelative = normalize(decodedPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const candidates = [
    join(OUT_DIR, safeRelative),
    join(OUT_DIR, `${safeRelative}.html`),
    join(OUT_DIR, safeRelative, "index.html"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

async function startStaticOutServer() {
  if (!existsSync(join(OUT_DIR, "index.html"))) {
    throw new Error(
      `Static build output not found at ${OUT_DIR}/index.html. Run "pnpm build" first or pass "--url http://127.0.0.1:3000".`,
    );
  }

  const server = createServer((req, res) => {
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    const file = resolveStaticFile(reqUrl.pathname);

    if (!file) {
      const notFoundPage = join(OUT_DIR, "404.html");
      if (existsSync(notFoundPage)) {
        res.writeHead(404, { "content-type": MIME_TYPES[".html"] });
        res.end(readFileSync(notFoundPage));
        return;
      }
      res.writeHead(404, { "content-type": MIME_TYPES[".txt"] });
      res.end("404 Not Found");
      return;
    }

    const mime = MIME_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
    res.writeHead(200, { "content-type": mime });
    res.end(readFileSync(file));
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Failed to bind ephemeral local port for static screenshot server.");
  }

  return {
    origin: `http://127.0.0.1:${String(address.port)}`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
      }),
  };
}

const desktop = { viewport: { width: 1440, height: 900 } };
const mobile = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
};

async function clickHeaderThemeButton(page, modeIndex) {
  // Header theme group always has 3 buttons in order: Light (0), Dark (1), Red Night (2)
  const themeGroups = page.locator('header div[role="group"]');
  const groupCount = await themeGroups.count();
  let targetButton = null;
  for (let i = 0; i < groupCount; i += 1) {
    const grp = themeGroups.nth(i);
    if ((await grp.locator("button").count()) === 3) {
      targetButton = grp.locator("button").nth(modeIndex);
      break;
    }
  }
  if (!targetButton) {
    throw new Error("Header tri-state theme switcher group (3 buttons) not found");
  }
  await targetButton.click();
  await page.waitForTimeout(180);
}

async function assertThemeApplied(page, expectedTheme) {
  const info = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");

    const toRgba = (cssColor) => {
      if (!ctx || !cssColor || cssColor === "transparent") return null;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0, 0, 0, 0)";
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const data = ctx.getImageData(0, 0, 1, 1).data;
      return { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
    };

    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const cardEl = document.querySelector('[data-slot="card"], main section, header');
    const cardBg = cardEl ? getComputedStyle(cardEl).backgroundColor : bodyBg;

    const brightWhiteSurfaces = [];
    if (document.documentElement.dataset.theme === "red-night") {
      const elements = document.querySelectorAll("main *, header *, footer *");
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 24 || rect.height < 24) continue;
        const rgba = toRgba(getComputedStyle(el).backgroundColor);
        if (!rgba || rgba.a < 0.2) continue;
        if (rgba.r > 180 && rgba.g > 180 && rgba.b > 180) {
          brightWhiteSurfaces.push(
            `${el.tagName}.${String(el.className).slice(0, 40)}=rgb(${rgba.r},${rgba.g},${rgba.b})`,
          );
          if (brightWhiteSurfaces.length >= 5) break;
        }
      }
    }

    return {
      dataTheme: document.documentElement.dataset.theme ?? null,
      storedTheme: window.localStorage.getItem("agw_theme"),
      bodyBg,
      bodyRgba: toRgba(bodyBg),
      cardBg,
      cardRgba: toRgba(cardBg),
      brightWhiteSurfaces,
    };
  });

  if (info.dataTheme !== expectedTheme) {
    throw new Error(`Expected data-theme="${expectedTheme}", got "${String(info.dataTheme)}"`);
  }
  if (info.storedTheme !== expectedTheme) {
    throw new Error(`Expected localStorage agw_theme="${expectedTheme}", got "${String(info.storedTheme)}"`);
  }

  if (expectedTheme === "red-night") {
    const bodyRgb = info.bodyRgba;
    const cardRgb = info.cardRgba;
    if (!bodyRgb || bodyRgb.r > 40 || bodyRgb.g > 15 || bodyRgb.b > 15 || bodyRgb.r <= bodyRgb.g) {
      throw new Error(`Red Night body background is not deep red: ${info.bodyBg} (${JSON.stringify(bodyRgb)})`);
    }
    if (!cardRgb || cardRgb.r > 50 || cardRgb.g > 20 || cardRgb.b > 20 || cardRgb.r < cardRgb.g) {
      throw new Error(`Red Night card/header background has glare: ${info.cardBg} (${JSON.stringify(cardRgb)})`);
    }
    if (info.brightWhiteSurfaces.length > 0) {
      throw new Error(`Red Night mode leaked bright white surfaces: ${info.brightWhiteSurfaces.join("; ")}`);
    }
  }
}

async function scrollAndDecodeAllImages(page) {
  await page.evaluate(async () => {
    // Force eager fetch on lazy images (including off-screen horizontal carousel slides) so every image URL is genuinely fetched and decoded.
    for (const img of document.images) {
      if (img.loading === "lazy") {
        img.loading = "eager";
      }
    }
    const step = Math.max(240, Math.floor(window.innerHeight * 0.6));
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 45));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(180);

  await page.evaluate(async () => {
    const imgs = [...document.images];
    await Promise.race([
      Promise.all(
        imgs.map(
          (img) =>
            new Promise((resolve) => {
              if (img.complete && img.naturalWidth > 0) {
                resolve();
                return;
              }
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
              if (img.decode) {
                img.decode().then(resolve).catch(resolve);
              }
            }),
        ),
      ),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  });
}

async function collectPageDiagnostics(page) {
  return page.evaluate(async (keyRegexSource) => {
    const overflowPx = Math.round(document.documentElement.scrollWidth - window.innerWidth);
    const imgs = [...document.images];
    const brokenImages = imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute("src") ?? "(no src)");

    // Also verify SVG <image href="..."> targets load with naturalWidth > 0
    const svgImageEls = [...document.querySelectorAll("svg image")];
    const svgHrefs = [
      ...new Set(
        svgImageEls
          .map((el) => el.getAttribute("href") ?? el.getAttribute("xlink:href"))
          .filter((href) => typeof href === "string" && href.trim() !== ""),
      ),
    ];
    for (const href of svgHrefs) {
      const ok = await new Promise((resolve) => {
        const probe = new Image();
        probe.onload = () => resolve(probe.naturalWidth > 0);
        probe.onerror = () => resolve(false);
        probe.src = href;
      });
      if (!ok) {
        brokenImages.push(href);
      }
    }

    // Header layout guard: desktop primary nav must never overlap search box, and header controls must stay inside viewport
    let headerIssue = null;
    const header = document.querySelector("header");
    if (header) {
      const nav = header.querySelector('nav[aria-label="Primary"]');
      const searchInput = header.querySelector('input[type="search"]');
      if (nav && searchInput) {
        const navRect = nav.getBoundingClientRect();
        const searchRect = searchInput.getBoundingClientRect();
        if (navRect.width > 0 && searchRect.width > 0 && navRect.right > searchRect.left + 2) {
          headerIssue = `Header primary nav overlaps search bar (nav.right=${Math.round(navRect.right)} > search.left=${Math.round(searchRect.left)})`;
        }
      }
      const headerButtons = [...header.querySelectorAll("button, a")];
      for (const el of headerButtons) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.right > window.innerWidth + 1) {
          headerIssue = `Header control clipped at right edge (right=${Math.round(rect.right)} > innerWidth=${String(window.innerWidth)})`;
          break;
        }
      }
    }

    const bodyText = document.body?.innerText ?? "";
    const re = new RegExp(keyRegexSource, "g");
    const leakedKeys = [...new Set(bodyText.match(re) ?? [])];

    return {
      overflowPx,
      imageCount: imgs.length + svgHrefs.length,
      brokenImages,
      leakedKeys,
      headerIssue,
      bodyTextLength: bodyText.trim().length,
    };
  }, LEAKED_I18N_KEY_RE.source);
}

function buildScenes() {
  return {
    // === 1. Desktop 1440x900 Light (Direction A Default) ===
    "home-desktop": {
      context: desktop,
      path: "/",
      theme: "light",
      fullPage: true,
    },
    "fov-smart-desktop": {
      context: desktop,
      path: "/fov-simulator/",
      theme: "light",
      fullPage: true,
      assert: async (page) => {
        const text = await page.locator("main").innerText();
        if (!text.includes("Seestar S50") || !text.includes("DWARF 3")) {
          throw new Error("FOV Track A default smart scopes missing Seestar S50 or DWARF 3");
        }
        if (!text.includes("M31")) {
          throw new Error("FOV Track A default target missing M31");
        }
      },
    },
    "fov-mosaic-desktop": {
      context: desktop,
      path: "/fov-simulator/",
      theme: "light",
      fullPage: false,
      act: async (page) => {
        const mosaicSwitch = page.locator("#fov-mosaic-switch");
        await mosaicSwitch.click();
        await page.waitForTimeout(200);
      },
      assert: async (page) => {
        const checked = await page.locator("#fov-mosaic-switch").getAttribute("aria-checked");
        if (checked !== "true") {
          throw new Error(`Expected #fov-mosaic-switch aria-checked="true", got "${String(checked)}"`);
        }
        const url = page.url();
        if (!url.includes("ms=2x2")) {
          throw new Error(`Expected URL to reflect ms=2x2 after enabling mosaic, got ${url}`);
        }
      },
    },
    "fov-custom-desktop": {
      context: desktop,
      path: "/fov-simulator/",
      theme: "light",
      fullPage: true,
      act: async (page) => {
        const customTab = page.locator('main [role="tab"]').nth(1);
        await customTab.click();
        await page.waitForTimeout(220);
      },
      assert: async (page) => {
        const selected = await page.locator('main [role="tab"]').nth(1).getAttribute("aria-selected");
        if (selected !== "true") {
          throw new Error("Failed to switch to Track B (Custom Optical Chain) tab");
        }
        const text = await page.locator("main").innerText();
        if (!text.includes('"/px') && !text.includes("Bin 1×1")) {
          throw new Error("Track B optical telemetry / sampling scale not rendered");
        }
        // Confirm Image Circle vignetting SVG exists in Track B
        const svgCount = await page.locator("main svg").count();
        if (svgCount < 2) {
          throw new Error(`Expected sky viewport + image circle gauge SVGs in Track B, found ${String(svgCount)}`);
        }
      },
    },
    "rig-default-desktop": {
      context: desktop,
      path: "/rig-builder/",
      theme: "light",
      fullPage: true,
      assert: async (page) => {
        const tableText = await page.locator("main table").first().innerText();
        if (!tableText.includes("FRA400") || !tableText.includes("AM5N") || !tableText.includes("ASI2600")) {
          throw new Error("Rig Builder default BOM should contain FRA400 + 0.7x + AM5N + ASI2600");
        }
        const mainText = await page.locator("main").innerText();
        if (!mainText.includes("55.67") || !mainText.includes("17.5")) {
          throw new Error("Rig Builder default state missing 55.67 mm effective target or 17.5 mm camera flange");
        }
      },
    },
    "rig-tilt-removed-desktop": {
      context: desktop,
      path: "/rig-builder/",
      theme: "light",
      fullPage: false,
      act: async (page) => {
        // Locate tilt plate switch (the last switch in the left controls panel, inside Section 4 Camera)
        const tiltSwitch = page.locator("main button[role='switch']").last();
        await tiltSwitch.click();
        await page.waitForTimeout(220);
      },
      assert: async (page) => {
        const text = await page.locator("main").innerText();
        if (!text.includes("12.5")) {
          throw new Error("Removing tilt plate did not update camera flange distance from 17.5 mm to 12.5 mm");
        }
        const url = page.url();
        if (!url.includes("tp=1")) {
          throw new Error(`Expected URL to reflect tp=1 after removing tilt plate, got ${url}`);
        }
      },
    },
    "rig-pitch-conflict-desktop": {
      context: desktop,
      path: "/rig-builder/",
      theme: "light",
      fullPage: true,
      act: async (page) => {
        const pitchPresetBtn = page.locator("main button", { hasText: /M42×1\.0|M42≠T2/ }).first();
        await pitchPresetBtn.click();
        await page.waitForTimeout(240);
      },
      assert: async (page) => {
        const hasHatch = (await page.locator('main rect[fill="url(#agw-train-danger-hatch)"]').count()) > 0;
        if (!hasHatch) {
          throw new Error("M42×1.0 pitch conflict preset did not render blocking danger hazard hatch in SVG");
        }
        const text = await page.locator("main").innerText();
        if (!text.includes("M42×0.75") || !text.includes("M42×1.0")) {
          throw new Error("M42×1.0 pitch conflict details missing thread pitch comparison text");
        }
      },
    },
    "smart-telescopes-desktop": {
      context: desktop,
      path: "/smart-telescopes/",
      theme: "light",
      fullPage: true,
    },
    "gear-fra400-desktop": {
      context: desktop,
      path: "/gear/telescopes/askar-fra400/",
      theme: "light",
      fullPage: true,
    },
    "gear-orion-legacy-desktop": {
      context: desktop,
      path: "/gear/mounts/orion-sirius-eq-g/",
      theme: "light",
      fullPage: true,
      assert: async (page) => {
        const sponsoredCount = await page.locator('a[rel*="sponsored"]').count();
        if (sponsoredCount > 0) {
          throw new Error(`Bankrupt legacy page must have 0 rel="sponsored" links, found ${String(sponsoredCount)}`);
        }
        const legacyBannerCount = await page.locator("main section.border-dashed").count();
        if (legacyBannerCount === 0) {
          throw new Error("Bankrupt legacy page missing dashed Legacy Archive banner");
        }
        const buyButtonCount = await page
          .locator("main a", { hasText: /Buy|Check Price|Shop at|Astroshop|Agena|High Point|Amazon/i })
          .count();
        if (buyButtonCount > 0) {
          throw new Error(`Bankrupt legacy page must not render buy buttons, found ${String(buyButtonCount)}`);
        }
      },
    },
    "vs-seestar-dwarf-desktop": {
      context: desktop,
      path: "/vs/seestar-s50-vs-dwarf-3/",
      theme: "light",
      fullPage: true,
    },
    "backfocus-redcat-asi2600-desktop": {
      context: desktop,
      path: "/backfocus/redcat-51-with-zwo-asi2600mc-pro/",
      theme: "light",
      fullPage: true,
    },
    "data-desktop": {
      context: desktop,
      path: "/data/",
      theme: "light",
      fullPage: true,
    },

    // === 2. Desktop 1440x900 Dark & Red Night ===
    "fov-dark-desktop": {
      context: desktop,
      path: "/fov-simulator/",
      theme: "light",
      fullPage: false,
      act: async (page) => {
        await clickHeaderThemeButton(page, 1);
      },
      assert: async (page) => {
        await assertThemeApplied(page, "dark");
      },
    },
    "fov-red-night-desktop": {
      context: desktop,
      path: "/fov-simulator/",
      theme: "light",
      fullPage: true,
      act: async (page) => {
        await clickHeaderThemeButton(page, 2);
      },
      assert: async (page) => {
        await assertThemeApplied(page, "red-night");
      },
    },
    "rig-dark-desktop": {
      context: desktop,
      path: "/rig-builder/",
      theme: "light",
      fullPage: false,
      act: async (page) => {
        await clickHeaderThemeButton(page, 1);
      },
      assert: async (page) => {
        await assertThemeApplied(page, "dark");
      },
    },
    "rig-red-night-desktop": {
      context: desktop,
      path: "/rig-builder/",
      theme: "light",
      fullPage: true,
      act: async (page) => {
        await clickHeaderThemeButton(page, 2);
      },
      assert: async (page) => {
        await assertThemeApplied(page, "red-night");
      },
    },

    // === 3. Mobile 390x844 (Light + Red Night) ===
    "home-mobile": {
      context: mobile,
      path: "/",
      theme: "light",
      fullPage: true,
    },
    "fov-mobile": {
      context: mobile,
      path: "/fov-simulator/",
      theme: "light",
      fullPage: true,
    },
    "fov-red-night-mobile": {
      context: mobile,
      path: "/fov-simulator/",
      theme: "light",
      fullPage: false,
      act: async (page) => {
        await clickHeaderThemeButton(page, 2);
      },
      assert: async (page) => {
        await assertThemeApplied(page, "red-night");
      },
    },
    "rig-mobile": {
      context: mobile,
      path: "/rig-builder/",
      theme: "light",
      fullPage: true,
    },
    "rig-red-night-mobile": {
      context: mobile,
      path: "/rig-builder/",
      theme: "light",
      fullPage: false,
      act: async (page) => {
        await clickHeaderThemeButton(page, 2);
      },
      assert: async (page) => {
        await assertThemeApplied(page, "red-night");
      },
    },
    "compare-mobile": {
      context: mobile,
      path: "/compare/",
      theme: "light",
      fullPage: true,
    },
    "de-vs-mobile": {
      context: mobile,
      path: "/de/vs/seestar-s50-vs-dwarf-3/",
      theme: "light",
      fullPage: true,
    },

    // === 4. German / Japanese Long-Word Pages (Desktop 1440 & Mobile 390) ===
    "de-fov-desktop": {
      context: desktop,
      path: "/de/fov-simulator/",
      theme: "light",
      fullPage: false,
    },
    "de-fov-mobile": {
      context: mobile,
      path: "/de/fov-simulator/",
      theme: "light",
      fullPage: false,
    },
    "de-rig-desktop": {
      context: desktop,
      path: "/de/rig-builder/",
      theme: "light",
      fullPage: false,
    },
    "de-rig-mobile": {
      context: mobile,
      path: "/de/rig-builder/",
      theme: "light",
      fullPage: false,
    },
    "de-gear-fra400-desktop": {
      context: desktop,
      path: "/de/gear/telescopes/askar-fra400/",
      theme: "light",
      fullPage: false,
    },
    "de-gear-fra400-mobile": {
      context: mobile,
      path: "/de/gear/telescopes/askar-fra400/",
      theme: "light",
      fullPage: false,
    },
    "ja-fov-desktop": {
      context: desktop,
      path: "/ja/fov-simulator/",
      theme: "light",
      fullPage: false,
    },
    "ja-fov-mobile": {
      context: mobile,
      path: "/ja/fov-simulator/",
      theme: "light",
      fullPage: false,
    },
    "ja-rig-desktop": {
      context: desktop,
      path: "/ja/rig-builder/",
      theme: "light",
      fullPage: false,
    },
    "ja-rig-mobile": {
      context: mobile,
      path: "/ja/rig-builder/",
      theme: "light",
      fullPage: false,
    },
    "ja-vs-desktop": {
      context: desktop,
      path: "/ja/vs/seestar-s50-vs-dwarf-3/",
      theme: "light",
      fullPage: false,
    },
    "ja-vs-mobile": {
      context: mobile,
      path: "/ja/vs/seestar-s50-vs-dwarf-3/",
      theme: "light",
      fullPage: false,
    },

    // === 5. Corrupted URL Parameter Resilience Scenes ===
    "fov-corrupt-url-desktop": {
      context: desktop,
      path: "/fov-simulator/?mode=broken&target=nope&scopes=bad",
      theme: "light",
      fullPage: false,
      assert: async (page) => {
        const statusBanner = page.locator('main [role="status"]').first();
        if ((await statusBanner.count()) === 0) {
          throw new Error("FOV corrupted URL did not display fallback recovery notice banner ([role='status'])");
        }
        const mainLen = (await page.locator("main").innerText()).trim().length;
        if (mainLen < 120) {
          throw new Error("FOV corrupted URL rendered blank or truncated main content");
        }
      },
    },
    "rig-corrupt-url-desktop": {
      context: desktop,
      path: "/rig-builder/?ota=bad&mount=bad&cam=bad",
      theme: "light",
      fullPage: false,
      assert: async (page) => {
        const statusBanner = page.locator('main [role="status"]').first();
        if ((await statusBanner.count()) === 0) {
          throw new Error(
            "Rig Builder corrupted URL did not display fallback recovery notice banner ([role='status'])",
          );
        }
        const mainLen = (await page.locator("main").innerText()).trim().length;
        if (mainLen < 120) {
          throw new Error("Rig Builder corrupted URL rendered blank or truncated main content");
        }
      },
    },
  };
}

async function runInteractiveProbes(browser, baseOrigin) {
  const probeResults = [];

  async function execProbe(name, fn) {
    const context = await browser.newContext({
      ...desktop,
      reducedMotion: "reduce",
      acceptDownloads: true,
    });
    await context.addInitScript(() => {
      window.localStorage.setItem("agw_theme", "light");
    });

    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];

    const attachListeners = (page) => {
      page.on("pageerror", (err) => pageErrors.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("requestfailed", (req) => {
        failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? "failed"})`);
      });
      page.on("response", (res) => {
        if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
          failedRequests.push(`${res.url()} (HTTP ${String(res.status())})`);
        }
      });
    };

    let assertionError = null;
    let detail = "";
    try {
      detail = (await fn(context, attachListeners)) ?? "ok";
    } catch (err) {
      assertionError = err instanceof Error ? err.message : String(err);
    } finally {
      await context.close();
    }

    const passed =
      assertionError === null && pageErrors.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
    probeResults.push({
      name,
      passed,
      detail,
      assertionError,
      consoleErrors,
      pageErrors,
      failedRequests,
    });

    console.log(
      `[probe] ${name}: ${passed ? `PASS (${detail})` : "FAIL"}${
        assertionError ? ` | assert: ${assertionError}` : ""
      }${consoleErrors.length > 0 ? ` | consoleErrors: ${consoleErrors.join("; ")}` : ""}${
        pageErrors.length > 0 ? ` | pageErrors: ${pageErrors.join("; ")}` : ""
      }${failedRequests.length > 0 ? ` | failedRequests: ${failedRequests.join("; ")}` : ""}`,
    );
  }

  // Probe 1: FOV Simulator Share Link Round-Trip
  await execProbe("fov-share-link-roundtrip", async (context, attachListeners) => {
    const page1 = await context.newPage();
    attachListeners(page1);
    await page1.goto(`${baseOrigin}/fov-simulator/`, { waitUntil: "networkidle" });
    await page1.evaluate(() => document.fonts.ready);

    // Switch target to M42 and enable 2x2 mosaic
    await page1.locator("main button[aria-pressed]", { hasText: "M42" }).first().click();
    await page1.locator("#fov-mosaic-switch").click();
    await page1.waitForTimeout(250);

    const sharedUrl = page1.url();
    if (!sharedUrl.includes("t=m42") || !sharedUrl.includes("ms=2x2")) {
      throw new Error(`FOV share URL did not encode state properly: ${sharedUrl}`);
    }

    const page2 = await context.newPage();
    attachListeners(page2);
    await page2.goto(sharedUrl, { waitUntil: "networkidle" });
    await page2.evaluate(() => document.fonts.ready);
    await page2.waitForTimeout(250);

    const m42Pressed = await page2
      .locator("main button[aria-pressed]", { hasText: "M42" })
      .first()
      .getAttribute("aria-pressed");
    const mosaicChecked = await page2.locator("#fov-mosaic-switch").getAttribute("aria-checked");
    if (m42Pressed !== "true" || mosaicChecked !== "true") {
      throw new Error(
        `FOV share link failed to restore state (m42=${String(m42Pressed)}, mosaic=${String(mosaicChecked)})`,
      );
    }
    return sharedUrl.replace(baseOrigin, "");
  });

  // Probe 2: Rig Builder Share Link Round-Trip
  await execProbe("rig-share-link-roundtrip", async (context, attachListeners) => {
    const page1 = await context.newPage();
    attachListeners(page1);
    await page1.goto(`${baseOrigin}/rig-builder/`, { waitUntil: "networkidle" });
    await page1.evaluate(() => document.fonts.ready);

    // Click M42x1.0 pitch conflict preset and toggle tilt plate removal
    await page1
      .locator("main button", { hasText: /M42×1\.0|M42≠T2/ })
      .first()
      .click();
    await page1.waitForTimeout(180);
    await page1.locator("main button[role='switch']").last().click();
    await page1.waitForTimeout(250);

    const sharedUrl = page1.url();
    if (!sharedUrl.includes("baader-vintage-m42x1-adapter-trap") || !sharedUrl.includes("tp=1")) {
      throw new Error(`Rig share URL did not encode preset + tilt plate: ${sharedUrl}`);
    }

    const page2 = await context.newPage();
    attachListeners(page2);
    await page2.goto(sharedUrl, { waitUntil: "networkidle" });
    await page2.evaluate(() => document.fonts.ready);
    await page2.waitForTimeout(250);

    const hasHatch = (await page2.locator('main rect[fill="url(#agw-train-danger-hatch)"]').count()) > 0;
    const text = await page2.locator("main").innerText();
    if (!hasHatch || !text.includes("12.5")) {
      throw new Error(`Rig share link failed to restore conflict + 12.5mm tilt removal (hatch=${String(hasHatch)})`);
    }
    return sharedUrl.replace(baseOrigin, "");
  });

  // Probe 3: FOV Simulator Export PNG Canvas Synthesis
  await execProbe("fov-export-png", async (context, attachListeners) => {
    const page = await context.newPage();
    attachListeners(page);
    await page.goto(`${baseOrigin}/fov-simulator/`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    const exportBtn = page.locator("main button", { hasText: /Export PNG/i }).first();
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 10000 }), exportBtn.click()]);
    const filename = download.suggestedFilename();
    const downloadPath = await download.path();
    if (!filename.endsWith(".png") || !downloadPath) {
      throw new Error(`Unexpected FOV PNG download: filename=${filename}`);
    }
    const buf = readFileSync(downloadPath);
    if (buf.length < 5000 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
      throw new Error(`FOV Export PNG produced invalid PNG buffer (${String(buf.length)} bytes)`);
    }
    return `${filename} (${String(buf.length)} bytes)`;
  });

  // Probe 4: Rig Builder Export PNG Canvas Synthesis
  await execProbe("rig-export-png", async (context, attachListeners) => {
    const page = await context.newPage();
    attachListeners(page);
    await page.goto(`${baseOrigin}/rig-builder/`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    const exportBtn = page.locator("main button", { hasText: /Export PNG/i }).first();
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 10000 }), exportBtn.click()]);
    const filename = download.suggestedFilename();
    const downloadPath = await download.path();
    if (!filename.endsWith(".png") || !downloadPath) {
      throw new Error(`Unexpected Rig PNG download: filename=${filename}`);
    }
    const buf = readFileSync(downloadPath);
    if (buf.length < 5000 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
      throw new Error(`Rig Export PNG produced invalid PNG buffer (${String(buf.length)} bytes)`);
    }
    return `${filename} (${String(buf.length)} bytes)`;
  });

  return probeResults;
}

async function launchEdgeOrChromium() {
  try {
    const browser = await chromium.launch({ channel: "msedge" });
    return { browser, engine: "msedge" };
  } catch {
    console.warn("Windows Edge (msedge) channel unavailable; falling back to bundled Chromium.");
    const browser = await chromium.launch();
    return { browser, engine: "chromium" };
  }
}

const { targetOrigin, skipProbes, requestedScenes } = parseCliArgs(process.argv.slice(2));
const SCENES = buildScenes();
const sceneNames = requestedScenes.length > 0 ? requestedScenes : Object.keys(SCENES);

for (const name of sceneNames) {
  if (!SCENES[name]) {
    throw new Error(`Unknown screenshot scene "${name}". Available: ${Object.keys(SCENES).join(", ")}`);
  }
}

mkdirSync(SHOT_DIR, { recursive: true });

const staticServer = targetOrigin === null ? await startStaticOutServer() : null;
const baseOrigin = targetOrigin ?? staticServer.origin;
const { browser, engine } = await launchEdgeOrChromium();
console.log(`Browser engine: ${engine} | Origin: ${baseOrigin} | Scenes: ${String(sceneNames.length)}`);

const sceneResults = [];
let probeResults = [];

try {
  for (const name of sceneNames) {
    const scene = SCENES[name];
    const context = await browser.newContext({
      ...scene.context,
      reducedMotion: "reduce",
    });

    const initialTheme = scene.theme ?? "light";
    await context.addInitScript((theme) => {
      window.localStorage.setItem("agw_theme", theme);
    }, initialTheme);

    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("requestfailed", (req) => {
      failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? "failed"})`);
    });
    page.on("response", (res) => {
      if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
        failedRequests.push(`${res.url()} (HTTP ${String(res.status())})`);
      }
    });

    let assertionError = null;
    let diagnostics = {
      overflowPx: 0,
      imageCount: 0,
      brokenImages: [],
      leakedKeys: [],
      bodyTextLength: 0,
    };

    try {
      await page.goto(`${baseOrigin}${scene.path}`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(160);

      if (scene.act) {
        await scene.act(page);
      }

      await scrollAndDecodeAllImages(page);
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          }),
      );

      diagnostics = await collectPageDiagnostics(page);

      if (diagnostics.headerIssue) {
        throw new Error(diagnostics.headerIssue);
      }

      if (scene.assert) {
        await scene.assert(page);
      }

      const outputPath = join(SHOT_DIR, `${name}.png`);
      await page.screenshot({
        path: outputPath,
        fullPage: scene.fullPage === true,
      });
    } catch (err) {
      assertionError = err instanceof Error ? err.message : String(err);
      try {
        await page.screenshot({ path: join(SHOT_DIR, `${name}.png`), fullPage: false });
      } catch {
        // Ignore fallback screenshot error
      }
    } finally {
      await context.close();
    }

    const passed =
      assertionError === null &&
      consoleErrors.length === 0 &&
      pageErrors.length === 0 &&
      failedRequests.length === 0 &&
      diagnostics.overflowPx <= 1 &&
      diagnostics.brokenImages.length === 0 &&
      diagnostics.leakedKeys.length === 0;

    sceneResults.push({
      name,
      path: scene.path,
      viewport: scene.context.viewport,
      passed,
      overflowPx: diagnostics.overflowPx,
      imageCount: diagnostics.imageCount,
      brokenImages: diagnostics.brokenImages,
      leakedKeys: diagnostics.leakedKeys,
      consoleErrors,
      pageErrors,
      failedRequests,
      assertionError,
    });

    const flags = [];
    if (diagnostics.overflowPx > 1) flags.push(`overflow=${String(diagnostics.overflowPx)}px`);
    if (diagnostics.brokenImages.length > 0) flags.push(`brokenImgs=${String(diagnostics.brokenImages.length)}`);
    if (diagnostics.leakedKeys.length > 0) flags.push(`leakedKeys=${diagnostics.leakedKeys.join(",")}`);
    if (consoleErrors.length > 0) flags.push(`consoleErrors=${String(consoleErrors.length)}`);
    if (pageErrors.length > 0) flags.push(`pageErrors=${String(pageErrors.length)}`);
    if (failedRequests.length > 0) flags.push(`failedReq=${String(failedRequests.length)}`);
    if (assertionError) flags.push(`assert="${assertionError}"`);

    console.log(
      `[scene] ${name}: ${passed ? "PASS" : "FAIL"} (overflow=${String(diagnostics.overflowPx)}px, imgs=${String(
        diagnostics.imageCount,
      )})${flags.length > 0 ? ` | ${flags.join(" | ")}` : ""}`,
    );
  }

  if (!skipProbes && requestedScenes.length === 0) {
    probeResults = await runInteractiveProbes(browser, baseOrigin);
  }
} finally {
  await browser.close();
  if (staticServer !== null) {
    await staticServer.close();
  }
}

const summary = {
  engine,
  totalScenes: sceneResults.length,
  passedScenes: sceneResults.filter((s) => s.passed).length,
  failedScenes: sceneResults.filter((s) => !s.passed).length,
  totalProbes: probeResults.length,
  passedProbes: probeResults.filter((p) => p.passed).length,
  failedProbes: probeResults.filter((p) => !p.passed).length,
  totalOverflowFailures: sceneResults.filter((s) => s.overflowPx > 1).length,
  totalConsoleErrors:
    sceneResults.reduce((acc, s) => acc + s.consoleErrors.length, 0) +
    probeResults.reduce((acc, p) => acc + p.consoleErrors.length, 0),
  totalPageErrors:
    sceneResults.reduce((acc, s) => acc + s.pageErrors.length, 0) +
    probeResults.reduce((acc, p) => acc + p.pageErrors.length, 0),
  totalFailedRequests:
    sceneResults.reduce((acc, s) => acc + s.failedRequests.length, 0) +
    probeResults.reduce((acc, p) => acc + p.failedRequests.length, 0),
  totalBrokenImages: sceneResults.reduce((acc, s) => acc + s.brokenImages.length, 0),
  totalLeakedKeys: sceneResults.reduce((acc, s) => acc + s.leakedKeys.length, 0),
  scenes: sceneResults,
  probes: probeResults,
};

writeFileSync(REPORT_FILE, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
console.log(
  `\nSUMMARY: engine=${engine}, scenes=${String(summary.passedScenes)}/${String(summary.totalScenes)}, probes=${String(
    summary.passedProbes,
  )}/${String(summary.totalProbes)}, overflowFails=${String(summary.totalOverflowFailures)}, consoleErrors=${String(
    summary.totalConsoleErrors,
  )}, pageErrors=${String(summary.totalPageErrors)}, failedRequests=${String(
    summary.totalFailedRequests,
  )}, brokenImages=${String(summary.totalBrokenImages)}, leakedKeys=${String(summary.totalLeakedKeys)}`,
);

if (summary.failedScenes > 0 || summary.failedProbes > 0) {
  process.exitCode = 1;
}
