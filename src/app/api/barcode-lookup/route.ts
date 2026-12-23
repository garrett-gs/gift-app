import { NextResponse } from "next/server";

type Offer = {
  price?: number | string;
  list_price?: number | string;
  currency?: string;
  condition?: string;
  updated_t?: number;
  link?: string;
  merchant?: string;
};

// The database's own "lowest recorded price" can be years old or plain wrong
// ($3 for a game console), so use the newest US price for a new one.
function latestOffer(offers: Offer[] = []): Offer | undefined {
  return offers
    .filter(
      (o) =>
        Number(o.price) > 0 &&
        (!o.currency || o.currency === "USD") &&
        (!o.condition || /^new$/i.test(o.condition))
    )
    .sort((a, b) => (b.updated_t ?? 0) - (a.updated_t ?? 0))[0];
}

function offerPrices(offer?: Offer) {
  const price = Number(offer?.price) || null;
  const list = Number(offer?.list_price) || 0;
  return { price, regularPrice: price && list > price ? list : null };
}

export async function POST(request: Request) {
  try {
    const { barcode } = await request.json();

    if (!barcode || typeof barcode !== "string") {
      return NextResponse.json({ error: "Barcode is required" }, { status: 400 });
    }

    // Stores also print their own codes, which no product database knows
    if (!/^\d{8,14}$/.test(barcode)) {
      return NextResponse.json({ found: false, barcode });
    }

    function truncate(str: string, max = 900): string {
      if (!str || str.length <= max) return str;
      return str.slice(0, max).trimEnd() + "...";
    }

    // Try UPC itemdb
    try {
      const upcRes = await fetch(
        `https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "GIFTApp/1.0",
          },
          signal: AbortSignal.timeout(5000),
        }
      );

      // 429 means the free daily limit ran out
      if (!upcRes.ok) console.error("[barcode] upcitemdb", upcRes.status);
      if (upcRes.ok) {
        const upcData = await upcRes.json();
        if (upcData.items && upcData.items.length > 0) {
          const item = upcData.items[0];
          const offer = latestOffer(item.offers);
          const seller: Offer | undefined = offer?.link ? offer : item.offers?.[0];
          return NextResponse.json({
            found: true,
            name: item.title || "",
            description: truncate(item.description || ""),
            ...offerPrices(offer),
            imageUrl: item.images?.[0] || "",
            url: seller?.link || "",
            // The link goes through the database, so it can't tell which store it is
            store: seller?.link ? (seller.merchant || "").slice(0, 100) : "",
            source: "upcitemdb",
          });
        }
      }
    } catch {
      // Continue to next source
    }

    // Try Open Food Facts
    try {
      const offRes = await fetch(
        `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
        {
          headers: { "User-Agent": "GIFTApp/1.0" },
          signal: AbortSignal.timeout(5000),
        }
      );

      if (offRes.ok) {
        const offData = await offRes.json();
        if (offData.status === 1 && offData.product) {
          const p = offData.product;
          return NextResponse.json({
            found: true,
            name: p.product_name || p.product_name_en || "",
            description: truncate(p.generic_name || p.categories || ""),
            price: null,
            imageUrl:
              p.image_front_url ||
              p.image_url ||
              p.image_front_small_url ||
              "",
            url: `https://world.openfoodfacts.org/product/${barcode}`,
            source: "openfoodfacts",
          });
        }
      }
    } catch {
      // Continue to next source
    }

    // Try Open Beauty Facts (cosmetics/beauty products)
    try {
      const obfRes = await fetch(
        `https://world.openbeautyfacts.org/api/v0/product/${barcode}.json`,
        {
          headers: { "User-Agent": "GIFTApp/1.0" },
          signal: AbortSignal.timeout(5000),
        }
      );

      if (obfRes.ok) {
        const obfData = await obfRes.json();
        if (obfData.status === 1 && obfData.product) {
          const p = obfData.product;
          return NextResponse.json({
            found: true,
            name: p.product_name || "",
            description: truncate(p.generic_name || ""),
            price: null,
            imageUrl: p.image_front_url || p.image_url || "",
            url: `https://world.openbeautyfacts.org/product/${barcode}`,
            source: "openbeautyfacts",
          });
        }
      }
    } catch {
      // Continue
    }

    console.warn("[barcode] not found", barcode);
    return NextResponse.json({
      found: false,
      barcode,
      message: "Product not found in our databases.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to look up barcode" },
      { status: 500 }
    );
  }
}
