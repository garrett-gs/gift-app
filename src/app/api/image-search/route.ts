import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const MODEL = "claude-sonnet-4-6";

const PRODUCT_TOOL = {
  name: "record_product",
  description: "Record product details identified from the photo, for a gift registry entry.",
  input_schema: {
    type: "object" as const,
    properties: {
      identified: {
        type: "boolean",
        description: "Whether you can identify a specific product (or at least a clear product category) from the image.",
      },
      visibleText: {
        type: "string",
        description: "Text you can actually read on the product, tag or packaging, copied exactly. Empty if none is legible.",
      },
      brandEvidence: {
        type: "string",
        enum: ["text", "logo", "none"],
        description: "How the photo shows the brand: 'text' if the brand name is legible and included in visibleText, 'logo' if an unmistakable brand logo is visible, otherwise 'none'. Style, cut, color, fabric or the type of product are not evidence.",
      },
      brand: {
        type: "string",
        description: "The brand shown by that evidence. Empty string when brandEvidence is 'none'.",
      },
      name: {
        type: "string",
        description: "Specific product name (e.g. 'Cream Waffle-Knit Crew Sweater'), using the style name printed on the tag if there is one. Start with the brand only if brand is filled in. Empty if not identified.",
      },
      tagPrice: {
        type: "number",
        description: "US dollar price to pay that is printed on the tag or sticker; the sale price if there are two. 0 if no dollar price is legible.",
      },
      tagRegularPrice: {
        type: "number",
        description: "The higher regular, original or 'compare at' US dollar price, when the tag or sticker prints it as well as a sale price. Otherwise 0.",
      },
      category: {
        type: "string",
        enum: ["general", "clothing", "shoes", "electronics", "home", "toys", "books", "beauty", "sports", "other"],
        description: "Best-fit product category.",
      },
      description: {
        type: "string",
        description: "1-3 sentence description for a gift registry: appearance, color, material, style, and key features. Written so the gift recipient can confirm this is what they want. No commentary, no 'I see' phrasing.",
      },
      estimatedPriceLow: {
        type: "number",
        description: "Estimated low-end US dollar retail price. 0 if you cannot confidently estimate.",
      },
      estimatedPriceHigh: {
        type: "number",
        description: "Estimated high-end US dollar retail price. 0 if you cannot confidently estimate.",
      },
    },
    required: [
      "identified",
      "visibleText",
      "brandEvidence",
      "brand",
      "name",
      "tagPrice",
      "tagRegularPrice",
      "category",
      "description",
      "estimatedPriceLow",
      "estimatedPriceHigh",
    ],
  },
};

const SYSTEM_PROMPT = `You identify products from photos for a gift registry app. The user uploaded a photo of something they want as a gift. Your job: fill in the registry entry from the photo.

Rules:
- Be specific. "Cream waffle-knit pullover sweater with crew neck" beats "sweater".
- Only name a brand the photo shows, through legible text or an unmistakable logo. Never infer one from how the product looks: plain leggings, hoodies and bottles are made by many companies, and a wrong brand gets the wrong gift bought. With no evidence, leave brand empty and describe the item without one, in the name and the description.
- A store's name on a price sticker is the seller, not the brand, unless the product is clearly that store's own.
- If the photo is of a tag, use what is printed on it: style name, color, size, price.
- The description goes straight onto a wish list; write it for the recipient, not as commentary about the photo.
- If the photo is too ambiguous to identify even a category, set identified=false and leave the text fields empty.
- Estimate price only when you're confident (clear branded product). For generic items, return 0 for both bounds.`;

export async function POST(request: Request) {
  try {
    // Every photo costs money to identify, so only for people with an account
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { found: false, error: "Please log in again to identify photos." },
        { status: 401 }
      );
    }

    const { imageUrl } = await request.json();

    if (!imageUrl || typeof imageUrl !== "string") {
      return NextResponse.json({ error: "Image URL is required" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ found: false, error: "Anthropic API not configured" });
    }

    // Fetch the image and base64-encode it so Anthropic doesn't need to reach our storage host.
    let mediaType = "image/jpeg";
    let base64 = "";
    try {
      const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(10000) });
      if (!imgRes.ok) {
        return NextResponse.json({ found: false, error: "Could not load image" });
      }
      const contentType = imgRes.headers.get("content-type") || "";
      if (contentType.startsWith("image/")) mediaType = contentType.split(";")[0];
      const buffer = await imgRes.arrayBuffer();
      // The identifier rejects anything over 10 MB once encoded
      if (buffer.byteLength > 7_000_000) {
        return NextResponse.json({ found: false, error: "Photo is too large. Fill in the details yourself." });
      }
      base64 = Buffer.from(buffer).toString("base64");
    } catch {
      return NextResponse.json({ found: false, error: "Could not load image" });
    }

    const apiRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        tools: [PRODUCT_TOOL],
        tool_choice: { type: "tool", name: "record_product" },
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: mediaType, data: base64 },
              },
              { type: "text", text: "Identify this product and fill in the registry entry." },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!apiRes.ok) {
      const errText = await apiRes.text();
      console.error("Anthropic API error:", apiRes.status, errText);
      return NextResponse.json({ found: false, error: `Anthropic API ${apiRes.status}` });
    }

    const apiData = await apiRes.json();
    const toolUse = apiData.content?.find((c: { type: string }) => c.type === "tool_use") as
      | { input: ProductResult }
      | undefined;
    if (!toolUse?.input) {
      return NextResponse.json({ found: false, error: "No tool output" });
    }

    const result = toolUse.input;
    if (!result.identified) {
      return NextResponse.json({ found: false });
    }

    const unproven = brandIsUnproven(result);
    if (unproven) console.warn("[identify] dropped unproven brand:", result.brand.slice(0, 60));
    const clean = (text: string) => (unproven ? withoutBrand(text, result.brand) : text);

    // Midpoint of the price range, or whichever bound we have.
    let price: number | null = null;
    const low = Number(result.estimatedPriceLow) || 0;
    const high = Number(result.estimatedPriceHigh) || 0;
    if (Number(result.tagPrice) > 0) price = Number(result.tagPrice);
    else if (low > 0 && high > 0) price = Math.round((low + high) / 2);
    else if (low > 0) price = low;
    else if (high > 0) price = high;

    const tagRegular = Number(result.tagRegularPrice) || 0;
    const regularPrice = Number(result.tagPrice) > 0 && tagRegular > Number(result.tagPrice) ? tagRegular : null;

    return NextResponse.json({
      found: true,
      name: clean(result.name || "").slice(0, 200),
      brand: (unproven ? "" : result.brand || "").slice(0, 100),
      category: result.category || "general",
      description: clean(result.description || "").slice(0, 900),
      price,
      regularPrice,
      url: "",
    });
  } catch (e) {
    console.error("Image search error:", e);
    return NextResponse.json({ error: "Image search failed" }, { status: 500 });
  }
}

const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// The model sometimes names a brand it can't actually see
function brandIsUnproven({ brand, brandEvidence, visibleText }: ProductResult) {
  if (!brand || brandEvidence === "logo") return false;
  return brandEvidence !== "text" || !letters(visibleText || "").includes(letters(brand));
}

function withoutBrand(text: string, brand: string) {
  const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rest = text.replace(new RegExp(escaped, "gi"), "").replace(/\s{2,}/g, " ").trim();
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

type ProductResult = {
  identified: boolean;
  visibleText: string;
  brandEvidence: "text" | "logo" | "none";
  tagPrice: number;
  tagRegularPrice: number;
  name: string;
  brand: string;
  category: string;
  description: string;
  estimatedPriceLow: number;
  estimatedPriceHigh: number;
};
