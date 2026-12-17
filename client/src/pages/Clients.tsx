import { GoldRibbon } from "../components/public/GoldRibbon";
import { JsonLd } from "../components/seo/JsonLd";
import { Skeleton } from "../components/ui/Skeleton";
import {
  useAboutContent,
  useClients,
  useFounders,
  usePageSeo,
  useSettings
} from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { organizationJsonLd } from "../lib/seo";
import { cn } from "../lib/utils";

/**
 * Monogram for logo-less clients: a single short word shows whole
 * ("BMW", "HSBC"); longer names take the first letters of the first two
 * words ("Range Rover" → "RR"). Rendered in a gold medallion until a real
 * logo is uploaded in Admin → Clients, which then takes its place.
 */
function monogram(name: string): string {
  const words = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const first = words[0] ?? "";
  if (!first) return "";
  if (words.length === 1) return first.slice(0, 4).toUpperCase();
  const second = words[1] ?? "";
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

/** One laurel branch drawn with thin gold line-work; mirrored for the right side. */
function Laurel({ className }: { className?: string }) {
  const leaves = [
    { cx: 16, cy: 62, rx: 9, ry: 3.5, rotate: -38 },
    { cx: 13, cy: 48, rx: 10, ry: 3.5, rotate: -62 },
    { cx: 16, cy: 34, rx: 10, ry: 3.5, rotate: -52 },
    { cx: 22, cy: 21, rx: 9, ry: 3.2, rotate: -34 },
    { cx: 30, cy: 11, rx: 8, ry: 3, rotate: -16 }
  ];
  return (
    <svg
      viewBox="0 0 60 80"
      aria-hidden="true"
      focusable="false"
      className={cn("h-20 w-12 shrink-0 text-gold sm:h-24", className)}
    >
      <path
        d="M12 74 C8 52 14 26 34 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {leaves.map((leaf, index) => (
        <ellipse
          key={index}
          cx={leaf.cx}
          cy={leaf.cy}
          rx={leaf.rx}
          ry={leaf.ry}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          transform={`rotate(${leaf.rotate} ${leaf.cx} ${leaf.cy})`}
        />
      ))}
      <circle cx="34" cy="8" r="2.4" fill="currentColor" />
    </svg>
  );
}

export function Clients() {
  const clients = useClients();
  const aboutContent = useAboutContent();
  const founders = useFounders();
  const settings = useSettings();
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/clients", {
    title: "Our Clients | RCB Motors",
    description:
      "RCB Motors is proud to be the preferred choice for India's leading automotive brands, banks, studios and corporate houses."
  });

  const clientList = clients.data ?? [];
  const text = aboutContent.data?.clients;
  const showStat =
    Boolean(text?.statValue.trim()) && Boolean(text?.statLabel.trim());

  // The headline's closing words sit on their own line in italic gold-cream;
  // the words themselves are unchanged (the h1 carries the full text as its
  // accessible name).
  const headlineWords = text?.headline ? text.headline.trim().split(/\s+/) : [];
  const headlineFirst =
    headlineWords.length > 2 ? headlineWords.slice(0, -2).join(" ") : (text?.headline ?? "");
  const headlineLast = headlineWords.length > 2 ? headlineWords.slice(-2).join(" ") : "";

  return (
    <div>
      {settings.data ? (
        <JsonLd
          data={organizationJsonLd(
            settings.data,
            [],
            (founders.data ?? []).map((founder) => founder.name)
          )}
        />
      ) : null}

      <div className="container-shell relative py-20 sm:py-24 lg:py-32">
        <GoldRibbon className="absolute right-0 top-10 h-44 w-[26rem] max-w-[75vw] opacity-30" />
        {text?.eyebrow ? (
          <div className="relative text-center">
            <p className="eyebrow eyebrow-flanked text-center">{text.eyebrow}</p>
          </div>
        ) : null}
        {text?.headline ? (
          <h1
            aria-label={text.headline}
            className="relative mx-auto mt-6 max-w-3xl text-center font-serif text-[clamp(2.4rem,5.4vw,4.2rem)] font-medium leading-[1.05]"
          >
            <span aria-hidden="true">
              {headlineFirst}
              {headlineLast ? (
                <>
                  {" "}
                  <span className="block italic text-gold-soft">{headlineLast}</span>
                </>
              ) : null}
            </span>
          </h1>
        ) : null}
        {!text?.headline && !aboutContent.isPending ? (
          <h1 className="relative mx-auto mt-6 max-w-3xl text-center font-serif text-[clamp(2.4rem,5.4vw,4.2rem)] font-medium leading-[1.05]">
            Our Clients
          </h1>
        ) : null}
        {text?.intro ? (
          <p className="mx-auto mt-5 max-w-2xl text-center text-base leading-relaxed text-muted">
            {text.intro}
          </p>
        ) : null}

        {clients.isPending || aboutContent.isPending ? (
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-36 w-full rounded-2xl" />
            ))}
            <p className="sr-only">Loading clients…</p>
          </div>
        ) : clientList.length === 0 ? (
          <p className="mx-auto mt-14 max-w-md text-center font-serif text-2xl leading-snug text-foreground/90">
            No clients are listed at the moment.
          </p>
        ) : (
          <div className="mt-12 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {clientList.map((client) => (
              <div
                key={client.id}
                className="luxury-inset flex h-36 items-center justify-center rounded-2xl border border-gold/20 bg-surface px-6 py-5 transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-gold/40 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                {client.logoUrl ? (
                  <img
                    src={client.logoUrl}
                    alt={`${client.name} logo`}
                    loading="lazy"
                    decoding="async"
                    className="max-h-20 w-auto max-w-full object-contain"
                  />
                ) : (
                  <span className="flex flex-col items-center gap-3 text-center">
                    <span
                      aria-hidden="true"
                      className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-gold/40 bg-gold/10 font-serif text-lg tracking-[0.08em] text-gold"
                    >
                      {monogram(client.name)}
                    </span>
                    <span className="font-serif text-xl leading-snug text-foreground/90 sm:text-2xl">
                      {client.name}
                    </span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {showStat && text ? (
          <div className="luxury-inset mx-auto mt-14 max-w-xl rounded-2xl border border-gold/40 bg-surface/60 px-6 py-10">
            <div className="flex items-center justify-center gap-2 sm:gap-4">
              <Laurel />
              <div className="text-center">
                <p className="gold-text-gradient font-serif text-5xl leading-none tabular-nums sm:text-6xl">
                  {text.statValue}
                </p>
                <p className="mt-3 text-xs uppercase tracking-[0.18em] text-muted">
                  {text.statLabel}
                </p>
              </div>
              <Laurel className="-scale-x-100" />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
