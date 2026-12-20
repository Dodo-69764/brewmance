import { z } from "zod";

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 6;

/** Whole years between a YYYY-MM-DD birth date and today in Pakistan (UTC+5, no daylight saving), like the database's age_years(). */
export function ageFromDob(dob: string, at = new Date()) {
  const now = new Date(at.getTime() + 5 * 3600_000);
  const [y, m, d] = dob.split("-").map(Number);
  const hadBirthday =
    now.getUTCMonth() + 1 > m || (now.getUTCMonth() + 1 === m && now.getUTCDate() >= d);
  return now.getUTCFullYear() - y - (hadBirthday ? 0 : 1);
}

export const basicsSchema = z
  .object({
    display_name: z.string().trim().min(2, "Enter your name").max(40, "Name is too long"),
    claimed_dob: z.iso
      .date("Enter your date of birth")
      .refine((d) => ageFromDob(d) >= 18, "Brewmance is for people aged 18 and over")
      .refine((d) => ageFromDob(d) <= 99, "Check your date of birth"),
    gender: z.enum(["male", "female"], "Choose one"),
    seeking: z.enum(["male", "female"], "Choose one"),
    pref_age_min: z.coerce.number("Enter an age").int().min(18, "Minimum age is 18").max(99),
    pref_age_max: z.coerce.number("Enter an age").int().min(18, "Minimum age is 18").max(99, "Maximum age is 99"),
    city_id: z.coerce.number("Choose your city").int().positive("Choose your city"),
  })
  .refine((b) => b.pref_age_min <= b.pref_age_max, {
    path: ["pref_age_max"],
    message: "Must be at least the minimum age",
  });

export type Basics = z.infer<typeof basicsSchema>;
