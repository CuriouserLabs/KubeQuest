const PLAY_URL = "https://play.kubequest.org";

const GAME_FEATURES = [
  { emoji: "⌨️", text: "A kubectl console" },
  { emoji: "🧩", text: "Live YAML editor" },
  { emoji: "📐", text: "Live architecture diagram" },
  { emoji: "🏗️", text: "A 3D town that reacts" },
  { emoji: "⭐", text: "12 missions, stars & leaderboards" },
];

const CAMPAIGNS = [
  {
    emoji: "🏙️",
    title: "The City Campaign",
    subtitle: "Path of the Cluster Admin",
    track: "CKA-style",
    text: "Blackouts, cursed deploys and NotReady nodes: cordon, drain, roll back and troubleshoot to keep Kubetopia running.",
  },
  {
    emoji: "🏥",
    title: "The Hospital Campaign",
    subtitle: "Path of the App Developer",
    track: "CKAD-style",
    text: "Ship apps from YAML: ConfigMaps, Secrets, probes and rollouts. Land the hotfix before Code Blue.",
  },
];

/**
 * The flagship product of the KubeQuest family: Kubetopia, the animated
 * Kubernetes simulator game. This is the banner that turns "here's a study
 * plan" into "…and here's where you go play what you learned." It deliberately
 * breaks out of the white-card rhythm with a bold gradient band so it reads as
 * the headline product, not a footnote link.
 *
 * `compact` is for screens too small to reach the full banner without
 * scrolling: the landing page then puts it above the study plans, so it has to
 * be short enough to leave them in sight.
 */
export function KubetopiaShowcase({ compact = false }: { compact?: boolean }) {
  if (compact) return <CompactShowcase />;

  return (
    <section aria-labelledby="kubetopia-heading" className="mt-12">
      <div className="relative overflow-hidden rounded-3xl border-[3px] border-kube-950/90 bg-gradient-to-br from-kube-600 via-kube-700 to-kube-900 shadow-cartoon dark:border-slate-300/25 dark:shadow-cartoon-dark">
        {/* Floating cartoon scenery, purely decorative. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
          <span className="absolute right-6 top-6 animate-float text-4xl opacity-70 sm:text-5xl">
            🏙️
          </span>
          <span className="absolute right-24 top-24 hidden animate-float-slow text-3xl opacity-50 sm:inline">
            📦
          </span>
          <span className="absolute bottom-6 right-10 animate-float text-3xl opacity-50">
            ☸️
          </span>
          <span className="absolute bottom-10 left-8 hidden animate-float-slow text-2xl opacity-40 sm:inline">
            ⚙️
          </span>
        </div>

        <div className="relative grid gap-8 p-6 sm:p-8 md:grid-cols-[1.15fr_1fr] md:p-10">
          {/* Pitch */}
          <div className="text-white">
            <span className="chip border-white/40 bg-white/15 text-white backdrop-blur-sm">
              🎮 The KubeQuest flagship game
            </span>

            <h2
              id="kubetopia-heading"
              className="mt-4 font-display text-3xl font-extrabold leading-tight sm:text-4xl"
            >
              Run a whole city on Kubernetes in{" "}
              <span className="text-amber-300">Kubetopia</span> 🏙️
            </h2>

            <p className="mt-3 max-w-xl text-sm font-semibold text-kube-50/95 sm:text-base">
              Kubetopia is a browser game, and you&rsquo;re the on-call engineer
              for a cartoon island town. Type{" "}
              <strong>real <code>kubectl</code> commands</strong> into a
              simulated cluster, fix the outages, and watch it react as a live
              architecture diagram or a 3D town. It&rsquo;s where everything you
              study here turns into muscle memory.
            </p>

            <ul className="mt-5 flex flex-wrap gap-2">
              {GAME_FEATURES.map((f) => (
                <li
                  key={f.text}
                  className="chip border-white/40 bg-white/15 text-white backdrop-blur-sm"
                >
                  <span aria-hidden="true">{f.emoji}</span>
                  {f.text}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <PlayButton />
              <span className="text-xs font-bold text-kube-100">
                Free · first missions need no sign-in
              </span>
            </div>
          </div>

          {/* Campaign portals: mirror the CKA/CKAD tracks players study here. */}
          <div className="grid content-start gap-3">
            {CAMPAIGNS.map((c) => (
              <CampaignCard key={c.title} {...c} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The same pitch in a few lines, with the play button always in reach. */
function CompactShowcase() {
  return (
    <section aria-labelledby="kubetopia-heading" className="mb-6">
      <div className="relative overflow-hidden rounded-3xl border-[3px] border-kube-950/90 bg-gradient-to-br from-kube-600 via-kube-700 to-kube-900 p-4 text-white shadow-cartoon dark:border-slate-300/25 dark:shadow-cartoon-dark sm:px-6 md:flex md:items-center md:gap-6">
        <div className="min-w-0 md:flex-1">
          <p className="text-xs font-bold text-kube-100">
            🎮 The KubeQuest flagship game
          </p>
          <h2
            id="kubetopia-heading"
            className="mt-1 font-display text-xl font-extrabold leading-tight sm:text-2xl"
          >
            Run a whole city on Kubernetes in{" "}
            <span className="text-amber-300">Kubetopia</span> 🏙️
          </h2>
          <p className="mt-1 text-sm font-semibold text-kube-50/95">
            Fix outages in a simulated cluster with real <code>kubectl</code>{" "}
            commands, and watch it react as a live diagram or a 3D town.
          </p>
          <ul className="mt-3 hidden flex-wrap gap-2 sm:flex">
            {CAMPAIGNS.map((c) => (
              <li
                key={c.title}
                className="chip border-white/40 bg-white/15 text-white backdrop-blur-sm"
              >
                <span aria-hidden="true">{c.emoji}</span>
                {c.title} · {c.track}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-3 flex shrink-0 flex-col items-start gap-1.5 md:mt-0 md:items-center">
          <PlayButton />
          <span className="text-xs font-bold text-kube-100">
            Free · start without signing in
          </span>
        </div>
      </div>
    </section>
  );
}

function PlayButton() {
  return (
    <a
      href={PLAY_URL}
      target="_blank"
      rel="noreferrer"
      className="cartoon-btn bg-amber-300 px-5 py-2.5 text-base text-kube-950 hover:bg-amber-200"
    >
      🎮 Play Kubetopia
    </a>
  );
}

function CampaignCard({
  emoji,
  title,
  subtitle,
  track,
  text,
}: {
  emoji: string;
  title: string;
  subtitle: string;
  track: string;
  text: string;
}) {
  return (
    <article className="rounded-2xl border-[3px] border-kube-950/90 bg-white/95 p-4 shadow-cartoon-sm dark:border-slate-300/25 dark:bg-slate-900/95">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-[3px] border-kube-950/90 bg-kube-100 text-2xl dark:border-slate-300/25 dark:bg-kube-800"
        >
          {emoji}
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-base font-extrabold leading-tight text-slate-800 dark:text-slate-100">
            {title}
          </h3>
          <p className="text-xs font-bold text-kube-700 dark:text-kube-300">
            {subtitle} · {track}
          </p>
        </div>
      </div>
      <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-600 dark:text-slate-300">
        {text}
      </p>
    </article>
  );
}
