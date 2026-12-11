"use client";
import {
  CloudSun,
  Droplets,
  Leaf,
  MessageCircle,
  Mic,
  Satellite,
  Sprout,
} from "lucide-react";
import AuthForm from "@components/AuthForm";
import Botanical from "@components/ui/Botanical";
import Tile, { TileLabel } from "@components/ui/Tile";
import { useAuth } from "@hooks/useAuth";

const MODULES = [
  {
    href: "/dashboard",
    tone: "moss",
    icon: Satellite,
    eyebrow: "Field monitor",
    title: "Your farm from orbit",
    body: "Satellite map, soil moisture, surface temperature and NDVI for your field.",
    span: "sm:col-span-6 lg:col-span-7 lg:row-span-2",
    botanical: "monstera",
  },
  {
    href: "/crops",
    tone: "sprout",
    icon: Sprout,
    eyebrow: "Recommender",
    title: "What to plant next",
    body: "Crops ranked for your climate, water and budget.",
    span: "sm:col-span-3 lg:col-span-5",
    botanical: "sprout",
  },
  {
    href: "/irrigation",
    tone: "clay",
    icon: Droplets,
    eyebrow: "Irrigation",
    title: "Water, on time",
    body: "A schedule from the forecast and your soil.",
    span: "sm:col-span-3 lg:col-span-5",
    botanical: "leaf",
  },
  {
    href: "/chat",
    tone: "bloom",
    icon: MessageCircle,
    eyebrow: "Assistant",
    title: "Ask anything",
    body: "Pests, sowing windows, fertiliser doses.",
    span: "sm:col-span-3 lg:col-span-6",
    botanical: "fern",
  },
  {
    href: "/voice",
    tone: "pollen",
    icon: Mic,
    eyebrow: "Hands-free",
    title: "Talk to Sprout",
    body: "Speak your question, hear the answer.",
    span: "sm:col-span-3 lg:col-span-6",
    botanical: "wheat",
  },
] as const;

export default function Home() {
  const { isAuthenticated, hydrating, user } = useAuth();

  return (
    <div className="bento pt-2">
      {/* hero */}
      <Tile
        tone="cream"
        leaf
        className="sm:col-span-6 lg:col-span-8 flex min-h-[420px] flex-col justify-between"
        i={0}
      >
        <Botanical variant="monstera" size={420} className="-right-24 -bottom-24 text-fern !opacity-25" />
        <TileLabel icon={Leaf}>Sprout · field almanac</TileLabel>
        <div className="max-w-[640px]">
          <h1 className="display text-[clamp(3rem,8vw,6.5rem)]">
            {isAuthenticated ? (
              <>
                Good to see you, <em>{user?.name?.split(" ")[0] || "farmer"}</em>.
              </>
            ) : (
              <>
                Grow more with <em>less guessing.</em>
              </>
            )}
          </h1>
          <p className="muted mt-5 max-w-[48ch] text-lg">
            Weather, soil and satellite crop health in one place — turned into
            what to plant, when to water, and answers when you need them.
          </p>
        </div>
      </Tile>

      {/* auth or quick stats */}
      {!hydrating && !isAuthenticated ? (
        <Tile
          as="section"
          tone="paper"
          className="sm:col-span-6 lg:col-span-4 lg:row-span-2"
          i={1}
          aria-label="Sign in"
        >
          <div id="sign-in" className="scroll-mt-28" />
          <h2 className="display mb-1 text-4xl">
            Step into the <em>field</em>
          </h2>
          <p className="muted mb-5">Sign in or create a free account.</p>
          <AuthForm />
        </Tile>
      ) : (
        <Tile tone="ink" className="sm:col-span-6 lg:col-span-4 flex flex-col justify-between min-h-[200px]" i={1}>
          <Botanical variant="fern" size={260} className="-right-10 -top-10 text-sprout !opacity-20" />
          <TileLabel icon={CloudSun}>Today</TileLabel>
          <p className="display text-3xl">
            Check your field, then <em>plan the week.</em>
          </p>
        </Tile>
      )}

      {/* values strip when logged out */}
      {!isAuthenticated && (
        <Tile tone="moss" className="sm:col-span-6 lg:col-span-8" i={2}>
          <Botanical variant="wheat" size={240} className="-right-8 -bottom-16 text-sprout" />
          <dl className="grid gap-6 sm:grid-cols-3">
            {[
              ["3", "free data sources", "Open-Meteo, SoilGrids, AgroMonitoring"],
              ["500 m", "field radius", "auto-drawn around your farm, or draw your own"],
              ["5", "languages", "English, Español, Français, हिन्दी, Kiswahili"],
            ].map(([n, label, sub]) => (
              <div key={label}>
                <dt className="eyebrow muted">{label}</dt>
                <dd className="stat mt-2">{n}</dd>
                <dd className="muted mt-2 text-sm">{sub}</dd>
              </div>
            ))}
          </dl>
        </Tile>
      )}

      {/* modules */}
      {MODULES.map((m, idx) => (
        <Tile
          key={m.href}
          href={isAuthenticated ? m.href : "#sign-in"}
          tone={m.tone}
          className={`${m.span} flex min-h-[220px] flex-col justify-between`}
          i={idx + 3}
        >
          <Botanical
            variant={m.botanical}
            size={m.span.includes("row-span-2") ? 360 : 220}
            className="-right-10 -bottom-12"
          />
          <TileLabel icon={m.icon}>{m.eyebrow}</TileLabel>
          <div className="mt-10 max-w-[34ch]">
            <h2 className={`display ${m.span.includes("row-span-2") ? "text-5xl lg:text-6xl" : "text-3xl lg:text-4xl"}`}>
              {m.title}
            </h2>
            <p className="muted mt-3">{m.body}</p>
          </div>
        </Tile>
      ))}
    </div>
  );
}
