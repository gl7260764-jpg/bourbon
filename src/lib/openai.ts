/**
 * OpenAI, called over plain HTTP.
 *
 * Two admin features use it, both through one Responses API call that returns
 * JSON matching a schema: the campaign writer and the trending-bottles
 * research. One fetch did not justify the SDK as a dependency.
 *
 * Server-only: reads OPENAI_API_KEY. Nothing here ever sees customer data —
 * callers send product facts and public market questions, never an email
 * address or an order's contact details.
 */

const ENDPOINT = "https://api.openai.com/v1/responses";

/** Overridable with OPENAI_MODEL, e.g. to drop to a cheaper model. */
export const DEFAULT_OPENAI_MODEL = "gpt-5.5";

export function openaiConfig(): { ready: boolean; model: string } {
  return {
    ready: Boolean(process.env.OPENAI_API_KEY?.trim()),
    model: process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
  };
}

/** A failure worded for the operator. `status` is what the API route answers with. */
export class OpenAIError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

export interface WebSource {
  url: string;
  title: string;
}

/**
 * The same page reached with different tracking parameters or a trailing
 * slash is one source. Used to check a URL the model cites against the pages
 * it actually opened.
 */
export function sourceKey(url: string): string {
  try {
    const u = new URL(url);
    for (const p of [...u.searchParams.keys()]) {
      if (p.startsWith("utm_")) u.searchParams.delete(p);
    }
    u.hash = "";
    return `${u.host.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}${u.search}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

type OutputItem =
  | {
      type: "message";
      content: Array<
        | { type: "output_text"; text: string; annotations?: Array<{ type: string; url?: string; title?: string }> }
        | { type: "refusal"; refusal: string }
      >;
    }
  | { type: "web_search_call"; action?: { sources?: Array<{ url?: string }> } }
  | { type: string };

interface ResponsesReply {
  status?: string;
  incomplete_details?: { reason?: string } | null;
  error?: { message?: string; code?: string } | null;
  output?: OutputItem[];
}

/**
 * One call, one JSON object back, validated against `schema` by OpenAI's
 * strict structured output.
 *
 * With `webSearch`, the model may search and open pages first; `sources` then
 * lists every page it consulted, which is what lets a caller drop any URL the
 * model names but never actually visited.
 */
export async function structuredResponse<T>(opts: {
  instructions: string;
  input: string;
  schemaName: string;
  schema: Record<string, unknown>;
  webSearch?: boolean;
  effort?: "low" | "medium" | "high";
  timeoutMs: number;
}): Promise<{ data: T; sources: WebSource[]; model: string }> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    throw new OpenAIError("OpenAI isn't connected. Add OPENAI_API_KEY to the server's environment.", 503);
  }
  const { model } = openaiConfig();
  /* Only reasoning models take an effort setting; anything else rejects the
     parameter outright. */
  const reasons = /^(gpt-5|o\d)/.test(model);

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        instructions: opts.instructions,
        input: opts.input,
        store: false,
        ...(reasons ? { reasoning: { effort: opts.effort ?? "low" } } : {}),
        ...(opts.webSearch
          ? { tools: [{ type: "web_search" }], include: ["web_search_call.action.sources"] }
          : {}),
        text: {
          format: { type: "json_schema", name: opts.schemaName, schema: opts.schema, strict: true },
        },
      }),
      signal: AbortSignal.timeout(opts.timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new OpenAIError("OpenAI took too long to answer. Try again.", 504);
    }
    throw new OpenAIError("Couldn't reach OpenAI. Try again in a moment.", 502);
  }

  const reply = (await res.json().catch(() => ({}))) as ResponsesReply;

  if (!res.ok) {
    const code = reply.error?.code ?? "";
    console.error(`[openai] ${res.status} ${code}: ${reply.error?.message ?? "no message"}`);
    if (res.status === 401) throw new OpenAIError("OpenAI rejected the API key. Check OPENAI_API_KEY.", 502);
    if (code === "insufficient_quota") {
      throw new OpenAIError("The OpenAI account is out of credit. Top it up at platform.openai.com.", 502);
    }
    if (res.status === 429) throw new OpenAIError("OpenAI is busy right now. Wait a minute and try again.", 503);
    if (code === "model_not_found") {
      throw new OpenAIError(`This OpenAI key can't use the model "${model}". Set OPENAI_MODEL to one it can.`, 502);
    }
    throw new OpenAIError(`OpenAI returned an error (${res.status}). Try again.`, 502);
  }

  if (reply.status && reply.status !== "completed") {
    console.error(`[openai] response ${reply.status}: ${reply.incomplete_details?.reason ?? "unknown"}`);
    throw new OpenAIError("OpenAI stopped before it finished. Try again.", 502);
  }

  let text = "";
  const sources = new Map<string, WebSource>();
  const remember = (url: string | undefined, title = "") => {
    if (!url || !/^https?:\/\//.test(url)) return;
    const k = sourceKey(url);
    const prev = sources.get(k);
    if (!prev || (!prev.title && title)) sources.set(k, { url, title: title || prev?.title || "" });
  };

  for (const item of reply.output ?? []) {
    if (item.type === "web_search_call" && "action" in item) {
      for (const s of item.action?.sources ?? []) remember(s.url);
    }
    if (item.type === "message" && "content" in item) {
      for (const part of item.content) {
        if (part.type === "refusal") {
          throw new OpenAIError("OpenAI declined this request. Try again, or rephrase it.", 502);
        }
        text += part.text;
        for (const a of part.annotations ?? []) {
          if (a.type === "url_citation") remember(a.url, a.title);
        }
      }
    }
  }

  try {
    return { data: JSON.parse(text) as T, sources: [...sources.values()], model };
  } catch {
    console.error(`[openai] unparseable output: ${text.slice(0, 300)}`);
    throw new OpenAIError("OpenAI sent back something unreadable. Try again.", 502);
  }
}
