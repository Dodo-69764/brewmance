import { z } from "zod";

type Options = readonly (readonly [id: string, label: string])[];
const ids = <T extends Options>(o: T) => o.map(([id]) => id) as [T[number][0], ...T[number][0][]];

/** Lowest to highest. The same order is in meets_must_haves() in the database. */
export const EDUCATION = [
  ["school", "School"], ["intermediate", "Intermediate or A levels"], ["bachelors", "Bachelor's degree"],
  ["masters", "Master's degree"], ["doctorate", "Doctorate"],
] as const;
export const RELIGIONS = [
  ["islam", "Islam"], ["christianity", "Christianity"], ["hinduism", "Hinduism"], ["sikhism", "Sikhism"],
  ["zoroastrianism", "Zoroastrianism"], ["buddhism", "Buddhism"], ["other", "Another religion"],
  ["none", "Not religious"], ["unsaid", "Prefer not to say"],
] as const;
export const LANGUAGES = [
  ["urdu", "Urdu"], ["english", "English"], ["punjabi", "Punjabi"], ["sindhi", "Sindhi"], ["pashto", "Pashto"],
  ["balochi", "Balochi"], ["saraiki", "Saraiki"], ["kashmiri", "Kashmiri"], ["hindko", "Hindko"], ["brahui", "Brahui"],
] as const;
export const GOALS = [
  ["marriage", "Marriage"], ["serious", "A serious relationship"], ["getting_to_know", "Getting to know people"], ["unsure", "Not sure yet"],
] as const;
/** Age range and city aren't here: they always apply to every match. */
export const MUST_HAVES = ["height", "education", "religion", "languages", "goal"] as const;
export type MustHave = (typeof MUST_HAVES)[number];

export const labelOf = (options: Options, id: string) => options.find(([o]) => o === id)?.[1] ?? id;
/** "Same religion" means nothing for these answers. */
export const canRequireReligion = (religion?: string) => !!religion && !["other", "unsaid"].includes(religion);

/** 4′6″ to 6′11″, saved in centimetres. */
export const HEIGHTS = Array.from({ length: 30 }, (_, i) => {
  const inches = 54 + i;
  const cm = Math.round(inches * 2.54);
  return [cm, `${Math.floor(inches / 12)}′${inches % 12}″ (${cm} cm)`] as const;
});
export const heightLabel = (cm: number) => HEIGHTS.find(([h]) => h === cm)?.[1] ?? `${cm} cm`;

const height = z.coerce.number("Choose a height").int().min(120, "Choose a height").max(230);

export const detailsSchema = z
  .object({
    height_cm: height,
    education: z.enum(ids(EDUCATION), "Choose one"),
    occupation: z.string().trim().min(2, "Tell us what you do").max(60, "Keep it under 60 characters"),
    religion: z.enum(ids(RELIGIONS), "Choose one"),
    languages: z.array(z.enum(ids(LANGUAGES))).min(1, "Choose at least one").transform((l) => [...new Set(l)].sort()),
    goal: z.enum(ids(GOALS), "Choose one"),
    must_haves: z.array(z.enum(MUST_HAVES)).transform((m) => [...new Set(m)].sort()),
    pref_height_min: height.nullish(),
    pref_height_max: height.nullish(),
  })
  .transform((d) => {
    const must_haves = d.must_haves.filter((m) => m !== "religion" || canRequireReligion(d.religion));
    const tall = must_haves.includes("height");
    return { ...d, must_haves, pref_height_min: tall ? (d.pref_height_min ?? null) : null, pref_height_max: tall ? (d.pref_height_max ?? null) : null };
  })
  .refine((d) => !d.must_haves.includes("height") || (d.pref_height_min && d.pref_height_max && d.pref_height_min <= d.pref_height_max), {
    path: ["pref_height_max"],
    message: "Choose a range, shortest first",
  });
export type Details = z.infer<typeof detailsSchema>;
