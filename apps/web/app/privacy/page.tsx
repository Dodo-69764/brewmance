import { Legal } from "@/components/legal";

export default function Privacy() {
  return (
    <Legal title="Privacy" sections={[
      ["Your city, not your location", "We use your location once to check your city. We keep only the city name and never save your coordinates."],
      ["Your selfie isn't stored", "We compare your live selfie with your photos, keep the result and discard the image."],
      ["Your photos", "Your photos are private. Only you and the people you're matched with can see them. We store a numeric face signature from each photo to check your selfie against."],
      ["Your answers", "We send your answers to Google's Gemma model to write your vibe profile. We don't send your name, email or photos. Your match can read your vibe profile."],
      ["Your date of birth", "Other people see your age, never your date of birth."],
    ]} />
  );
}
