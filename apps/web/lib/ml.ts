import "server-only";
import { z } from "zod";

/** The ML service is asleep, loading or unreachable. Safe to retry. */
export class MlUnavailable extends Error {}
/** The service refused this input; the message can be shown to the user. */
export class MlRejected extends Error {}

const faceEmbed = z.object({
  face_found: z.boolean(),
  faces_count: z.number(),
  embedding: z.array(z.number()).length(512).nullable(),
  det_score: z.number().nullable(),
  model: z.string(),
});
const verify = z.object({
  similarities: z.record(z.string(), z.number()),
  matched_count: z.number(),
  est_age: z.number().nullable(),
  est_gender: z.enum(["male", "female"]).nullable(),
  faces_count: z.number(),
  model: z.string(),
});

const textEmbed = z.object({
  embeddings: z.array(z.array(z.number()).length(768)).length(1),
  model: z.string(),
});

async function call<T>(path: string, schema: z.ZodType<T>, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(process.env.ML_SERVICE_URL + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Service-Key": process.env.ML_SERVICE_KEY! },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    });
  } catch (e) {
    throw new MlUnavailable(String(e));
  }
  if (res.status === 422) {
    const detail = (await res.json().catch(() => null))?.detail;
    throw new MlRejected(typeof detail === "string" ? detail : "Could not read the image");
  }
  if (!res.ok) throw new MlUnavailable(`${path} returned HTTP ${res.status}`);
  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new MlUnavailable(`${path} returned an unexpected response`);
  return parsed.data;
}

export const embedFace = (image_url: string) => call("/v1/faces/embed", faceEmbed, { image_url });

export async function embedText(text: string) {
  const { embeddings, model } = await call("/v1/text/embed", textEmbed, { texts: [text] });
  return { embedding: embeddings[0], model };
}

export const verifySelfie = (body: {
  selfie_b64: string;
  photos: { photo_id: string; embedding: number[] }[];
  claimed_age: number;
  claimed_gender: "male" | "female";
  threshold: number;
}) => call("/v1/verify", verify, body);

export async function mlHealth(): Promise<boolean> {
  try {
    const res = await fetch(process.env.ML_SERVICE_URL + "/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    return res.ok && (await res.json()).status?.faces === "ready";
  } catch {
    return false;
  }
}
