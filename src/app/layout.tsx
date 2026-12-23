import type { Metadata, Viewport } from "next";
import { Manrope, Inter } from "next/font/google";
import "./globals.css";
import MenuDrawer from "@/components/MenuDrawer";
import InstallPrompt from "@/components/InstallPrompt";
import IconFont from "@/components/IconFont";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TrailTap | Tap the trail. Discover what's next.",
  description:
    "Plates on the waymark posts of the Cotswold Way: tap or scan one for the story of where you're standing, and the nearest water, food and toilets.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#154212",
  width: "device-width",
  initialScale: 1,
};

/**
 * The host refuses bursts of requests, so a script, stylesheet or picture of
 * ours can go missing from a page. Ask for it again, up to three times. The
 * last failure goes on to whatever the page does about it.
 */
const ASK_AGAIN = `
(function () {
  var tries = new WeakMap(), done = new WeakSet();
  function later(n, go) { setTimeout(go, 900 * n + Math.random() * 400); }
  function again(el, n) {
    later(n, function () {
      var copy = document.createElement(el.tagName);
      for (var i = 0; i < el.attributes.length; i++) {
        var a = el.attributes[i];
        if (a.name !== "id") copy.setAttribute(a.name, a.value);
      }
      done.add(copy);
      copy.onload = function () { el.dispatchEvent(new Event("load")); };
      copy.onerror = function () {
        if (n < 3) return again(el, n + 1);
        done.add(el);
        el.dispatchEvent(new Event("error"));
      };
      if (el.tagName === "LINK") el.after(copy); else document.head.appendChild(copy);
    });
  }
  addEventListener("error", function (e) {
    var el = e.target, tag = el && el.tagName, url = el && (el.src || el.href);
    if (!url || done.has(el) || url.indexOf(location.origin + "/") !== 0) return;
    if (tag === "IMG") {
      var was = tries.get(el), n = was && was.url === url ? was.n + 1 : 1;
      if (n > 3) return;
      tries.set(el, { url: url, n: n });
      later(n, function () { if (el.src === url) el.src = url; });
    } else if (tag === "SCRIPT" || (tag === "LINK" && el.rel === "stylesheet")) again(el, 1);
    else return;
    e.stopImmediatePropagation();
  }, true);
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${inter.variable} h-full antialiased`}
    >
      <head>
        {/* An inline script would wait for the stylesheets, and refusals come sooner than those. This one starts at once. */}
        <script async src={`data:text/javascript,${encodeURIComponent(ASK_AGAIN.replace(/\s+/g, " "))}`} />
      </head>
      <body className="min-h-full flex flex-col font-body bg-background text-on-surface overflow-x-hidden">
        <IconFont />
        {children}
        <MenuDrawer />
        <InstallPrompt />
        <script
          dangerouslySetInnerHTML={{
            // Offline support only in production: in development the files keep their names
            // between edits, so the worker's cache-first copies would serve stale CSS and JS.
            __html:
              process.env.NODE_ENV === "production"
                ? `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js');
                });
              }
            `
                : `
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
                if (window.caches) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k)));
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
