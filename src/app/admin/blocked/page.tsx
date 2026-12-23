import { prisma } from "@/lib/prisma";
import { visitorLabel } from "@/lib/visitor";
import { unblock } from "./actions";

export const metadata = { title: "Blocked | Admin" };
export const dynamic = "force-dynamic";

const SOURCE_LABEL: Record<string, string> = {
  chat: "Storefront chat",
  subscribers: "Subscribers",
};

function formatDate(date: Date) {
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Everyone shut out of the storefront, and the way to let them back in.
 * Blocks are made from a chat thread or a subscriber row; this page only
 * lists and lifts them.
 */
export default async function AdminBlockedPage() {
  const blocks = await prisma.block.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <>
      <div className="mb-8">
        <p className="text-bourbon-gold text-xs tracking-[0.3em] uppercase mb-2">Access</p>
        <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-4xl font-bold text-bourbon-deep">
          Blocked
        </h1>
        <p className="text-bourbon-stone text-sm mt-2 max-w-2xl">
          A blocked person sees a &ldquo;not available&rdquo; page instead of the store, from any
          device, IP address or email listed here. Block someone from their chat or from the
          subscribers list. Their chat, orders, sign-in and newsletter sign-up stop at once; the
          rest of the site closes to them within half an hour.
        </p>
      </div>

      <section className="bg-white border border-bourbon-deep/10 overflow-hidden">
        {blocks.length === 0 ? (
          <p className="px-5 py-12 text-bourbon-stone text-sm text-center">Nobody is blocked.</p>
        ) : (
          <ul className="divide-y divide-bourbon-deep/5">
            {blocks.map((b) => (
              <li key={b.id} className="px-5 py-4 flex flex-wrap items-start gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-bourbon-deep [overflow-wrap:anywhere]">{b.label}</p>
                  <p className="text-xs text-bourbon-stone mt-0.5">
                    From {SOURCE_LABEL[b.source] ?? b.source} · {formatDate(b.createdAt)}
                  </p>
                  <dl className="mt-3 grid gap-1.5 text-xs sm:grid-cols-[6rem_1fr]">
                    <dt className="text-bourbon-stone">Emails</dt>
                    <dd className="text-bourbon-deep [overflow-wrap:anywhere]">
                      {b.emails.length ? b.emails.join(", ") : "—"}
                    </dd>
                    <dt className="text-bourbon-stone">Devices</dt>
                    <dd className="text-bourbon-deep">
                      {b.visitorIds.length ? b.visitorIds.map(visitorLabel).join(", ") : "—"}
                    </dd>
                    <dt className="text-bourbon-stone">IP addresses</dt>
                    <dd className="text-bourbon-deep font-mono [overflow-wrap:anywhere]">
                      {b.ips.length ? b.ips.join(", ") : "—"}
                    </dd>
                  </dl>
                </div>
                <form action={unblock.bind(null, b.id)}>
                  <button
                    type="submit"
                    className="px-4 py-2 border border-bourbon-deep/20 text-bourbon-deep text-[10px] tracking-widest uppercase font-semibold hover:bg-bourbon-deep hover:text-bourbon-cream transition-colors cursor-pointer"
                  >
                    Unblock
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
