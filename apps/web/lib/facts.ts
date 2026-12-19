/** Checked facts about coffee and love. Sources are in docs/15-coffee-facts.md: add one there with every new fact. */
export const FACTS = {
  plug: "Actor Riz Ahmed met his wife, novelist Fatima Farheen Mirza, in a New York café. They both wanted the same laptop plug.",
  suspended: "In Naples you can pay for a second coffee and leave it for a stranger. It's called a caffè sospeso, a suspended coffee.",
  pair: "Most coffee cherries hold two beans that grow pressed together. One that grows alone is called a peaberry.",
  salt: "In Turkey, a bride-to-be may put salt in her suitor's coffee. If he drinks it without complaint, it's a good sign.",
  bouquet: "Legend says Brazil's first coffee seeds arrived in 1727, hidden in a bouquet from an admirer.",
  petition: "A London pamphlet of 1674 claimed that wives wanted coffee banned, because their husbands never left the coffeehouse.",
  blessing: "An Ethiopian coffee ceremony has three rounds. The last is called baraka, a blessing, so it's worth staying.",
  bach: "Bach wrote a comic cantata about a woman who'll only marry a man who lets her drink coffee.",
  poets: "Faiz and Manto were regulars at Lahore's Pak Tea House. Good company matters more than what's in the cup.",
} as const;
export type Fact = keyof typeof FACTS;
