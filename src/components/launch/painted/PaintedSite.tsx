import Link from "next/link";
import { IM_Fell_English } from "next/font/google";
import { CONTACT_EMAIL, OPENS, PROMISES, copyFor, type Moment } from "@/content/launch";
import { ONE_TAP, STORIES } from "@/content/painted";
import LaunchMotion from "../LaunchMotion";
import LaunchSignup from "../LaunchSignup";
import MarkerTour from "./MarkerTour";
import PaintedHero from "./PaintedHero";
import StoryPicture from "./StoryPicture";
import "../launch.css";
import "./painted.css";

// The lettering in the launch films
const fell = IM_Fell_English({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-fell",
  display: "swap",
});

// Answers are hidden behind a tap only once scripts are there to open them.
const GATE = `(function(e){e.classList.add("js");setTimeout(function(){if(!e.classList.contains("ready"))e.classList.remove("js")},5000)})(document.currentScript.parentElement)`;

/** First Saturday on or after a day: the default walk day after sign-up. */
function saturdayFrom(day: string): string {
  const t = new Date(`${day}T12:00:00Z`);
  while (t.getUTCDay() !== 6) t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

/** The home page in the look of the launch films: ink drawings that take colour when they are tapped. */
export default function PaintedSite({ moment, day, preview }: { moment: Moment; day: string; preview?: { label: string } }) {
  const c = copyFor(moment);
  const walkMin = day > OPENS.firstStretch ? day : OPENS.firstStretch;

  return (
    <div className={`ll pt ${fell.variable}`} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: GATE }} />
      {preview && (
        <p className="preview" role="note">
          Preview: {preview.label}. Sign-ups from this page go to a test list.
          <Link href="/launch-preview/before">Now</Link>
          <Link href="/launch-preview/first">1 March</Link>
          <Link href="/launch-preview/whole">Whole Way</Link>
        </p>
      )}

      <header className="top">
        <div className="wrap">
          <a className="brand" href="#hero" aria-label="TrailTap, back to the top">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/launch/logo.svg" alt="" width={28} height={28} />
            TrailTap
          </a>
          <nav className="nav" aria-label="Main">
            <a href="#tells">What it tells you</a>
            <a href="#stories">Stories</a>
            <a href="#film">The film</a>
            <Link href="/partners">For businesses</Link>
            <a className="btn btn-primary" href="#paper">
              <span className="long">{c.primaryCta}</span>
              <span className="short">{moment === "whole" ? c.primaryCta : "Remind me"}</span>
            </a>
          </nav>
        </div>
      </header>

      <main>
        <section className="p-first" id="hero" aria-labelledby="h-hero">
          <h1 id="h-hero">There&rsquo;s a garden on this walk you&rsquo;d go straight past.</h1>
          <p className="p-what">
            Tap a plate on a Cotswold Way waymark post and your phone tells you about the place you&rsquo;re standing in.
          </p>
          <p className="p-more">
            Free, no app. <b>{c.heroWhen}.</b>
          </p>
          <PaintedHero />
        </section>

        <section className="p-tells" id="tells" aria-labelledby="h-tells">
          <div className="wrap">
            <h2 id="h-tells">
              <span>It&rsquo;s raining at Broadway Tower.</span> <span>One tap answers all of this.</span>
            </h2>
            <div className="p-cols">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/launch/painted/phone-colour.webp"
                alt="A hand holding a phone in the rain, the TrailTap page open, Broadway Tower behind it"
                width={1500}
                height={764}
                loading="lazy"
              />
              <dl>
                {ONE_TAP.map((q) => (
                  <div key={q.ask}>
                    <dt>{q.ask}</dt>
                    <dd>
                      <b>{q.tell}</b>
                      <span>{q.more}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section className="p-page" id="page" aria-labelledby="h-page">
          <MarkerTour>
            <h2 id="h-page">This is the page that opens.</h2>
            <p className="p-sub">The real one, for Broadway Tower. Choose a part to see it.</p>
          </MarkerTour>
        </section>

        <section className="p-stories" id="stories" aria-labelledby="h-stories">
          <div className="wrap">
            <h2 id="h-stories">
              <span>Six things you&rsquo;d want to ask someone.</span> <span>Tap a picture to find out.</span>
            </h2>
            <p className="p-sub">
              All between Chipping Campden and Cleeve Hill. {c.fullStory}
            </p>
            <div className="p-grid">
              {STORIES.map((s) => (
                <StoryPicture key={s.where} {...s} />
              ))}
            </div>
          </div>
        </section>

        <section className="p-film" id="film" aria-labelledby="h-film">
          <div className="wrap">
            <video
              controls
              preload="none"
              playsInline
              poster="/launch/painted/kick-colour.webp"
              width={1280}
              height={720}
              aria-label="A walker's first day on the Cotswold Way, an animated film of 90 seconds with captions"
            >
              <source src="/launch/painted/first-day.mp4" type="video/mp4" />
            </video>
            <div>
              <h2 id="h-film">Her first day on the Way</h2>
              <p>
                Shin-kicking, a hill with no fish, a storm, a café and a garden. Ninety seconds, best with the sound on.
              </p>
            </div>
          </div>
        </section>

        <section className="p-plates" id="promises" aria-labelledby="h-promise">
          <div className="wrap p-cols">
            <div>
              <h2 id="h-promise">Small plates, on posts that are already there</h2>
              <ul>
                {PROMISES.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <p className="who">
                TrailTap is independent and self-funded: a two-person project, not part of any trail organisation.
                Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and a real person replies within two
                working days.
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/launch/painted/plate-colour.webp"
              alt="A phone held against a TrailTap plate on a wooden waymark post"
              width={1500}
              height={764}
              loading="lazy"
            />
          </div>
        </section>

        <section className="p-biz" id="businesses" aria-labelledby="h-biz">
          <div className="wrap p-cols">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/launch/painted/cafe-colour.webp"
              alt="A pot of tea and a slice of cake in a café, a wet red coat on the chair, Broadway Tower through the window"
              width={1200}
              height={609}
              loading="lazy"
            />
            <div>
              <h2 id="h-biz">Do you run a café, pub, shop or place to stay near the Way?</h2>
              <p>
                She&rsquo;s on the hill, and she hasn&rsquo;t had lunch. Your card can be the first business she sees
                when she taps.
              </p>
              <Link className="btn btn-ghost" href="/partners">
                See your name on her phone
              </Link>
            </div>
          </div>
        </section>

        <section className="p-join" id="paper" aria-labelledby="h-join">
          <div className="wrap">
            <div className="p-night">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/launch/painted/glow-colour.webp"
                alt="The walker reading her phone by the garden wall at night, lanterns glowing behind it"
                width={1600}
                height={815}
                loading="lazy"
              />
              <h2 id="h-join">{c.joinHeading}</h2>
              <p>{c.joinText}</p>
            </div>
            <div className="p-form">
              <h3 id="paperh">{c.paperHeading}</h3>
              <p className="sub">{c.paperSub} Using the plates never needs an account or an email.</p>
              <LaunchSignup moment={moment} walkMin={walkMin} walkDefault={saturdayFrom(walkMin)} />
            </div>
          </div>
        </section>
      </main>

      <footer>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="p-hill" src="/launch/painted/hill-ink.webp" alt="" width={1600} height={317} loading="lazy" />
        <div className="wrap">
          <p>
            <Link href="/partners">TrailTap for businesses</Link>: how walkers will find you.
          </p>
          <p>
            On the trail, follow the Countryside Code: close gates, keep dogs under control, take your litter home.
          </p>
          <p>
            The pictures are illustrations, not photographs, and don&rsquo;t show exactly where the plates go. Those spots
            are agreed before any map shows them.
          </p>
          <nav className="legal" aria-label="Legal">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <a href={`mailto:${CONTACT_EMAIL}`}>Email us</a>
          </nav>
        </div>
      </footer>
      <LaunchMotion />
    </div>
  );
}
