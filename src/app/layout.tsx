import { paletteBootScript, paletteCss } from "@/lib/palettes";
import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import { CursorGlow } from "@/components/ui/CursorGlow";
import { ScrollRipples } from "@/components/ui/ScrollRipples";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import { TouchFx } from "@/components/ui/TouchFx";
import { TextFx } from "@/components/ui/TextFx";
import { PageTransition } from "@/components/ui/PageTransition";
import { profile, focusAxes, marqueeItems } from "@/data/resume";
import { experience } from "@/data/experience";
import { googleSiteVerification, bingSiteVerification } from "@/data/seo";
import "./globals.css";

const currentRole = experience.find((r) => r.current);

// Two families: Inter for running copy and labels, Inter Tight (a
// heavy, tightly spaced grotesk) for everything set at display scale.
const sans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const display = Inter_Tight({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const siteTitle = `${profile.name} — AI, Energy & Finance`;

export const metadata: Metadata = {
  metadataBase: new URL(profile.siteUrl),
  // Sub-pages set a short title ("Work") and inherit the name from here.
  title: { default: siteTitle, template: `%s — ${profile.name}` },
  description: profile.statement,
  // the one address Google should list (each page sets its own path)
  alternates: { canonical: "/" },
  keywords: [
    "Temiloluwa Ajayi",
    "Temiloluwa Samuel Ajayi",
    "Ajayi Temiloluwa",
    "AI & Automation Analyst",
    "Petroleum Engineering",
    "University of Ibadan",
    "WorldQuant University",
    "Climate Fintech",
    "Sustainable Energy",
    "AI",
    "Energy Transition",
    "Well Control",
    "Machine Learning",
    "SPE",
    "Financial Engineering",
    "Gas Flaring",
    "Lagos",
    "Portfolio",
  ],
  openGraph: {
    title: siteTitle,
    description: profile.statement,
    type: "website",
    siteName: profile.name,
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image", title: siteTitle, description: profile.statement },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  // ownership checks for Google Search Console / Bing Webmaster Tools (src/data/seo.ts)
  verification: {
    ...(googleSiteVerification.length ? { google: googleSiteVerification } : {}),
    ...(bingSiteVerification.length ? { other: { "msvalidate.01": bingSiteVerification } } : {}),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffce1" },
    { media: "(prefers-color-scheme: dark)", color: "#0e100f" },
  ],
};

/**
 * Runs before first paint: apply the saved theme, else the system one.
 * Kept tiny and dependency-free so it can be inlined.
 */
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}})()`;

/** Structured data — who this is, and where else to find him. */
const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  jobTitle: profile.role,
  email: `mailto:${profile.email}`,
  alternateName: ["Temiloluwa Ajayi", "Ajayi Temiloluwa"],
  givenName: profile.firstName,
  additionalName: profile.middleName,
  familyName: profile.lastName,
  url: profile.siteUrl,
  image: `${profile.siteUrl}/opengraph-image`,
  description: profile.statement,
  address: { "@type": "PostalAddress", addressLocality: "Lagos", addressCountry: "NG" },
  ...(currentRole ? { worksFor: { "@type": "Organization", name: currentRole.org } } : {}),
  knowsAbout: [...focusAxes, ...marqueeItems],
  sameAs: [profile.github, profile.linkedin],
  alumniOf: [
    { "@type": "CollegeOrUniversity", name: "University of Ibadan" },
    { "@type": "CollegeOrUniversity", name: "WorldQuant University" },
  ],
};

/** The site itself, so search engines show the name as the site name. */
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: profile.name,
  alternateName: "Temiloluwa Ajayi",
  url: profile.siteUrl,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: paletteBootScript }} />
        <style dangerouslySetInnerHTML={{ __html: paletteCss() }} />
      </head>
      <body className="min-h-full bg-paper font-sans text-fg">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <CursorGlow />
        <ScrollRipples />
        <SmoothScroll />
        <TouchFx />
        <TextFx />
        <PageTransition />
        {children}
      </body>
    </html>
  );
}