"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { extractIp } from "@/lib/geo";
import { createBlock, removeBlocksFor, subscriberSeed } from "@/lib/blocking";

export async function toggleSubscriberStatus(id: string) {
  const current = await prisma.subscriber.findUnique({ where: { id } });
  if (!current) return;

  await prisma.subscriber.update({
    where: { id },
    data: {
      status:
        current.status === "SUBSCRIBED" ? "UNSUBSCRIBED" : "SUBSCRIBED",
    },
  });

  revalidatePath("/admin/subscribers");
}

export async function deleteSubscriber(id: string) {
  await prisma.subscriber.delete({ where: { id } });
  revalidatePath("/admin/subscribers");
}

/* Blocking shuts the person out of the whole storefront, not just the list:
   see lib/blocking. Server actions read the operator's IP from the request
   headers, so they cannot block themselves by IP. */
export async function blockSubscriber(id: string) {
  const seed = await subscriberSeed(id);
  if (!seed) return;
  await createBlock(seed, "subscribers", extractIp(await headers()));
  revalidatePath("/admin/subscribers");
  revalidatePath("/admin/blocked");
}

export async function unblockSubscriber(id: string) {
  const seed = await subscriberSeed(id);
  if (!seed) return;
  await removeBlocksFor(seed);
  revalidatePath("/admin/subscribers");
  revalidatePath("/admin/blocked");
}
