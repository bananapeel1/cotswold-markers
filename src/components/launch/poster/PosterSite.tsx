import Link from "next/link";
import { IM_Fell_English } from "next/font/google";
import { OPENS, copyFor, type Moment } from "@/content/launch";
import { PLATE_PROMISES, POSTER_EMAIL, QUESTIONS_ASKED, RAIN, posterCopy } from "@/content/poster";
import LaunchSignup from "../LaunchSignup";
import Film from "./Film";
import PickDay from "./PickDay";
import PosterHero from "./PosterHero";
import PosterWalk from "./PosterWalk";
import TellFriend from "./TellFriend";
import TopBar from "./TopBar";
import "../launch.css";
import "./poster.css";

// The lettering in the launch films and on the posters
const fell = IM_Fell_English({ subsets: ["latin"], weight: "400", variable: "--font-fell", display: "swap" });

const art = (name: string) => `/launch/poster/${name}.webp`;

/** First Saturday on or after a day: the default walk day. */
function saturdayFrom(day: string): string {
  const t = new Date(`${day}T12:00:00Z`);
  while (t.getUTCDay() !== 6) t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

function Art({ name, alt = "", className, style }: { name: string; alt?: string; className?: string; style?: React.CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={art(name)} alt={alt} className={className} style={style} loading="lazy" />;
}

/** The home page as a poster that comes to life: tap, understand, want it, do something. */
export default function PosterSite({ moment, day, preview }: { moment: Moment; day: string; preview?: { label: string } }) {
  const c = copyFor(moment);
  const p = posterCopy(moment);
  const walkMin = day > OPENS.firstStretch ? day : OPENS.firstStretch;
  const walkDefault = saturdayFrom(walkMin);

  return (
    <div className={`ll po ${fell.variable}`}>
      {preview && (
        <p className="preview" role="note">
          Preview: {preview.label}. Sign-ups from this page go to a test list.
          <Link href="/launch-preview/before">Now</Link>
          <Link href="/launch-preview/first">1 March</Link>
          <Link href="/launch-preview/whole">Whole Way</Link>
        </p>
      )}
      <TopBar cta={p.cta} ctaFull={p.ctaFull} />
      <main>
        <PosterHero foot={p.foot} />

        <section className="po-b po-rain" id="rain" aria-labelledby="h-rain">
          <div className="po-wrap">
            <h2 id="h-rain">
              <span>It&rsquo;s raining at Broadway Tower.</span> <span>One tap answers all of this.</span>
            </h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="po-storm"
              src="/launch/poster/rain-phone.webp"
              alt="A hand holding a phone in the rain, the TrailTap page open, Broadway Tower behind it"
              width={1500}
              height={764}
              loading="lazy"
            />
            <dl>
              {RAIN.map((q, i) => (
                <div key={q.ask} className={i === 0 ? "po-here" : undefined}>
                  <dt>{q.ask}</dt>
                  <dd>
                    <b>{q.tell}</b>
                    <span>{q.more}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <PosterWalk />

        <section className="po-b po-cinema" id="film" aria-labelledby="h-film">
          <div className="po-wrap">
            <h2 id="h-film">Her first day on the Way</h2>
            <p className="po-lead">Shin-kicking, a hill with no fish, a storm, a café and a garden. Ninety seconds, best with the sound on.</p>
            <Film />
          </div>
        </section>

        <section className="po-b po-how" id="how" aria-labelledby="h-how">
          <div className="po-wrap">
            <Art name="plate-close" alt="A phone held against the TrailTap plate on a post" />
            <div>
              <h2 id="h-how">How to tap</h2>
              <ol className="po-steps">
                <li data-n="1">
                  <b>Wake your phone</b>You don’t need to open anything.
                </li>
                <li data-n="2">
                  <b>Hold it against the plate</b>On an iPhone, use the top edge. On Android, use the back.
                </li>
                <li data-n="3">
                  <b>Press the link that pops up</b>The page for that spot opens. Nothing happening? Point your camera at the square code. It opens the
                  same page.
                </li>
              </ol>
              <div className="po-qs">
                {QUESTIONS_ASKED.map((q, i) => (
                  <details key={q.ask} open={i === 0}>
                    <summary>{q.ask}</summary>
                    <p>
                      {q.tell}
                      {q.ask.startsWith("What do you know") && (
                        <>
                          {" "}
                          <Link href="/privacy">The privacy page</Link> has the details.
                        </>
                      )}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="po-b" aria-labelledby="h-now">
          <div className="po-wrap">
            <h2 id="h-now">{p.meanwhile}</h2>
            <div className="po-now">
              <div className="po-do">
                <Art name="story-king" alt="Painting: King George III falling down a tower’s stairs towards the housekeeper" />
                <div>
                  <h3>Read one now</h3>
                  <p>In 1788 George III fell down the stairs at Sudeley Castle. Mrs Cox, the housekeeper, was underneath.</p>
                  <Link className="po-btn" href="/story/story-sudeley" prefetch={false}>
                    Read Mrs Cox and the King
                  </Link>
                </div>
              </div>
              <div className="po-do">
                <Art name="story-lavender" alt="Painting: people planting lavender by hand" />
                <div>
                  <h3>Pick your day</h3>
                  <p>{p.pickDay}</p>
                  <PickDay min={walkMin} first={walkDefault} />
                </div>
              </div>
              <div className="po-do">
                <Art name="story-dogs" alt="Painting: sheepdogs chained to the pews at Stanton church" />
                <div>
                  <h3>Tell whoever you walk with</h3>
                  <p>They’ll want to know about the shin-kicking.</p>
                  <TellFriend />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="po-b po-who" id="promises" aria-labelledby="h-who">
          <div className="po-wrap">
            <div>
              <h2 id="h-who">Who’s behind this?</h2>
              <p className="po-lead">Two of us. We pay for it ourselves, and we’re not part of any trail organisation.</p>
              <p className="po-lead">
                Know a story we should tell, or found one we’ve got wrong? Write to <a href={`mailto:${POSTER_EMAIL}`}>{POSTER_EMAIL}</a>.
              </p>
            </div>
            <ul>
              {PLATE_PROMISES.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="po-join" id="paper" aria-labelledby="h-join">
          <Art name="w-night" className="po-bg" />
          <Art name="i-lan0" className="po-lan" style={{ width: 74, right: "7%", top: 34 }} />
          <Art name="i-lan1" className="po-lan" style={{ width: 56, right: "30%", bottom: 150, animationDelay: "-2s" }} />
          <Art name="i-lan2" className="po-lan" style={{ width: 64, left: "9%", bottom: 90, animationDelay: "-4s" }} />
          <div className="po-wrap">
            <h2 id="h-join">{p.join}</h2>
            <div className="po-note">
              <h3 id="paperh">{c.paperHeading}</h3>
              <p className="po-sub">{c.paperSub}</p>
              <LaunchSignup moment={moment} walkMin={walkMin} walkDefault={walkDefault} />
            </div>
          </div>
        </section>

        <section className="po-doors" aria-label="For businesses and partners">
          <div className="po-door po-d1">
            <Art name="i-cup" />
            <h2>Run a café, pub, shop or hotel on the Way?</h2>
            <p>
              When it rains, walkers near you see your name and how far you are. It’s £249 for the year, one business of each kind, and you pay nothing
              until your card is live.
            </p>
            <Link className="po-btn" href="/partners">
              See what walkers would see
            </Link>
          </div>
          <div className="po-door po-d2">
            <Art name="i-lion" />
            <h2>Look after a path, a village or a landmark?</h2>
            <p>Plates go on posts that are already there. Tell us what we’ve missed about your place, or what we’ve got wrong.</p>
            <a className="po-btn po-plain" href={`mailto:${POSTER_EMAIL}`}>
              Talk to us
            </a>
          </div>
        </section>
      </main>

      <footer className="po-end">
        <div className="po-wrap">
          <a className="po-first" href="#how">
            Just tapped a plate and landed here? Start here
          </a>
          <Link href="/partners">For businesses</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <a href={`mailto:${POSTER_EMAIL}`}>{POSTER_EMAIL}</a>
          <p>
            The pictures are paintings, and don’t show exactly where the plates go. On the walk, please close gates, keep dogs under control and take your
            litter home.
          </p>
        </div>
      </footer>
    </div>
  );
}
