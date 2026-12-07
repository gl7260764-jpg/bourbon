import Link from "next/link";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { countryFlag } from "@/lib/geo";
import { visitorLabel } from "@/lib/visitor";

export const metadata = { title: "App installs | Admin" };
// Read on every visit: built once at deploy, the list would never move.
export const dynamic = "force-dynamic";

const SHOWN = 500;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/* Known = a customer account is linked, or the device's visitor gave the
   newsletter an email. Shared by the count and the rows so they agree. */
const IDENTIFIED: Prisma.AppInstallWhereInput = {
  OR: [{ customerId: { not: null } }, { visitor: { email: { not: null } } }],
};

function formatDate(date: Date) {
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

function place(i: { city: string | null; region: string | null; countryCode: string | null }) {
  const where = [i.city, i.region].filter(Boolean).join(", ");
  if (i.countryCode && i.countryCode !== "US") {
    return `${countryFlag(i.countryCode)} ${where || i.countryCode}`.trim();
  }
  return where || null;
}

/* Order emails are kept as typed, so they are matched without case: a buyer
   who wrote "Jane@…" at checkout is the same person as "jane@…". */
async function orderCounts(emails: string[]): Promise<Map<string, number>> {
  if (emails.length === 0) return new Map();
  const rows = await prisma.$queryRaw<{ email: string; n: number }[]>`
    SELECT lower(email) AS email, count(*)::int AS n
    FROM "Order"
    WHERE lower(email) = ANY(${emails})
    GROUP BY 1`;
  return new Map(rows.map((r) => [r.email, r.n]));
}

async function loadInstalls() {
  const weekAgo = new Date(Date.now() - WEEK_MS);

  const [installs, total, identified, openedThisWeek] = await Promise.all([
    prisma.appInstall.findMany({
      orderBy: { installedAt: "desc" },
      take: SHOWN,
      select: {
        id: true,
        platform: true,
        city: true,
        region: true,
        countryCode: true,
        installedAt: true,
        lastOpenedAt: true,
        visitorId: true,
        customer: { select: { email: true, fullName: true } },
        visitor: { select: { email: true } },
      },
    }),
    prisma.appInstall.count(),
    prisma.appInstall.count({ where: IDENTIFIED }),
    prisma.appInstall.count({ where: { lastOpenedAt: { gte: weekAgo } } }),
  ]);

  const rows = installs.map((i) => {
    const email = (i.customer?.email ?? i.visitor?.email ?? null)?.toLowerCase() ?? null;
    return { ...i, email, name: i.customer?.fullName?.trim() || null };
  });
  const orders = await orderCounts([
    ...new Set(rows.flatMap((r) => (r.email ? [r.email] : []))),
  ]);
  return { rows, orders, total, identified, openedThisWeek };
}

export default async function AdminAppInstallsPage() {
  const { rows, orders, total, identified, openedThisWeek } = await loadInstalls();

  return (
    <>
      <div className="mb-8">
        <p className="text-bourbon-gold text-xs tracking-[0.3em] uppercase mb-2">
          Installed app
        </p>
        <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-4xl font-bold text-bourbon-deep">
          App installs
        </h1>
        <p className="text-bourbon-stone text-sm mt-2 max-w-2xl">
          Everyone who has opened the store from their home screen or dock.
          Someone counts once they open the app; tapping Install isn&apos;t
          enough, because iPhones never report it.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Kpi label="Installs" value={total} />
        <Kpi
          label="Know who"
          value={identified}
          sub={
            total - identified > 0
              ? `${total - identified} not signed in yet`
              : undefined
          }
        />
        <Kpi label="Opened this week" value={openedThisWeek} />
      </div>

      <section className="bg-white border border-bourbon-deep/10 overflow-hidden">
        {rows.length === 0 ? (
          <p className="px-5 py-12 text-bourbon-stone text-sm text-center">
            Nobody has opened the app yet. An install appears here the first
            time it is opened from a home screen.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-bourbon-deep/10 text-left">
                  {["Person", "Device", "Installed", "Last opened", "Orders"].map((h) => (
                    <th
                      key={h}
                      className={`px-5 py-3 text-[10px] tracking-widest uppercase text-bourbon-stone font-semibold ${
                        h === "Orders" ? "text-right" : ""
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const where = place(r);
                  const orderCount = r.email ? (orders.get(r.email) ?? 0) : 0;
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-bourbon-deep/5 hover:bg-bourbon-cream/40 transition-colors align-top"
                    >
                      <td className="px-5 py-3">
                        {r.email ? (
                          <>
                            <p className="text-bourbon-deep font-medium">
                              {r.name ?? r.email}
                            </p>
                            {r.name && (
                              <p className="text-bourbon-stone text-xs">{r.email}</p>
                            )}
                          </>
                        ) : (
                          <p className="text-bourbon-stone italic">Not signed in yet</p>
                        )}
                        <p className="text-bourbon-stone text-xs mt-0.5">
                          {where}
                          {r.visitorId && (
                            <>
                              {where && " · "}
                              <Link
                                href={`/admin/analytics/visitors/${r.visitorId}`}
                                className="text-bourbon-deep/70 underline underline-offset-2 hover:text-bourbon-gold"
                                title="What this device has looked at"
                              >
                                {visitorLabel(r.visitorId)}
                              </Link>
                            </>
                          )}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-bourbon-deep">{r.platform}</td>
                      <td className="px-5 py-3 text-bourbon-stone text-xs whitespace-nowrap">
                        {formatDate(r.installedAt)}
                      </td>
                      <td className="px-5 py-3 text-bourbon-stone text-xs whitespace-nowrap">
                        {formatDate(r.lastOpenedAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {orderCount > 0 && r.email ? (
                          <Link
                            href={`/admin/orders?q=${encodeURIComponent(r.email)}`}
                            className="text-bourbon-deep font-medium hover:text-bourbon-gold"
                          >
                            {orderCount}
                          </Link>
                        ) : (
                          <span className="text-bourbon-stone">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-bourbon-stone text-xs mt-4 max-w-2xl leading-relaxed">
        {total > SHOWN && `Showing the newest ${SHOWN} of ${total}. `}
        An iPhone&apos;s installed app keeps its own sign-in, separate from
        Safari, so a new iPhone install shows as not signed in until that
        person signs in, orders or joins the newsletter inside the app. Installs
        from before this list existed appear the next time they are opened.
      </p>
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="bg-white border border-bourbon-deep/10 p-4 sm:p-5">
      <p className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-1.5">
        {label}
      </p>
      <p className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl font-bold text-bourbon-deep leading-none">
        {value.toLocaleString("en-US")}
      </p>
      {sub && <p className="text-bourbon-stone text-xs mt-2">{sub}</p>}
    </div>
  );
}
