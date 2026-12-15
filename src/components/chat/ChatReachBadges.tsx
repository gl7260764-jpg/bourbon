import type { ChatReach } from "@/lib/chat-reach";

/**
 * Operator-only: has this person installed the app, and will a reply reach
 * them now or only on their next visit. See lib/chat-reach for the rules.
 *
 * `full` spells both out above a thread. `compact` is the inbox row: icons
 * only, and only for what is true, so a row with neither stays quiet.
 */
export default function ChatReachBadges({
  reach,
  variant = "full",
}: {
  reach: ChatReach;
  variant?: "full" | "compact";
}) {
  const appTitle = !reach.app
    ? "No installed app linked to them"
    : reach.app.lastOpenedAt
      ? `App installed on ${reach.app.platform}, last opened ${new Date(reach.app.lastOpenedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : `App installed on ${reach.app.platform} (its notifications are on, which ${reach.app.platform} allows only from the installed app)`;
  const instantTitle = reach.instant
    ? "Notifications on: a reply pings their device the moment you send it"
    : "Notifications off: they see a reply only when they next open the site. Use Email to reach them now.";

  if (variant === "compact") {
    if (!reach.app && !reach.instant) return null;
    return (
      <span className="inline-flex shrink-0 items-center gap-1">
        {reach.app && (
          <span title={appTitle} aria-label={appTitle} className="text-bourbon-gold">
            <PhoneIcon className="h-3.5 w-3.5" />
          </span>
        )}
        {reach.instant && (
          <span title={instantTitle} aria-label={instantTitle} className="text-emerald-600">
            <BellIcon className="h-3.5 w-3.5" />
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] leading-tight">
      <span
        title={appTitle}
        className={`inline-flex items-center gap-1 ${reach.app ? "text-bourbon-deep/75" : "text-bourbon-deep/40"}`}
      >
        <PhoneIcon className={`h-3.5 w-3.5 ${reach.app ? "text-bourbon-gold" : ""}`} />
        {reach.app ? `App on ${reach.app.platform}` : "No app"}
      </span>
      <span
        title={instantTitle}
        className={`inline-flex items-center gap-1 ${reach.instant ? "text-emerald-700" : "text-amber-700"}`}
      >
        <BellIcon className="h-3.5 w-3.5" />
        {reach.instant ? "Gets replies instantly" : "Sees replies on next visit"}
      </span>
    </span>
  );
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </svg>
  );
}

function BellIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8.5a6 6 0 1 0-12 0c0 6.5-2.5 8.5-2.5 8.5h17S18 15 18 8.5Z" />
      <path d="M10.3 20.5a2 2 0 0 0 3.4 0" />
    </svg>
  );
}
