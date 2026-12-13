import "server-only";
import { unstable_cache } from "next/cache";
import { sourceEntries, sourceManifest, resourceLanguages } from "./sources";
import {
  CACHE_SECONDS,
  CACHE_TAG,
  WORLDS,
  indexXml,
  urlset,
  type World,
} from "./policy";
async function retry<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch {
    await new Promise((r) => setTimeout(r, 150));
    return read();
  }
}
// Next retains successful cached data when background revalidation fails.
export const manifest = unstable_cache(
  (world?: World) => retry(() => sourceManifest(world)),
  ["public-indexing-manifest-r1"],
  { revalidate: CACHE_SECONDS, tags: [CACHE_TAG] },
);
const entries = unstable_cache(
  (w: World, k: string) => retry(() => sourceEntries(w, k)),
  ["public-indexing-part-r1"],
  { revalidate: CACHE_SECONDS, tags: [CACHE_TAG] },
);
export const kidflixAlternates = unstable_cache(
  resourceLanguages,
  ["public-indexing-kidflix-languages-r1"],
  { revalidate: CACHE_SECONDS, tags: [CACHE_TAG] },
);
const headers = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=60",
  "X-Content-Type-Options": "nosniff",
  "X-AngelCare-Indexing": "native-r1",
};
function unavailable(error: unknown) {
  console.error(
    "[public-indexing] source unavailable",
    error instanceof Error ? error.message : "unknown",
  );
  return new Response("Sitemap temporarily unavailable", {
    status: 503,
    headers: {
      "Cache-Control": "no-store",
      "Retry-After": "60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function sitemapIndex(world?: World) {
  try {
    const parts = (await manifest(world)).parts;
    if (
      !parts.length ||
      (world ? [world] : WORLDS).some(
        (w) => !parts.some((p) => p.world === w && p.sourceRows > 0),
      )
    )
      throw Error("INDEXING_WORLD_EMPTY");
    return new Response(indexXml(parts), { headers });
  } catch (e) {
    return unavailable(e);
  }
}
export async function sitemapPart(world: string, file: string) {
  if (
    !(WORLDS as readonly string[]).includes(world) ||
    !/^[a-z]+(?:-[a-z]+)*(?:-[0-9]+)?\.xml$/.test(file)
  )
    return new Response("Not found", { status: 404 });
  const w = world as World,
    k = file.slice(0, -4);
  try {
    if (!(await manifest(w)).parts.some((p) => p.key === k))
      return new Response("Not found", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    return new Response(urlset(await entries(w, k)), { headers });
  } catch (e) {
    return unavailable(e);
  }
}
export async function indexingStatus() {
  try {
    const v = await retry(() => sourceManifest()),
      worlds = Object.fromEntries(
        WORLDS.map((w) => {
          const p = v.parts.filter((p) => p.world === w);
          return [
            w,
            {
              sections: p.length,
              sourceRows: p.reduce((n, v) => n + v.sourceRows, 0),
            },
          ];
        }),
      ),
      healthy = WORLDS.every(
        (w) => worlds[w].sections > 0 && worlds[w].sourceRows > 0,
      );
    return Response.json(
      {
        version: "native-r1",
        state: healthy ? "healthy" : "incomplete",
        generatedAt: v.generatedAt,
        worlds,
        automatic: true,
        cacheSeconds: CACHE_SECONDS,
        googleIndexStatus: "requires-search-console",
      },
      {
        status: healthy ? 200 : 503,
        headers: { "Cache-Control": "public, max-age=60" },
      },
    );
  } catch (e) {
    console.error(
      "[public-indexing] reconciliation failed",
      e instanceof Error ? e.message : "unknown",
    );
    return Response.json(
      { version: "native-r1", state: "source-unavailable", automatic: true },
      {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "60" },
      },
    );
  }
}
