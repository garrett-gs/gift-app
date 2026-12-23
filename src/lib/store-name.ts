const STORE_NAMES: Record<string, string> = {
  amazon: "Amazon",
  amzn: "Amazon",
  target: "Target",
  walmart: "Walmart",
  bestbuy: "Best Buy",
  rei: "REI",
  scheels: "Scheels",
  costco: "Costco",
  samsclub: "Sam's Club",
  homedepot: "Home Depot",
  lowes: "Lowe's",
  kohls: "Kohl's",
  nordstrom: "Nordstrom",
  nordstromrack: "Nordstrom Rack",
  etsy: "Etsy",
  ebay: "eBay",
  wayfair: "Wayfair",
  dickssportinggoods: "Dick's",
  macys: "Macy's",
  jcpenney: "JCPenney",
  tjmaxx: "T.J. Maxx",
  barnesandnoble: "Barnes & Noble",
  bathandbodyworks: "Bath & Body Works",
  oldnavy: "Old Navy",
  ulta: "Ulta",
  nfm: "Nebraska Furniture Mart",
  acehardware: "Ace Hardware",
};

// Barcode databases: their links come from a scan and don't say which store it is
const INFO_SITES = ["openfoodfacts", "openbeautyfacts"];
const NOT_STORES = [...INFO_SITES, "upcitemdb"];

// "https://www2.hm.com/..." -> "hm", "https://shop.lego.co.uk" -> "lego"
function siteName(url: string): string | null {
  try {
    const { hostname, protocol } = new URL(url);
    if (!/^https?:$/.test(protocol)) return null;
    if (hostname === "a.co") return "amazon";
    const parts = hostname.toLowerCase().split(".");
    if (parts.length < 2) return null;
    parts.pop();
    if (parts.length > 1 && /^(co|com|org|net)$/.test(parts[parts.length - 1])) parts.pop();
    return parts[parts.length - 1] || null;
  } catch {
    return null;
  }
}

// The store a product link goes to, or null when the link doesn't tell
export function storeFromUrl(url: string | null | undefined): string | null {
  const site = url ? siteName(url) : null;
  if (!site || NOT_STORES.includes(site)) return null;
  return STORE_NAMES[site] ?? site.charAt(0).toUpperCase() + site.slice(1);
}

// A page about the product where nothing is for sale
export function isInfoPage(url: string): boolean {
  return INFO_SITES.includes(siteName(url) ?? "");
}
