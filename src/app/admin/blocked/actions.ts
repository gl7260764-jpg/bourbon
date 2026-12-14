"use server";

import { revalidatePath } from "next/cache";
import { removeBlock } from "@/lib/blocking";

export async function unblock(id: string) {
  await removeBlock(id);
  revalidatePath("/admin/blocked");
  revalidatePath("/admin/subscribers");
}
