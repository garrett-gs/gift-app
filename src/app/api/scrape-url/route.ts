import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Firecrawl can take 10–30s on heavily protected retailer pages.
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    // Lookups can cost money, so only for people with an account. The app sends
    // its login cookie; /api/items/add passes on the share extension's token.
    const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser(token);
    if (!user) {
      return NextResponse.json({ error: "Please log in again to look up links." }, { status: 401 });
    }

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
      ld.image ||
      extractMeta(html, 'name="twitter:image"') ||
      extractMeta(html, 'itemprop="image"') ||
      extractAmazonImage(html);

    const ogTitle = extractElementText(html, "productTitle") ||
      extractMeta(html, 'property="og:title"') ||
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
      extractMeta(html, 'itemprop="price"') ||
      ld.price ||
      extractPriceFromMarkup(html);

    // Regular (pre-sale) price — only kept when it's higher than the current price
    let price = parsePrice(ogPrice);
    let regularPrice = parsePrice(extractRegularPrice(html) || ld.regularPrice);
    // Stores using the sale tag put the regular price in the ordinary one
    const metaSale = parsePrice(extractMeta(html, 'property="product:sale_price:amount"'));
    if (metaSale !== null && price !== null && metaSale < price) {
      regularPrice = price;
      price = metaSale;
    }
    if (price === null || regularPrice === null || regularPrice <= price || regularPrice > price * 20) {
      regularPrice = null;
    }

    // Make relative image URLs absolute
    let imageUrl = ogImage || "";
    if (imageUrl && !imageUrl.startsWith("http")) {
      const urlObj = new URL(url);
      imageUrl = imageUrl.startsWith("/")
        ? `${urlObj.origin}${imageUrl}`
        : `${urlObj.origin}/${imageUrl}`;
    }

    // Detect if product has sizes
    const category = detectCategory(html, url, ogTitle || "");
    const availableSizes = extractSizes(html, category);

    return NextResponse.json({
      title: cleanTitle(decodeEntities(ogTitle || "")).slice(0, 200),
      description: stripTags(decodeEntities(ogDescription || "")).slice(0, 900),
      image: imageUrl,
      price,
      regularPrice,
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

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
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
  // Find each <meta> tag containing the attribute, then read its content value
  // using whichever quote character opened it (so "Men's" isn't cut at the ').
  const attrRe = new RegExp(attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const tagRe = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[0];
    if (!attrRe.test(tag)) continue;
    const c = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (c) return c[1] ?? c[2] ?? null;
  }
  return null;
}

// Text content of an element by id, e.g. Amazon's <span id="productTitle">.
function extractElementText(html: string, id: string): string | null {
  const m = html.match(new RegExp(`id=["']${id}["'][^>]*>([\\s\\S]*?)</`, "i"));
  if (!m) return null;
  const text = m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return text || null;
}

// Amazon has no og:image; the main photo is on #landingImage.
function extractAmazonImage(html: string): string | null {
  const hires = html.match(/data-old-hires=["'](https:[^"']+)["']/i);
  if (hires) return hires[1];
  const json = html.match(/"hiRes":"(https:[^"]+)"/);
  if (json) return json[1];
  const landing = html.match(/id=["']landingImage["'][^>]*\bsrc=["'](https:[^"']+)["']/i) ||
    html.match(/\bsrc=["'](https:[^"']+)["'][^>]*id=["']landingImage["']/i);
  if (landing) return landing[1];
  const dyn = html.match(/data-a-dynamic-image=["']\{&quot;(https:[^&]+)&quot;/i) ||
    html.match(/data-a-dynamic-image=["']\{"(https:[^"]+)"/i);
  return dyn ? dyn[1] : null;
}

// Pre-sale price shown struck through next to a sale price.
function extractRegularPrice(html: string): string | null {
  const patterns: RegExp[] = [
    // Amazon "List Price" / "Typical price" basis price
    /apex-basisprice-value[^>]*>\s*<span class=["']a-offscreen["']>\s*\$([\d.,]+)/i,
    // Screen-reader labels many retailers use (Scheels: "Old Price:")
    />\s*(?:Old|Original|Regular|Reg\.?|Was|List|Compare at)\s*Price:?\s*<\/span>\s*(?:<[^>]+>\s*)*\$\s?([\d,]+(?:\.\d{2})?)/i,
    // Common embedded-state keys
    /"reg_retail":\s*([\d.]+)/,
    /"(?:listPrice|regularPrice|originalPrice|wasPrice|strikethroughPrice|strikeThroughPrice)"\s*:\s*\{?[^}]{0,60}?"?(?:value|amount)?"?\s*:?\s*"?\$?(\d+\.\d{2})"?/,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && parsePrice(m[1]) !== null) return m[1];
  }
  return null;
}

// Last-resort price detection from retailer markup and embedded JSON.
function extractPriceFromMarkup(html: string): string | null {
  const patterns: RegExp[] = [
    // Amazon
    /name=["']items\[0\.base\]\[customerVisiblePrice\]\[amount\]["'][^>]*value=["']([\d.,]+)["']/i,
    /id=["']corePrice(?:Display_desktop)?_feature_div["'][\s\S]{0,2000}?class=["']a-offscreen["']>\s*\$?([\d.,]+)/i,
    /id=["']apex_desktop["'][\s\S]{0,2000}?class=["']a-offscreen["']>\s*\$?([\d.,]+)/i,
    /"priceAmount":\s*([\d.]+)/,
    // Target
    /"current_retail":\s*([\d.]+)/,
    /"formatted_current_price":\s*"\$([\d.,]+)/,
    // Common embedded-state keys
    /"(?:salePrice|currentPrice|finalPrice|sellingPrice|displayPrice)"\s*:\s*\{?[^}]{0,80}?"?(?:value|amount|price)?"?\s*:?\s*"?\$?(\d+(?:\.\d{1,2})?)"?/,
    // Require a decimal so Shopify-style integer cents ("price":9800) aren't read as dollars
    /"price"\s*:\s*"?\$?(\d+\.\d{2})"?/,
    // Generic "price" classes with a dollar amount
    /class=["'][^"']*\bprice\b[^"']*["'][^>]*>\s*(?:<[^>]+>\s*)*\$\s?([\d,]+(?:\.\d{2})?)/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && parsePrice(m[1]) !== null) return m[1];
  }
  return null;
}

function parsePrice(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const n = parseFloat(String(raw).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? n : null;
}

// "Amazon.com: Product Name : Electronics" -> "Product Name"
function cleanTitle(title: string): string {
  return title
    .replace(/^Amazon\.com\s*:\s*/i, "")
    .replace(/\s+:\s+[^:]+$/, (m) => (title.startsWith("Amazon.com") ? "" : m))
    .trim();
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
  regularPrice: string | null;
};

function extractProductJsonLd(html: string): LdFields {
  const empty: LdFields = { name: null, description: null, image: null, price: null, regularPrice: null };
  const scriptRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRe.exec(html)) !== null) {
    const raw = match[1].trim();
    if (!raw) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      try {
        parsed = JSON.parse(raw.replace(/[\u0000-\u001f]+/g, " "));
      } catch {
        continue;
      }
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
    ? type.some((t) => typeof t === "string" && /^product(group)?$/i.test(t))
    : typeof type === "string" && /^product(group)?$/i.test(type);
  if (typeMatches) return obj;
  // @graph wrappers, mainEntity, etc. — search nested objects
  for (const value of Object.values(obj)) {
    if (value && typeof value === "object") {
      const found = findProductNode(value);
      if (found) return found;
    }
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
  const offerList: unknown[] = Array.isArray(offers) ? offers : offers ? [offers] : [];
  // ProductGroup: offers live on the variants
  if (Array.isArray(product.hasVariant)) {
    for (const v of product.hasVariant) {
      if (v && typeof v === "object") {
        const vo = (v as Record<string, unknown>).offers;
        if (Array.isArray(vo)) offerList.push(...vo);
        else if (vo) offerList.push(vo);
      }
    }
  }
  for (const offer of offerList) {
    if (!offer || typeof offer !== "object") continue;
    const o = offer as Record<string, unknown>;
    const spec = Array.isArray(o.priceSpecification) ? o.priceSpecification[0] : o.priceSpecification;
    const specPrice = spec && typeof spec === "object" ? (spec as Record<string, unknown>).price : undefined;
    const candidate = o.price ?? o.lowPrice ?? specPrice;
    if (typeof candidate === "string" || typeof candidate === "number") {
      price = String(candidate);
      break;
    }
  }

  // schema.org ListPrice / StrikethroughPrice price specifications
  let regularPrice: string | null = null;
  for (const offer of offerList) {
    if (!offer || typeof offer !== "object") continue;
    const specs = (offer as Record<string, unknown>).priceSpecification;
    for (const spec of Array.isArray(specs) ? specs : specs ? [specs] : []) {
      if (!spec || typeof spec !== "object") continue;
      const sp = spec as Record<string, unknown>;
      if (typeof sp.priceType === "string" && /ListPrice|StrikethroughPrice|MSRP/i.test(sp.priceType) &&
          (typeof sp.price === "string" || typeof sp.price === "number")) {
        regularPrice = String(sp.price);
        break;
      }
    }
    if (regularPrice) break;
  }

  return { name, description, image, price, regularPrice };
}

function detectCategory(html: string, url: string, title = ""): string | null {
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

  // Product name keywords
  const t = title.toLowerCase();
  if (/\b(shoes?|sneakers?|boots?|sandals?|cleats?|slippers?|loafers?|trainers?)\b/.test(t)) return "shoes";
  if (/\b(jacket|coat|parka|vest|shirt|t-shirt|tee|hoodie|sweatshirt|sweater|pullover|fleece|pants|jeans|joggers|shorts|leggings|dress|skirt|bibs?|base ?layer|polo|flannel)\b/.test(t)) return "clothing";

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

  // Clothing: require several distinct size labels in option-like markup
  // (a lone "S" or "M" somewhere on the page is too weak — it tagged tumblers).
  const optionSizes = new Set<string>();
  const optionRe = /(?:value=["']|data-[\w-]*size[\w-]*=["']|>\s*)(XXS|XS|S|M|L|XL|XXL|2XL|3XL|Small|Medium|Large|X-Large)(?:["']|\s*<)/gi;
  let om: RegExpExecArray | null;
  while ((om = optionRe.exec(html)) !== null) optionSizes.add(om[1].toUpperCase());
  if (optionSizes.size >= 3) return "clothing";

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
