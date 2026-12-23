import Link from "next/link";
import { Source_Serif_4 } from "next/font/google";
import { CONTACT_EMAIL } from "@/content/launch";
import { PILOT_MILES } from "@/content/pilot";
import PilotExplorer from "./PilotExplorer";
import { Photo, pageHref, type PilotStop } from "./shared";

export type { PilotStop };
import "./pilot.css";

const mapSerif = Source_Serif_4({
  subsets: ["latin"],
  style: ["italic"],
  weight: ["400", "600"],
  variable: "--font-map",
  display: "swap",
});

export default function PilotSite({ stops, live }: { stops: PilotStop[]; live: boolean }) {
  const newCount = stops.filter((s) => s.kind === "new").length;
  const storyCount = stops.reduce((n, s) => n + s.stories.length, 0);
  const placeCount = stops.reduce((n, s) => n + s.near.food + s.near.water + s.near.toilets + s.near.shops, 0);

  return (
    <div className={`pp ${mapSerif.variable}`}>
      <header className="pp-top">
        <div className="pp-wrap">
          <Link className="pp-brand" href="/" aria-label="TrailTap home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/launch/logo.svg" alt="" width={28} height={28} />
            TrailTap
          </Link>
          <nav className="pp-nav" aria-label="Pilot">
            <a href="#map">Map</a>
            <a href="#plates">All 20 plates</a>
            <a href="#tap">What a tap opens</a>
            <a href="#about">About the pilot</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="pp-hero" aria-labelledby="pp-h1">
          <div className="pp-wrap pp-hero-grid">
            <div>
              <p className="pp-when">
                {live ? "Live since 1 March 2027" : "The plates go up on 1 March 2027"}
              </p>
              <h1 id="pp-h1">
                The first 25 miles of the Cotswold Way, <em>plate by plate</em>
              </h1>
              <p className="pp-lede">
                Twenty small plates on existing waymark posts, from Chipping Campden to Cleeve Common.
                Tap one with a phone, or scan its code, and the page for that spot opens: what is near,
                the way ahead, its story, and the emergency details for where you stand.
                {live ? "" : " Every page is ready now. Pick a plate and open it."}
              </p>
              <dl className="pp-stats">
                <div>
                  <dt>Plates</dt>
                  <dd>{stops.length}</dd>
                </div>
                <div>
                  <dt>Miles</dt>
                  <dd>{PILOT_MILES}</dd>
                </div>
                <div>
                  <dt>Stories</dt>
                  <dd>{storyCount}</dd>
                </div>
                <div>
                  <dt>Places listed</dt>
                  <dd>{placeCount}</dd>
                </div>
              </dl>
            </div>
            <figure className="pp-plate">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/launch/plate.svg" alt="The TrailTap plate: a QR code and a tap point, about 90 by 125 mm" width={180} height={250} />
              <figcaption>About 90 × 125 mm, fixed below the waymark disc</figcaption>
            </figure>
          </div>
        </section>

        <PilotExplorer stops={stops} />

        <section id="plates" className="pp-sec" aria-labelledby="pp-plates-h">
          <div className="pp-wrap">
            <p className="pp-kicker">In walking order</p>
            <h2 id="pp-plates-h">All 20 plates</h2>
            <p className="pp-intro">
              {stops.length - newCount} go where TrailTap already has a page. {newCount} are new points,
              made for the pilot to close the longest gaps, such as the climb from Stanway to Hailes.
            </p>
            <ol className="pp-grid">
              {stops.map((s) => (
                <li key={s.plate} id={`plate-${s.plate}`}>
                  <a className="pp-card" href={pageHref(s)}>
                    <span className="pp-card-img">
                      <Photo stop={s} sizes="(max-width: 700px) 100vw, 300px" />
                      <span className="pp-num">{s.plate}</span>
                      {s.credit && (
                        <span className="pp-credit">
                          Photo: {s.credit.by}, {s.credit.licence}
                        </span>
                      )}
                    </span>
                    <span className="pp-card-body">
                      <span className="pp-card-meta">
                        Mile {s.mile}
                        {s.kind === "new" && <span className="pp-tag">New point</span>}
                      </span>
                      <span className="pp-card-name">{s.name}</span>
                      <span className="pp-card-sub">{s.subtitle}</span>
                      <span className="pp-card-open">
                        Open the page <span aria-hidden="true">→</span>
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="tap" className="pp-sec pp-tap" aria-labelledby="pp-tap-h">
          <div className="pp-wrap pp-tap-grid">
            <div>
              <p className="pp-kicker">No app, no sign-up</p>
              <h2 id="pp-tap-h">What a tap opens</h2>
              <p className="pp-intro">
                A phone held to the plate opens the page by NFC; any phone camera opens it from the code.
                Each page is a plain web page, light enough for a weak signal on the hills.
              </p>
            </div>
            <ol className="pp-steps">
              <li>
                <strong>Where you are</strong>
                Mile, height and grid reference, the nearest road, and the rescue service to ask for when you call 999.
              </li>
              <li>
                <strong>What is near</strong>
                Water, food, toilets and shops within a kilometre, with opening hours where they are known.
              </li>
              <li>
                <strong>The way ahead</strong>
                The next plate, how far it is and roughly how long it takes to walk.
              </li>
              <li>
                <strong>The story of the spot</strong>
                Short, sourced stories: the history, the legends and the nature of that stretch.
              </li>
            </ol>
          </div>
        </section>

        <section id="about" className="pp-sec pp-about" aria-labelledby="pp-about-h">
          <div className="pp-wrap">
            <p className="pp-kicker">The pilot</p>
            <h2 id="pp-about-h">How it runs</h2>
            <ol className="pp-time">
              <li>
                <span>January 2027</span>
                Every site is walked and checked: the post, the signal on all four networks, and the landowner.
              </li>
              <li className={live ? "done" : ""}>
                <span>1 March 2027</span>
                The 20 plates go up, each on an existing post, with two screws or a removable strap.
              </li>
              <li>
                <span>Spring 2027</span>
                Every plate is checked once a month, and walkers can report a problem from the page itself.
              </li>
              <li>
                <span>Later in 2027</span>
                The rest of the Way, to Bath.
              </li>
            </ol>
            <p className="pp-note">
              Nothing new is built and nothing is fixed to a monument. Any plate comes off in minutes and
              leaves no mark. Questions about the pilot: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </p>
          </div>
        </section>
      </main>

      <footer className="pp-foot">
        <div className="pp-wrap">
          <span>TrailTap · trailtap.uk</span>
          <Link href="/">Home</Link>
          <Link href="/privacy">Privacy</Link>
        </div>
      </footer>
    </div>
  );
}
