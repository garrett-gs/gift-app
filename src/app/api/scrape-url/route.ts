import { NextResponse } from "next/server";

// Firecrawl can take 10–30s on heavily protected retailer pages.
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    const html = await fetchPageHtml(url);
    if (!html) {
      return NextResponse.json({ error: "Could not fetch URL" }, { status: 400 });
    }

    // JSON-LD Product blocks often carry price (and richer name/image/description)
    // when OG tags don't. Many retailers (NFM, most Demandware/Salesforce Commerce
    // sites, Shopify) put price only here.
    const ld = extractProductJsonLd(html);

    const ogImage = extractMeta(html, 'property="og:image"') ||
      extractMeta(html, "property='og:image'") ||
      extractMeta(html, 'name="og:image"') ||
      ld.image;

    const ogTitle = extractMeta(html, 'property="og:title"') ||
      extractMeta(html, "property='og:title'") ||
      extractMeta(html, 'name="og:title"') ||
      ld.name ||
      extractTitle(html);

    // Prefer the richest description we can find. Product JSON-LD often has the
    // real blurb while OG is generic ("Shop X at Site.com").
    const ogDescription = pickLongest([
      extractMeta(html, 'property="og:description"'),
      extractMeta(html, "property='og:description'"),
      extractMeta(html, 'name="description"'),
      ld.description,
    ]);

    const ogPrice = extractMeta(html, 'property="product:price:amount"') ||
      extractMeta(html, 'property="og:price:amount"') ||
      ld.price;

    // Make relative image URLs absolute
    let imageUrl = ogImage || "";
    if (imageUrl && !imageUrl.startsWith("http")) {
      const urlObj = new URL(url);
      imageUrl = imageUrl.startsWith("/")
        ? `${urlObj.origin}${imageUrl}`
        : `${urlObj.origin}/${imageUrl}`;
    }

    // Detect if product has sizes
    const category = detectCategory(html, url);
    const availableSizes = extractSizes(html, category);

    return NextResponse.json({
      title: decodeEntities(ogTitle || "").slice(0, 200),
      description: decodeEntities(ogDescription || "").slice(0, 900),
      image: imageUrl,
      price: ogPrice ? parseFloat(ogPrice) : null,
      category,
      availableSizes,
    });
  } catch {
    return NextResponse.json({ error: "Failed to scrape URL" }, { status: 500 });
  }
}

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

// Big retailers (Amazon, Target, REI...) block requests from datacenter IPs
// like Vercel's. Firecrawl fetches through anti-bot proxies, so try it first
// when a key is configured, and fall back to a direct fetch otherwise.
async function fetchPageHtml(url: string): Promise<string | null> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (apiKey) {
    try {
      const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url, formats: ["rawHtml"], proxy: "auto" }),
        signal: AbortSignal.timeout(45000),
      });
      if (res.ok) {
        const json = await res.json();
        const html = json?.data?.rawHtml;
        const status = json?.data?.metadata?.statusCode;
        if (typeof html === "string" && html && (!status || status < 400)) {
          return html;
        }
      } else {
        console.error("Firecrawl scrape failed", res.status, await res.text().catch(() => ""));
      }
    } catch (err) {
      console.error("Firecrawl scrape error", err);
    }
  }

  try {
    const res = await fetch(url, {
      headers: BROWSER_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

function extractMeta(html: string, attr: string): string | null {
  // Match both content="..." and content='...' formats, and handle attr before or after content
  const pattern1 = new RegExp(
    `<meta[^>]*${attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^>]*content=["']([^"']*)["'][^>]*/?>`,
    "i"
  );
  const pattern2 = new RegExp(
    `<meta[^>]*content=["']([^"']*)["'][^>]*${attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^>]*/?>`,
    "i"
  );

  const match1 = html.match(pattern1);
  if (match1) return match1[1];

  const match2 = html.match(pattern2);
  if (match2) return match2[1];

  return null;
}

function pickLongest(candidates: (string | null | undefined)[]): string | null {
  let best: string | null = null;
  for (const c of candidates) {
    if (typeof c !== "string") continue;
    const trimmed = c.trim();
    if (!trimmed) continue;
    if (!best || trimmed.length > best.length) best = trimmed;
  }
  return best;
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match ? match[1].trim() : null;
}

type LdFields = {
  name: string | null;
  description: string | null;
  image: string | null;
  price: string | null;
};

function extractProductJsonLd(html: string): LdFields {
  const empty: LdFields = { name: null, description: null, image: null, price: null };
  const scriptRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRe.exec(html)) !== null) {
    const raw = match[1].trim();
    if (!raw) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      continue;
    }
    const product = findProductNode(parsed);
    if (product) return readProductFields(product);
  }
  return empty;
}

function findProductNode(node: unknown): Record<string, unknown> | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findProductNode(child);
      if (found) return found;
    }
    return null;
  }
  if (typeof node !== "object") return null;
  const obj = node as Record<string, unknown>;
  const type = obj["@type"];
  const typeMatches = Array.isArray(type)
    ? type.some((t) => typeof t === "string" && t.toLowerCase() === "product")
    : typeof type === "string" && type.toLowerCase() === "product";
  if (typeMatches) return obj;
  // schema.org @graph wrapper
  const graph = obj["@graph"];
  if (graph) {
    const found = findProductNode(graph);
    if (found) return found;
  }
  return null;
}

function readProductFields(product: Record<string, unknown>): LdFields {
  const name = typeof product.name === "string" ? product.name : null;
  const description = typeof product.description === "string" ? product.description : null;

  // image: string | string[] | { url: string }
  let image: string | null = null;
  const img = product.image;
  if (typeof img === "string") image = img;
  else if (Array.isArray(img) && typeof img[0] === "string") image = img[0];
  else if (img && typeof img === "object" && typeof (img as Record<string, unknown>).url === "string") {
    image = (img as Record<string, string>).url;
  }

  // price: offers can be Offer, AggregateOffer, or array of either
  let price: string | null = null;
  const offers = product.offers;
  const offerList = Array.isArray(offers) ? offers : offers ? [offers] : [];
  for (const offer of offerList) {
    if (!offer || typeof offer !== "object") continue;
    const o = offer as Record<string, unknown>;
    const candidate = o.price ?? o.lowPrice;
    if (typeof candidate === "string" || typeof candidate === "number") {
      price = String(candidate);
      break;
    }
  }

  return { name, description, image, price };
}

function detectCategory(html: string, url: string): string | null {
  const lower = html.toLowerCase();
  const urlLower = url.toLowerCase();

  // Check URL patterns
  const shoeKeywords = ["/shoes", "/sneakers", "/boots", "/sandals", "/footwear"];
  if (shoeKeywords.some((k) => urlLower.includes(k))) return "shoes";

  const clothingKeywords = [
    "/clothing", "/apparel", "/shirts", "/pants", "/dresses",
    "/jackets", "/tops", "/bottoms", "/sweaters", "/hoodies",
  ];
  if (clothingKeywords.some((k) => urlLower.includes(k))) return "clothing";

  // Check page content for size selectors
  const sizePatterns = [
    /select[^>]*size/i,
    /data-size/i,
    /size-selector/i,
    /sizeSelector/i,
    /"size"\s*:/i,
    /aria-label="[^"]*size/i,
  ];

  const hasSizeSelector = sizePatterns.some((p) => p.test(html));
  if (!hasSizeSelector) return null;

  // Determine if it's shoes or clothing based on size values
  const shoePatterns = /\b(shoe\s*size|us\s*\d+\.?\d*|eu\s*\d+|uk\s*\d+)\b/i;
  if (shoePatterns.test(html)) return "shoes";

  // Check for clothing size labels
  const clothingSizePattern = /\b(XXS|XS|S|M|L|XL|XXL|2XL|3XL|Small|Medium|Large|X-Large)\b/;
  if (clothingSizePattern.test(html)) return "clothing";

  return null;
}

function extractSizes(html: string, category: string | null): string[] {
  if (!category) return [];

  const sizes: string[] = [];

  if (category === "clothing") {
    const clothingSizes = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
    for (const size of clothingSizes) {
      // Look for size options in the HTML
      const patterns = [
        new RegExp(`value=["']${size}["']`, "i"),
        new RegExp(`>${size}<`, "i"),
        new RegExp(`"${size}"`, "i"),
        new RegExp(`aria-label=["'][^"']*${size}[^"']*["']`, "i"),
      ];
      if (patterns.some((p) => p.test(html))) {
        sizes.push(size);
      }
    }
    // If we detected clothing but couldn't find specific sizes, return all standard sizes
    if (sizes.length === 0) return clothingSizes;
  }

  if (category === "shoes") {
    const shoeSizes = ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14"];
    for (const size of shoeSizes) {
      const patterns = [
        new RegExp(`value=["']${size.replace(".", "\\.")}["']`),
        new RegExp(`>${size}<`),
        new RegExp(`"${size.replace(".", "\\.")}"`),
      ];
      if (patterns.some((p) => p.test(html))) {
        sizes.push(size);
      }
    }
    if (sizes.length === 0) return shoeSizes;
  }

  return sizes;
}
