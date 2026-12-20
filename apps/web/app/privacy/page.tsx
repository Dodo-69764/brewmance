import { Legal } from "@/components/legal";

export default function Privacy() {
  return (
    <Legal title="Privacy" sections={[
      ["Your city, not your location", "We use your location once to check your city. We keep only the city name and never save your coordinates."],
      ["Your selfie isn't stored", "We compare your live selfie with your photos, keep the result and discard the image."],
      ["Your photos", "Your photos are private. Only you and the people you're matched with can see them. We store a numeric face signature from each photo to check your selfie against."],
      ["Your connection points", "Your height, education, work, religion, languages and relationship goal are used only to find matches. We never send them to an AI model. You can choose not to share your religion."],
      ["Your answers", "We send your answers to an AI model hosted by Groq to write your vibe profile. If it's busy, we use Google's Gemma model instead. We don't send your name, email or photos. Your match can read your vibe profile, but not your answers. The political topic is optional, and we never send it to an AI model."],
      ["Your chats", "Chats are text only, and only you and your match can read them. When a match ends, the chat closes for both of you. We keep the messages for 60 days after that, so we can act on reports, then delete them. A reported chat is kept until the report is closed."],
      ["Deleting your profile", "You can delete your profile at any time from the bottom of your profile page. It removes your account, photos, answers, vibe profile, matches and chats for good."],
      ["Your date of birth", "Other people see your age, never your date of birth."],
    ]} />
  );
}
