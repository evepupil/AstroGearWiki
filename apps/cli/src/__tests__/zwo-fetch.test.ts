import { describe, expect, it } from "vitest";
import { extractHtmlMetadata } from "../commands/html-fetch.js";
import { inferZwoCategory, mapZwoProductToDraft } from "../commands/zwo-fetch.js";

describe("CLI Track 1 ZWO WooCommerce mapper and Track 2 HTML metadata", () => {
  it("maps ZWO Store API products into normalized drafts", () => {
    const seestar = mapZwoProductToDraft(
      {
        id: 101,
        name: "Seestar S50 All-in-One Smart Telescope",
        slug: "seestar-s50",
        permalink: "https://www.zwoastro.com/product/seestar-s50/",
        sku: "SEESTAR-S50",
        prices: { price: "49900", currency_code: "USD", currency_minor_unit: 2 },
        categories: [{ id: 1, name: "Smart Telescopes", slug: "smart-telescopes" }],
        images: [{ src: "https://www.zwoastro.com/wp-content/uploads/seestar-s50.jpg" }],
      },
      "2026-12-24T00:00:00Z",
    );

    expect(seestar.suggestedCategory).toBe("smart_telescope");
    expect(seestar.priceUsd).toBe(499);
    expect(seestar.sku).toBe("SEESTAR-S50");

    expect(
      inferZwoCategory({
        id: 102,
        name: "ZWO AM5N Harmonic Equatorial Mount",
        slug: "zwo-am5n",
        permalink: "https://www.zwoastro.com/product/zwo-am5n/",
      }),
    ).toBe("mount");

    expect(
      inferZwoCategory({
        id: 103,
        name: "ZWO ASI2600MC Pro Cooled Camera",
        slug: "asi2600mc-pro",
        permalink: "https://www.zwoastro.com/product/asi2600mc-pro/",
      }),
    ).toBe("camera");
  });

  it("extracts title and meta description from public HTML snapshots", () => {
    const meta = extractHtmlMetadata(
      '<html><head><title>Askar FRA400</title><meta name="description" content="72mm f/5.6 Petzval"></head></html>',
    );
    expect(meta.title).toBe("Askar FRA400");
    expect(meta.metaDescription).toBe("72mm f/5.6 Petzval");
  });
});
