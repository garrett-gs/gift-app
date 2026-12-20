import { ExternalLink } from "lucide-react";

// A link box is only text you can edit, so this is the way to visit the page
export function OpenLink({ url }: { url: string }) {
  const href = url.trim();
  if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(href)) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-md border text-sm font-medium text-primary transition-colors hover:bg-muted"
    >
      <ExternalLink className="h-4 w-4" />
      Open link
    </a>
  );
}
