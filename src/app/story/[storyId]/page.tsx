import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getStories, getStoryById } from "@/data/stories";
import { getMarkers } from "@/data/markers";
import AudioPlayer from "@/components/AudioPlayer";
import PaintedStory from "@/components/PaintedStory";
import { OtherStories, ReadMore, StorySources, StoryText, StoryTitle } from "@/components/StoryExtras";
import TopNav from "@/components/TopNav";
import { storyCategory } from "@/lib/storyCategories";
import { paintedStory } from "@/lib/storyPaintings";

// Built on first visit, then cached and rebuilt at most every 5 minutes, like
// marker pages. Built in advance, they would keep the old texts in public/data.
export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ storyId: string }>;
}) {
  const { storyId } = await params;
  const story = await getStoryById(storyId);
  if (!story) return { title: "Story Not Found" };
  return {
    title: `${story.title} | Cotswold Way Stories`,
    description: story.summary,
  };
}

export default async function StoryPage({
  params,
}: {
  params: Promise<{ storyId: string }>;
}) {
  const { storyId } = await params;
  const story = await getStoryById(storyId);
  if (!story) notFound();

  const allMarkers = await getMarkers();
  const linkedMarkers = allMarkers.filter((m) =>
    story.markerIds.includes(m.id)
  );

  const post = linkedMarkers[0];
  const others = post
    ? (await getStories())
        .filter((s) => s.id !== story.id && !s.isHidden && s.markerIds.includes(post.id))
        .map(({ id, title, summary, category }) => ({ id, title, summary, category }))
    : [];

  const told = paintedStory([story]);
  const category = storyCategory(story.category);

  return (
    <>
      <TopNav />
      <main className="mx-auto w-full max-w-2xl space-y-4 pb-16 pt-20">
        <Link
          prefetch={false}
          href={post ? `/m/${post.shortCode}` : "/"}
          className="mx-4 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-lg">arrow_back</span>
          {post ? post.name : "Home"}
        </Link>

        {told ? (
          <PaintedStory
            story={{ title: story.title, body: story.body, more: story.more, attribution: story.attribution, audioUrl: story.audioUrl }}
            painting={told.painting}
          />
        ) : (
          <article className="mx-4 overflow-hidden rounded-md bg-surface-container-lowest shadow-ambient">
            {story.imageUrl && (
              <div className="relative aspect-[3/2] w-full">
                <Image src={story.imageUrl} alt="" fill sizes="(min-width: 672px) 640px, 100vw" className="object-cover" />
              </div>
            )}
            <div className="p-5">
              <p className="mb-3 flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-lg text-primary">{category.icon}</span>
                <span className="rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-secondary">{category.label}</span>
              </p>
              <StoryTitle>{story.title}</StoryTitle>
              {story.audioUrl && (
                <div className="mt-4">
                  <AudioPlayer storyTitle={story.title} audioUrl={story.audioUrl} />
                </div>
              )}
              <StoryText body={story.body} dropCap />
              {story.trailSecret && (
                <div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-4">
                  <h2 className="text-sm font-bold text-amber-800">Trail Secret</h2>
                  <p className="mt-1 text-base leading-relaxed text-amber-900">{story.trailSecret}</p>
                </div>
              )}
            </div>
            <ReadMore text={story.more} />
            <StorySources text={story.attribution} />
          </article>
        )}

        <OtherStories stories={others} />
      </main>
    </>
  );
}
