import Link from "next/link";
import type { ReactNode } from "react";
import type { Story } from "@/data/types";
import { storyCategory } from "@/lib/storyCategories";

export function StoryTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h1 id={id} className="text-balance font-headline text-3xl font-extrabold leading-tight tracking-tight text-primary">
      {children}
    </h1>
  );
}

// How a story hands over to the walker, as its last paragraph
const PROMPT = /^(Look for|Something to try|Something to talk about):\s*(\S[\s\S]*)$/;
const PROMPT_ICONS: Record<string, string> = {
  "Look for": "visibility", "Something to try": "lightbulb", "Something to talk about": "groups",
};

/** The story, with the thing to look for, try or talk about set apart at the end. */
export function StoryText({ body, dropCap = false }: { body: string; dropCap?: boolean }) {
  const paragraphs = body.split(/\n\n+/).filter((p) => p.trim());
  const prompt = paragraphs.at(-1)?.match(PROMPT);
  const told = prompt ? paragraphs.slice(0, -1) : paragraphs;
  return (
    <>
      <div className="mt-4 space-y-4">
        {told.map((p, i) => (
          <p key={i} className={`text-[17px] leading-relaxed text-on-surface ${dropCap && i === 0 ? "editorial-dropcap" : ""}`}>{p}</p>
        ))}
      </div>
      {prompt && (
        <div className="mt-6 flex items-start gap-3 rounded-md bg-surface-container-low p-4">
          <span aria-hidden="true" className="material-symbols-outlined text-primary">{PROMPT_ICONS[prompt[1]]}</span>
          <div>
            <h2 className="font-headline text-base font-bold text-primary">{prompt[1]}</h2>
            <p className="mt-1 text-base leading-relaxed text-on-surface">{prompt[2][0].toUpperCase() + prompt[2].slice(1)}</p>
          </div>
        </div>
      )}
    </>
  );
}

/** The longer version, folded, for walkers who want it. */
export function ReadMore({ text }: { text?: string }) {
  const paragraphs = text?.split(/\n\n+/).filter((p) => p.trim()) ?? [];
  if (!paragraphs.length) return null;
  return (
    <details className="group border-t border-outline-variant/30">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        Read more
        <span aria-hidden="true" className="material-symbols-outlined transition-transform group-open:rotate-180">expand_more</span>
      </summary>
      <div className="space-y-4 px-5 pb-5">
        {paragraphs.map((p, i) => (
          <p key={i} className="text-base leading-relaxed text-on-surface">{p}</p>
        ))}
      </div>
    </details>
  );
}

export function StorySources({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="border-t border-outline-variant/30 px-5 py-4 text-xs leading-relaxed text-secondary">{text}</p>;
}

/** Every other story at the same post. The marker page shows one per category, so some are only reachable here. */
export function OtherStories({ stories }: { stories: Pick<Story, "id" | "title" | "summary" | "category">[] }) {
  if (!stories.length) return null;
  return (
    <section aria-labelledby="other-stories" className="mx-4 rounded-md bg-surface-container-low p-5">
      <h2 id="other-stories" className="flex items-center gap-2 font-headline text-lg font-bold">
        <span aria-hidden="true" className="material-symbols-outlined text-primary">menu_book</span>
        {stories.length === 1 ? "Another story here" : "More stories here"}
      </h2>
      <ul className="mt-5 space-y-6">
        {stories.map((o) => (
          <li key={o.id}>
            <Link prefetch={false} href={`/story/${o.id}`} className="group/story flex items-start gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              <span aria-hidden="true" className="material-symbols-outlined text-primary">{storyCategory(o.category).icon}</span>
              <span>
                <span className="block text-base font-bold leading-snug group-hover/story:underline">{o.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-secondary">{o.summary}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
