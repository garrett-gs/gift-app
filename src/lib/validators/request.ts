import { z } from "zod/v4";

export const MAX_REQUEST_IMAGES = 6;

const webUrl = (message: string) => z.string().regex(/^https?:\/\/\S+$/i, message).max(2000);

export const requestSchema = z.object({
  kind: z.enum(["idea", "gift_card"]),
  name: z.string().trim().min(1, "Please say what you'd like").max(180),
  description: z.string().trim().max(1000),
  price: z.number().min(0, "Amount must be positive").max(1_000_000).nullable(),
  url: webUrl("Please enter a full link, starting with https://").or(z.literal("")),
  // Left out, the level already saved stays as it is
  priority: z.number().int().min(1).max(5).optional(),
  imageUrls: z.array(webUrl("That picture didn't upload")).max(MAX_REQUEST_IMAGES),
});

export type RequestInput = z.infer<typeof requestSchema>;
