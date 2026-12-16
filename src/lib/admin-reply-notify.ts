import { customerChannel, publishChatMessage } from "@/lib/realtime";
import { sendToCustomer } from "@/lib/push";
import { messagePreview } from "@/lib/chat-files";
import type { ChatMessageView } from "@/lib/order-chat";

/**
 * Tell a signed-in customer that the operator just wrote to them: the live
 * update for an open chat, and a push for a closed one.
 *
 * Used by every route that posts an operator message from the inbox, so a
 * reply, a file and a payment guide all reach the customer the same way.
 * Neither step may fail the send — the message is already written and the
 * customer's chat polls regardless.
 */
export async function notifyCustomerOfReply(
  customerId: string,
  created: ChatMessageView,
  opts: {
    title?: string;
    /** Overrides the preview built from the message. */
    body?: string;
    mediaMimeType?: string | null;
    mediaFileName?: string | null;
  } = {},
): Promise<void> {
  const line =
    opts.body ??
    messagePreview({
      ...created,
      mediaMimeType: opts.mediaMimeType,
      mediaFileName: opts.mediaFileName,
    });
  const preview = line.length > 90 ? `${line.slice(0, 90)}…` : line;
  try {
    await publishChatMessage(customerChannel(customerId), created);
  } catch (err) {
    console.error("[admin chat] realtime publish failed:", err);
  }
  try {
    await sendToCustomer(customerId, {
      title: opts.title ?? "Bourbon & Oak replied",
      body: preview,
      url: "/account?chat=1",
      tag: `customer-${customerId}-chat`,
    });
  } catch (err) {
    console.error("[admin chat] push failed:", err);
  }
}
