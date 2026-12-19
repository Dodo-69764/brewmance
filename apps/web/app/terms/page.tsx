import { Legal } from "@/components/legal";

export default function Terms() {
  return (
    <Legal title="Terms" sections={[
      ["18 and over only", "You must be 18 or older. We check your date of birth and estimate your age from a live selfie. If we can't confirm you're an adult, you can't be matched."],
      ["Be yourself", "Use your own photos and real details. Your date of birth, gender, who you're looking for and city can't be changed after sign-up."],
      ["Respect people", "Harassment, hate and threats aren't allowed. Meet in the partner café you booked, and leave if you feel unsafe."],
      ["Payments", "Payments are only simulated during the competition. Nothing is charged."],
      ["Demo profiles", "Some profiles are made by our team to show how the app works. They're always labelled."],
    ]} />
  );
}
