import { notFound, redirect } from "next/navigation";
import { extensionPath, parseInput, safeDecode } from "@/lib/stores";

type Props = { params: Promise<{ link: string[] }> };

/**
 * A shortcut: put this site's address in front of a store link and it opens that extension,
 * e.g. /https://chromewebstore.google.com/detail/<id>. Any other unknown address is a 404.
 */
export default async function LinkShortcut({ params }: Props) {
  const link = (await params).link.map(safeDecode).join("/");
  if (!/^https?:/i.test(link)) notFound();
  const parsed = parseInput(link);
  if (parsed.kind === "extension") redirect(extensionPath(parsed.store, parsed.id));
  redirect(`/search?q=${encodeURIComponent(link)}`);
}
