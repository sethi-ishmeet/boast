import { createAvatar } from "@dicebear/core";
import * as notionists from "@dicebear/notionists";

// An illustrated picture for a player who has no photo. The same id always
// gives the same picture, so it can be cached for good.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const svg = createAvatar(notionists, {
    seed: id.slice(0, 64),
    backgroundColor: ["f5f5f5"],
  }).toString();
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
