// Builds scripts/demo/pool.json: 152 extra demo profiles, so every tester finds someone.
// Every gender × city pair gets 19 people, spread so each hard filter (age range, height,
// education, religion, languages, goal) always leaves at least 2 for anyone who sets it.
// About a third are "twins" of another demo profile: a similar name and a similar personality,
// so a tester who suits one of them still finds a match while the other is taken.
//
// Deterministic: the same seed writes the same file. Checks its own coverage and stops if any rule fails.
// Usage: node scripts/demo/build_pool.mjs        (then load with seed_demo.mjs --apply)
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = new URL("./", import.meta.url);
const qdir = fileURLToPath(new URL("../../supabase/questions/", import.meta.url));

// ---------------------------------------------------------------- a seeded random
let state = 20261220;
const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const one = (arr) => arr[Math.floor(rand() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const some = (arr, n) => shuffle(arr).slice(0, n);

// ---------------------------------------------------------------- the question cards (same ids as load_questions.mjs)
const id = (text) => createHash("sha1").update(text).digest("hex").slice(0, 8);
function sections(file) {
  const out = { "": [] };
  let now = "";
  for (const raw of readFileSync(qdir + file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const head = line.match(/^\[(.+)\]$/);
    if (head) out[(now = head[1])] = [];
    else out[now].push(line);
  }
  return out;
}
const ITEMS = sections("items.txt")[""].map((l) => l.split("|")[0].trim());
const SCENES = sections("scenes.txt")[""].map(id);
const FLAGS = Object.fromEntries(Object.entries(sections("flags.txt")).filter(([t]) => t).map(([t, lines]) => [t, lines.map(id)]));

// ---------------------------------------------------------------- who they are
/** Each archetype: what they pack, their likely types, dates, love coins, flag traits they value (+) or push away (-), jobs. */
const ARCHETYPES = {
  adventurer: { items: ["map", "compass", "binoculars", "torch", "swiss_knife", "sunglasses", "camera", "snacks"], types: ["ESTP", "ENTP", "ISTP", "ESFP"], dates: ["drive", "boat", "stars"], coins: ["adventure", "surprise", "time"], plus: ["spontaneity", "curiosity", "independence"], minus: ["tidiness", "planning"], jobs: ["Mountain guide", "Geologist", "Field engineer", "Travel vlogger", "Wildlife photographer"] },
  reader: { items: ["novel", "journal", "pillow", "candle", "tea_set", "chai_flask", "headphones", "notebook"], types: ["INFJ", "INTJ", "INFP", "ISFJ"], dates: ["movie", "cooking", "sunset"], coins: ["time", "space", "words"], plus: ["attentiveness", "honesty", "curiosity"], minus: ["social_battery_size", "spontaneity"], jobs: ["Librarian", "Editor", "Lecturer in literature", "Translator", "Content writer"] },
  host: { items: ["snacks", "tea_set", "chai_flask", "cards", "speaker", "dice", "chocolate", "perfume"], types: ["ESFJ", "ENFJ", "ESFP", "ESTJ"], dates: ["street_food", "cooking", "movie"], coins: ["acts", "time", "family"], plus: ["social_battery_size", "generosity", "warmth"], minus: ["independence", "recharge_style"], jobs: ["Event planner", "Restaurant manager", "Home baker", "Hotel manager", "HR officer"] },
  artist: { items: ["sketchbook", "camera", "postcards", "notebook", "plant", "headphones", "candle", "journal"], types: ["INFP", "ISFP", "ENFP", "INFJ"], dates: ["sunset", "beach", "stars"], coins: ["words", "surprise", "gifts"], plus: ["practical_vs_dreamer", "curiosity", "warmth"], minus: ["money", "ambition"], jobs: ["Illustrator", "Graphic designer", "Truck art painter", "Ceramicist", "Animator"] },
  planner: { items: ["notebook", "alarm_clock", "powerbank", "first_aid", "umbrella", "laptop", "swiss_knife", "torch"], types: ["ISTJ", "ESTJ", "INTJ", "ISFJ"], dates: ["cooking", "movie", "drive"], coins: ["acts", "goals", "family"], plus: ["planning", "tidiness", "honesty"], minus: ["spontaneity", "practical_vs_dreamer"], jobs: ["Chartered accountant", "Project manager", "Pharmacist", "Banker", "Civil engineer"] },
  techie: { items: ["laptop", "headphones", "powerbank", "notebook", "torch", "dice", "binoculars", "chai_flask"], types: ["INTP", "INTJ", "ISTP", "ENTP"], dates: ["stars", "movie", "drive"], coins: ["space", "goals", "words"], plus: ["logic_vs_feeling", "curiosity", "independence"], minus: ["social_battery_size", "family_ties"], jobs: ["Software engineer", "Data scientist", "Game developer", "Cybersecurity analyst", "Robotics engineer"] },
  sporty: { items: ["football", "cricket_bat", "snacks", "speaker", "sunglasses", "first_aid", "powerbank", "map"], types: ["ESTP", "ESFP", "ESTJ", "ISTP"], dates: ["beach", "drive", "street_food"], coins: ["adventure", "touch", "time"], plus: ["ambition", "humour", "spontaneity"], minus: ["recharge_style", "practical_vs_dreamer"], jobs: ["Fitness coach", "Physiotherapist", "Sports journalist", "Cricket coach", "PE teacher"] },
  family: { items: ["tea_set", "first_aid", "chai_flask", "chocolate", "umbrella", "perfume", "snacks", "pillow"], types: ["ISFJ", "ESFJ", "ISTJ", "ENFJ"], dates: ["cooking", "street_food", "movie"], coins: ["family", "acts", "goals"], plus: ["family_ties", "warmth", "generosity"], minus: ["independence", "spontaneity"], jobs: ["School teacher", "Nurse", "Family doctor", "Shop owner", "Dentist"] },
  musician: { items: ["guitar", "speaker", "headphones", "notebook", "postcards", "candle", "sunglasses", "journal"], types: ["ENFP", "ISFP", "INFP", "ESFP"], dates: ["sunset", "drive", "stars"], coins: ["words", "touch", "surprise"], plus: ["humour", "communication", "practical_vs_dreamer"], minus: ["planning", "money"], jobs: ["Session musician", "Music teacher", "Sound engineer", "Radio host", "Qawwali student"] },
  traveller: { items: ["map", "camera", "postcards", "sunglasses", "powerbank", "compass", "journal", "snacks"], types: ["ENTP", "ENFP", "ESTP", "INFP"], dates: ["boat", "beach", "drive"], coins: ["adventure", "surprise", "gifts"], plus: ["curiosity", "spontaneity", "communication"], minus: ["tidiness", "family_ties"], jobs: ["Tour operator", "Flight attendant", "Travel writer", "Hotel consultant", "Airline pilot"] },
  caregiver: { items: ["first_aid", "pillow", "chocolate", "umbrella", "tea_set", "novel", "candle", "chai_flask"], types: ["INFJ", "ISFJ", "ENFJ", "ESFJ"], dates: ["movie", "cooking", "sunset"], coins: ["acts", "words", "family"], plus: ["attentiveness", "warmth", "conflict_style"], minus: ["ambition", "money"], jobs: ["Psychologist", "Social worker", "Paediatric nurse", "Speech therapist", "Vet"] },
  founder: { items: ["laptop", "notebook", "perfume", "powerbank", "alarm_clock", "speaker", "sunglasses", "camera"], types: ["ENTJ", "ESTJ", "ENTP", "INTJ"], dates: ["drive", "boat", "street_food"], coins: ["goals", "time", "gifts"], plus: ["ambition", "money", "planning"], minus: ["recharge_style", "practical_vs_dreamer"], jobs: ["Startup founder", "Marketing lead", "Real estate agent", "Textile exporter", "Management consultant"] },
};
const STUDENTS = ["A-level student", "University student", "Medical student", "Engineering student", "Art school student", "Student and part-time tutor"];
const KINDS = ["words", "surprise", "acts", "gifts", "time", "touch", "adventure", "family", "goals", "space"];

// [ask index, text]: each text answers that exact ask in the topics tab.
const MOVIES = [
  [0, "Zindagi Na Milegi Dobara. Every time I watch it I want to quit my job and learn to dive."], [0, "The Dark Knight. Every scene is a debate about doing the right thing."], [0, "Spirited Away. There's a new detail every time, and the soot sprites never get old."],
  [0, "Lord of the Rings. Friendship, second breakfasts, and walking very far for a good reason."], [0, "Parasite. A house, a basement, and the whole class system in one movie."], [0, "Interstellar. The docking scene with that organ music lives in my head rent free."],
  [1, "Ratatouille. Anyone can cook, and I'm still working on it."], [1, "Up. I'm the kid with the badges and the old man with the balloons."], [1, "The Secret Life of Walter Mitty. Daydreaming until you finally go."],
  [1, "Little Women. Four sisters, too many opinions, and a lot of love."], [1, "Paddington 2. Be kind and polite and the world will be right."], [1, "Kung Fu Panda. Snacks first, destiny later."],
  [2, "The Lion King. I knew every song and cried every time."], [2, "Home Alone. I planned traps for burglars who never came."], [2, "Jumanji, the old one. I still don't trust board games."],
  [2, "Toy Story 2. Jessie's song wrecked me at twelve and it still does."], [2, "Spy Kids. I wanted the gadgets and I still do."], [2, "Harry Potter and the Prisoner of Azkaban. Best one, no debate."],
  [3, "Titanic. There was room on that door."], [3, "La La Land. Let them have the happy version just once."], [3, "Avengers Endgame. Natasha deserved better."],
  [3, "Game of Thrones, the show. The last season needed three more years."], [3, "Waar. I wanted one more round of that final fight."], [3, "Inception. I need the top to fall. Just tell me."],
  [4, "Coco. I went for the music and came out calling my grandmother."], [4, "Taare Zameen Par. That art teacher made me rethink every school I've seen."], [4, "Inside Out. Sadness was the hero and nobody warned me."],
  [4, "Marley and Me. I knew how it ends and it still flattened me."], [4, "Bol. I went in expecting a drama and left with a headache from crying."], [4, "Wall-E. A robot holding hands. That's all it took."],
  [5, "Mamma Mia. I'll sing every word and I'm not sorry."], [5, "Three Idiots. All is well, every single time."], [5, "Mission Impossible Fallout. The helicopter chase alone is worth it."],
  [5, "Spider-Man Into the Spider-Verse. The art style is a feast."], [5, "Jawani Phir Nahi Ani. Silly, loud and exactly what a Friday needs."], [5, "The Grand Budapest Hotel. Pastel colours and perfect timing."],
  [8, "Uncle Iroh from Avatar. He'd make the tea and the advice would be free."], [8, "Samwise Gamgee. He'd carry the chai and the conversation."], [8, "Hermione. I'd ask her how she found time for all those classes."],
  [8, "Mr Darcy. I'd tell him to just say what he means."], [8, "Professor Dumbledore. One cup, a hundred questions."], [8, "Paddington. Marmalade sandwiches with the chai, obviously."],
  [10, "\"I'll be back.\" I say it every time I leave a room."], [10, "\"Kitne aadmi the?\" It fits more situations than you'd think."], [10, "\"Just keep swimming.\" It's my plan for most Mondays."],
  [10, "\"Why so serious?\" I use it at the worst possible moments."], [10, "\"Mogambo khush hua.\" When the chai is exactly right."], [10, "\"To infinity and beyond.\" Every road trip, at least once."],
  [11, "Rockstar. Nadaan Parinde still gets me every time."], [11, "Guardians of the Galaxy. Awesome Mix Vol. 1 is my driving playlist."], [11, "Interstellar. Hans Zimmer's organ is my focus music."],
  [11, "Coke Studio isn't a movie, but Pasoori deserves a film."], [11, "The Greatest Showman. I've belted This Is Me in the car."], [11, "Dilwale Dulhania Le Jayenge. Tujhe Dekha To on repeat."],
  [7, "Avatar, the blue one. Beautiful, and I forgot it the next day."], [7, "Twilight. I'm on team neither."], [7, "Fast and Furious. Family is great, but physics also exists."],
  [9, "Thanos. Bad plan, but he was right about the snacks running out."], [9, "Killmonger. His anger made sense, his methods did not."], [9, "Magneto. He'd seen enough to stop trusting people."],
];
const HOT = [
  [0, "Breakfast is the best meal and nobody can convince me otherwise."], [0, "Voice notes over two minutes should come with a summary."], [0, "Paper books beat e-readers, and the smell is part of it."],
  [0, "Window seats are the only seats."], [0, "Being on time means ten minutes early."], [0, "Sunday naps are a human right."],
  [1, "Nihari is a breakfast food, not a dinner."], [1, "Ketchup on biryani is not a crime, it's a choice."], [1, "Gol gappay need more imli, always."],
  [1, "Mangoes are better as a milkshake than sliced."], [1, "Haleem is better the next day."], [1, "Samosas with chutney are better than pakoras, and I'll argue it."],
  [2, "Karak, boiled until it's the colour of a brick."], [2, "Elaichi and a pinch of saunf, nothing else."], [2, "Milk first, then the leaves. Fight me."],
  [2, "Green tea with honey, and I know I'm alone on this one."], [2, "Doodh patti in a clay cup from a dhaba, nothing beats it."], [2, "Kashmiri chai, pink, with crushed pistachios."],
  [3, "Brunch. It's just a late breakfast that costs double."], [3, "Long weddings. Three days is a lot of days."], [3, "Escape rooms. I spend all day trying to escape things."],
  [3, "Reels with the same trending song. Please, a new one."], [3, "Overnight oats. Just make breakfast in the morning."], [3, "Matching outfits at mehndis."],
  [4, "Board games at family dinners. They fix everything."], [4, "Radio. Real people choosing songs is still magic."], [4, "Writing letters by hand. Someone should get one this year."],
  [4, "Karela. Cooked right, it's amazing."], [4, "Early mornings. The city is quiet and the chai is fresh."], [4, "Public libraries. Free books and air conditioning."],
  [5, "Every new café that's all neon signs and no coffee."], [5, "The mall on weekends. It's a car park with shops."], [5, "The famous food street that's mostly traffic."],
  [6, "The old book bazaar on Sundays."], [6, "That tiny dhaba next to the mechanic shop."], [6, "The botanical garden. Nobody goes, everyone should."],
  [7, "\"Literally\" when it isn't literal."], [7, "\"Vibes\" as a whole sentence."], [7, "\"Let's circle back.\" Just say no."],
  [8, "Winter. Chai, shawls and no sweating at the bus stop."], [8, "Monsoon. Pakoras and the smell of rain win."], [8, "Spring. Basant colours and perfect evenings."],
  [8, "Autumn. Leaves, light jackets and fewer mosquitoes."], [9, "Tikka with jalapeños. Pineapple is for dessert."], [9, "Just cheese. The classics are classics for a reason."],
  [9, "Pineapple, and I will not be taking questions."], [9, "Fajita chicken and extra olives."], [10, "How they treat waiters says it all."],
  [10, "Putting the trolley back at the supermarket."], [10, "Whether they reply to texts or just react with a thumbs up."], [10, "How they eat the last samosa: share it or ask first."],
  [11, "With potatoes. The aloo is the best part."], [11, "Without potatoes. It's biryani, not aloo pulao."], [11, "With potatoes, but only if they've soaked up the masala."],
  [11, "Without. Potatoes are taking up space for more rice."], [0, "Cats are better roommates than most people."], [0, "Every trip needs one day with no plans."],
  [4, "Cricket on the radio. Better than watching."], [6, "The beach at sunrise, before anyone else gets there."], [3, "Waking up at 5am to be productive."],
];
const POLITICAL = [
  [0, "Clean drinking water. It shouldn't be a luxury in any city."], [0, "Animal welfare. Strays deserve better than they get."], [0, "Mental health care that people can actually afford."],
  [1, "Make every new building plant trees around it."], [1, "Free public transport for students."], [1, "Fines for littering that are actually collected."],
  [2, "Footpaths. Let people walk."], [2, "Street lights on every road."], [2, "Rubbish collection that comes on time."],
  [3, "Public hospitals. Long queues shouldn't be normal."], [3, "Government schools, with real libraries."], [3, "Parks with shade and benches."],
  [7, "How to file taxes and read a contract."], [7, "First aid, in every school."], [7, "Cooking basics. Everyone should make one good meal."],
  [4, "How lonely older people are."], [4, "Road safety for people on bikes."], [4, "Air quality in winter."],
  [8, "Smog every November."], [8, "Flooded underpasses every monsoon."],
];

const NAMES = {
  islam: {
    female: ["Fatima", "Sana", "Maryam", "Areeba", "Laiba", "Hania", "Noor", "Amna", "Rabia", "Saba", "Komal", "Mehwish", "Sidra", "Aiman", "Maham", "Rida", "Anum", "Kinza", "Sadia", "Javeria", "Hafsa", "Momina", "Alishba", "Eman", "Bushra", "Nida", "Saima", "Tooba", "Shiza", "Minahil", "Ramsha", "Hareem", "Dua", "Iman", "Anaya", "Zoya", "Mariam", "Faiza", "Nimra", "Hoorain", "Samina", "Ghazala", "Uzma", "Shabana", "Farah", "Huma", "Rukhsana", "Nazia", "Shazia", "Ambreen"],
    male: ["Ali", "Ahmed", "Hassan", "Usama", "Fahad", "Saad", "Hamid", "Talha", "Zain", "Danish", "Shahzaib", "Asad", "Umer", "Faisal", "Kamran", "Rizwan", "Junaid", "Haris", "Arsalan", "Waqas", "Shoaib", "Adeel", "Moiz", "Sarmad", "Ibrahim", "Yasir", "Imran", "Salman", "Rehan", "Taimoor", "Arham", "Ayaan", "Mustafa", "Raza", "Zohaib", "Nabeel", "Owais", "Khurram", "Jawad", "Anas", "Farhan", "Tariq", "Naveed", "Abid", "Sohail", "Aamir", "Iftikhar", "Shahid", "Zubair", "Babar"],
  },
  christianity: { female: ["Sarah", "Maria", "Rebecca", "Natasha", "Sonia", "Esther", "Ruth", "Grace", "Shaista", "Naomi", "Elizabeth", "Anita"], male: ["Daniel", "Samuel", "Joseph", "Shamoon", "Emmanuel", "Peter", "Asher", "Javed", "Simon", "Arif", "David", "Robin"] },
  hinduism: { female: ["Pooja", "Kavita", "Sunita", "Rani", "Lata", "Meera", "Anjali", "Deepa", "Radha", "Sapna", "Komal", "Nisha"], male: ["Ravi", "Sunil", "Vikram", "Ashok", "Kishore", "Mohan", "Rajesh", "Anil", "Deepak", "Sanjay", "Lal", "Kumar"] },
  sikhism: { female: ["Harpreet", "Manpreet", "Simran", "Gurleen", "Jasleen", "Navneet", "Kirandeep", "Amrit", "Baljeet", "Sukhpreet", "Rupinder", "Taranjeet"], male: ["Gurpreet", "Harjit", "Ranjit", "Manjit", "Jaspal", "Kulwant", "Amarjit", "Sukhdev", "Baldev", "Jagjit", "Harbhajan", "Navjot"] },
  zoroastrianism: { female: ["Shirin", "Dinaz", "Roshan", "Parizad", "Farnaz", "Mehernaz", "Delnaz", "Zenobia", "Armaity", "Benaifer", "Khorshed", "Perizad"], male: ["Cyrus", "Jamshed", "Farhad", "Rustom", "Darius", "Behram", "Kaikhushru", "Zubin", "Firdaus", "Minoo", "Aspi", "Sorab"] },
  buddhism: { female: ["Tara", "Maya", "Sujata", "Ananda", "Padma", "Yasodhara", "Karuna", "Tenzin", "Pema", "Dolma", "Metta", "Lhamo"], male: ["Siddharth", "Ashoka", "Tenzing", "Nima", "Karma", "Dawa", "Sonam", "Ananda", "Jigme", "Lobsang", "Rinchen", "Norbu"] },
  none: { female: ["Alina", "Sara", "Mira", "Leena", "Amara", "Nadia", "Rania", "Inaya", "Sofia", "Laila", "Mehr", "Zehra"], male: ["Rayan", "Sameer", "Kabir", "Armaan", "Zayan", "Rehan", "Aryan", "Shan", "Ammar", "Feroz", "Ayan", "Nadir"] },
};
/** Similar spellings, for twins. Anything else keeps the first name and changes the surname initial. */
const VARIANTS = {
  Mahnoor: "Mahnur", Hira: "Heera", Ayesha: "Aisha", Zainab: "Zaynab", Iqra: "Iqraa", Zara: "Zahra", Bilal: "Bilaal", Hamza: "Hamzah", Usman: "Osman",
  Fatima: "Fatimah", Sana: "Sanaa", Maryam: "Mariyam", Noor: "Nur", Amna: "Aamna", Rabia: "Rabiya", Saba: "Sabah", Ali: "Aly", Ahmed: "Ahmad", Hassan: "Hasan",
  Umer: "Omar", Saad: "Saadh", Zain: "Zayn", Talha: "Talhah", Faisal: "Faysal", Harpreet: "Harprit", Gurpreet: "Gurprit", Pooja: "Puja", Ravi: "Ravee",
  Sarah: "Sara", Daniel: "Danial", Shirin: "Shireen", Cyrus: "Cyruss", Tara: "Taara", Siddharth: "Sidharth", Alina: "Aleena", Rayan: "Rayyan", Sameer: "Samir",
  Kavita: "Kavitha", Sunil: "Suneel", Maria: "Mariya", Samuel: "Samual", Simran: "Simren", Jamshed: "Jamsheed", Maya: "Maaya", Kabir: "Kabeer", Mira: "Meera",
};
const INITIALS = "ABDFHIJKMNQRSTWYZ".split("");

// ---------------------------------------------------------------- the 19 places in each gender × city pair
const CITIES = ["Karachi", "Lahore", "Islamabad", "Rawalpindi"];
const LOCAL = { Karachi: ["sindhi", "balochi", "brahui", "punjabi"], Lahore: ["punjabi", "saraiki"], Islamabad: ["pashto", "hindko", "kashmiri", "punjabi"], Rawalpindi: ["punjabi", "pashto", "hindko", "kashmiri"] };
const REGIONAL = ["punjabi", "sindhi", "pashto", "balochi", "saraiki", "kashmiri", "hindko", "brahui"];
const AGES = [18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 54, 58];
const RELIGIONS = ["islam", "islam", "islam", "islam", "islam", "islam", "islam", "christianity", "christianity", "hinduism", "hinduism", "sikhism", "sikhism", "zoroastrianism", "zoroastrianism", "buddhism", "buddhism", "none", "none"];
const GOALS = ["marriage", "marriage", "marriage", "marriage", "marriage", "marriage", "serious", "serious", "serious", "serious", "serious", "getting_to_know", "getting_to_know", "getting_to_know", "getting_to_know", "unsure", "unsure", "unsure", "unsure"];
const HEIGHTS = { female: [150, 152, 153, 155, 156, 157, 158, 160, 161, 163, 164, 165, 167, 168, 170, 171, 173, 175, 178], male: [163, 165, 167, 168, 170, 171, 173, 174, 175, 177, 178, 180, 181, 183, 185, 186, 188, 190, 193] };
const LEVELS = ["school", "intermediate", "bachelors", "masters", "doctorate"];
function education(age) {
  if (age <= 18) return "school";
  if (age <= 20) return one(["intermediate", "intermediate", "school"]);
  if (age <= 22) return one(["bachelors", "intermediate"]);
  if (age <= 26) return one(["bachelors", "bachelors", "masters"]);
  return one(["bachelors", "masters", "masters", "doctorate", "intermediate"]);
}

const originals = JSON.parse(readFileSync(new URL("profiles.json", here), "utf8")).people;
const usedNames = new Set(originals.map((p) => p.name));
const usedSlugs = new Set(originals.map((p) => p.slug));
const nameLeft = Object.fromEntries(Object.entries(NAMES).map(([r, g]) => [r, { female: shuffle(g.female), male: shuffle(g.male) }]));
const movies = () => shuffle(MOVIES);
let movieDeck = movies(), hotDeck = shuffle(HOT), polDeck = shuffle(POLITICAL);
const draw = (deck, refill) => (deck.length ? deck.pop() : (refill(), null));

function uniqueName(first) {
  for (const i of shuffle(INITIALS)) {
    const name = `${first} ${i}.`;
    if (!usedNames.has(name)) return usedNames.add(name), name;
  }
  throw new Error(`no free initial for ${first}`);
}
function freshFirst(religion, gender) {
  const left = nameLeft[religion][gender];
  if (!left.length) nameLeft[religion][gender] = shuffle(NAMES[religion][gender]);
  return nameLeft[religion][gender].pop();
}
function slugOf(name, city) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "") + city.slice(0, 3).toLowerCase();
  let slug = base, n = 2;
  while (usedSlugs.has(slug)) slug = `${base}${n++}`;
  usedSlugs.add(slug);
  return slug;
}
function coins(top) {
  const rest = shuffle(KINDS.filter((k) => !top.includes(k)));
  const plan = one([[30, 20, 20, 10, 10, 10], [40, 20, 10, 10, 10, 10], [30, 30, 20, 10, 10], [20, 20, 20, 20, 10, 10], [50, 20, 10, 10, 10]]);
  const order = [...shuffle(top), ...rest];
  return Object.fromEntries(plan.map((n, i) => [order[i], n]));
}
function flags(arch) {
  const reds = some(arch.minus, int(1, 2));
  const greens = some([...arch.plus, ...some(Object.keys(FLAGS).filter((t) => !arch.plus.includes(t) && !arch.minus.includes(t)), 3)].filter((t) => !reds.includes(t)), 6 - reds.length);
  return shuffle([...greens.map((t) => [one(FLAGS[t]), "green"]), ...reds.map((t) => [one(FLAGS[t]), "red"])]);
}
function battery(type) {
  const out = type[0] === "E";
  return out
    ? { capacity: 5 * int(12, 19), drain: int(1, 2), recharge_hours: one([3, 3, 8]) }
    : { capacity: 5 * int(3, 10), drain: int(3, 5), recharge_hours: one([8, 48, 168]) };
}
function topics() {
  const movie = draw(movieDeck, () => (movieDeck = movies())) ?? movieDeck.pop();
  const hot = draw(hotDeck, () => (hotDeck = shuffle(HOT))) ?? hotDeck.pop();
  const t = { movies: movie, hot_topic: hot };
  if (rand() < 0.45) t.political = draw(polDeck, () => (polDeck = shuffle(POLITICAL))) ?? polDeck.pop();
  return t;
}
/** A brand-new personality from an archetype. */
function personality(archName) {
  const arch = ARCHETYPES[archName];
  const items = some(arch.items, int(5, 6));
  const scenes = some(SCENES, 2).map((s) => [s, one(items)]);
  const type = one(arch.types);
  return {
    battery: battery(type),
    briefcase: { items, scenes },
    topics: topics(),
    flags: flags(arch),
    phone: { type },
    second_date: one(arch.dates),
    coins: coins(arch.coins),
    plant: { growth: 5 * int(1, 18), brewing: false },
  };
}
/** A near copy: same archetype and taste, a few answers nudged, so the two read as similar people, not clones. */
function twinOf(parentAnswers, archName) {
  const a = structuredClone(parentAnswers);
  const arch = ARCHETYPES[archName] ?? ARCHETYPES[one(Object.keys(ARCHETYPES))];
  const swap = one(a.briefcase.items);
  const extra = arch.items.find((i) => !a.briefcase.items.includes(i)) ?? ITEMS.find((i) => !a.briefcase.items.includes(i));
  a.briefcase.items = a.briefcase.items.map((i) => (i === swap ? extra : i));
  a.briefcase.scenes = [[one(SCENES), one(a.briefcase.items)], a.briefcase.scenes[1] && a.briefcase.items.includes(a.briefcase.scenes[1][1]) ? a.briefcase.scenes[1] : [one(SCENES), one(a.briefcase.items)]];
  a.battery = { ...a.battery, capacity: Math.max(10, Math.min(95, a.battery.capacity + one([-10, -5, 5, 10]))) };
  const i = int(0, a.flags.length - 1);
  const trait = Object.entries(FLAGS).find(([, ids]) => ids.includes(a.flags[i][0]))?.[0];
  if (trait) a.flags[i] = [one(FLAGS[trait].filter((f) => f !== a.flags[i][0])), a.flags[i][1]];
  if (rand() < 0.5) a.topics.hot_topic = one(HOT);
  if (rand() < 0.3) a.second_date = one(arch.dates);
  const kinds = Object.keys(a.coins);
  const [from, to] = [kinds.find((k) => a.coins[k] >= 20), one(kinds)];
  if (from && to !== from) (a.coins[from] -= 10), (a.coins[to] += 10);
  a.plant = { growth: Math.max(0, Math.min(100, a.plant.growth + one([-15, -10, 10, 15]))), brewing: false };
  return a;
}
function archetypeOf(answers) {
  let best = "reader", score = -1;
  for (const [name, arch] of Object.entries(ARCHETYPES)) {
    const s = answers.briefcase.items.filter((i) => arch.items.includes(i)).length;
    if (s > score) (best = name), (score = s);
  }
  return best;
}

// ---------------------------------------------------------------- build
const people = [];
const archNames = Object.keys(ARCHETYPES);
for (const gender of ["female", "male"]) {
  for (const city of CITIES) {
    const religions = shuffle(RELIGIONS), goals = shuffle(GOALS), heights = shuffle(HEIGHTS[gender]);
    // Every regional language twice, then one more that's common in this city.
    const regional = shuffle([...REGIONAL, ...REGIONAL, ...some(LOCAL[city], 3)]);
    const archs = shuffle([...archNames, ...some(archNames, 7)]);
    const cell = AGES.map((age, i) => {
      const religion = religions[i];
      const langs = new Set(["urdu", regional[i]]);
      if (rand() < 0.85) langs.add("english");
      if (rand() < 0.25) langs.add(one(LOCAL[city]));
      const archetype = archs[i];
      const first = freshFirst(religion, gender);
      const name = uniqueName(first);
      return {
        slug: slugOf(name, city), name, gender, seeking: gender === "female" ? "male" : "female", age, city, archetype,
        details: { height_cm: heights[i], education: education(age), occupation: age <= 21 ? one(STUDENTS) : one(ARCHETYPES[archetype].jobs), religion, languages: [...langs].sort(), goal: goals[i] },
        answers: personality(archetype),
      };
    });
    // At least two doctorates in every pair, among people old enough to have one.
    const docs = cell.filter((p) => p.details.education === "doctorate").length;
    for (const p of shuffle(cell.filter((p) => p.age >= 30 && p.details.education !== "doctorate")).slice(0, Math.max(0, 2 - docs))) p.details.education = "doctorate";
    people.push(...cell);
  }
}

// Twins: 6 in each pair take a similar name and a near copy of someone else's personality.
// Muslim twins can echo the nine hand-made demo profiles; everyone else echoes a generated person of the same faith in another city.
const twinOfSlug = new Map();
const twins = new Set();
for (const gender of ["female", "male"]) for (const city of CITIES) for (const p of some(people.filter((p) => p.gender === gender && p.city === city), 6)) twins.add(p);
for (const p of twins) {
  const pool = [
    ...(p.details.religion === "islam" ? originals.filter((o) => o.gender === p.gender) : []),
    ...people.filter((o) => o.gender === p.gender && o.city !== p.city && o.details.religion === p.details.religion && !twins.has(o)),
  ];
  const parent = one(pool);
  const parentFirst = parent.name.split(" ")[0];
  usedNames.delete(p.name);
  usedSlugs.delete(p.slug);
  p.name = uniqueName(VARIANTS[parentFirst] ?? parentFirst);
  p.slug = slugOf(p.name, p.city);
  p.archetype = parent.archetype ?? archetypeOf(parent.answers);
  p.answers = twinOf(parent.answers, p.archetype);
  if (p.age > 21) p.details.occupation = rand() < 0.5 ? parent.details.occupation : one(ARCHETYPES[p.archetype].jobs);
  p.twin_of = parent.slug;
  twinOfSlug.set(p.slug, parent.slug);
}

// ---------------------------------------------------------------- check the promises
const age = (p) => p.age;
for (const gender of ["female", "male"]) {
  for (const city of CITIES) {
    const cell = [...people, ...originals].filter((p) => p.gender === gender && p.city === city);
    const where = `${gender} in ${city}`;
    // Any age range at least 5 years wide inside 18 to 50, or 10 wide inside 50 to 60, finds two.
    const windows = [...Array.from({ length: 50 - 4 - 18 + 1 }, (_, i) => [18 + i, 22 + i]), [50, 59], [51, 60]];
    for (const [lo, hi] of windows) assert.ok(cell.filter((p) => age(p) >= lo && age(p) <= hi).length >= 2, `${where}: ages ${lo}-${hi}`);
    // Any height range at least 10 cm wide inside the usual span finds two.
    const [hlo, hhi] = gender === "female" ? [150, 178] : [163, 193];
    for (let lo = hlo; lo + 9 <= hhi; lo++) assert.ok(cell.filter((p) => p.details.height_cm >= lo && p.details.height_cm <= lo + 9).length >= 2, `${where}: heights ${lo}-${lo + 9}`);
    for (const r of ["islam", "christianity", "hinduism", "sikhism", "zoroastrianism", "buddhism", "none"]) assert.ok(cell.filter((p) => p.details.religion === r).length >= 2, `${where}: ${r}`);
    for (const g of ["marriage", "serious", "getting_to_know", "unsure"]) assert.ok(cell.filter((p) => p.details.goal === g).length >= 2, `${where}: ${g}`);
    for (const l of ["urdu", "english", ...REGIONAL]) assert.ok(cell.filter((p) => p.details.languages.includes(l)).length >= 2, `${where}: ${l}`);
    for (const lvl of LEVELS) assert.ok(cell.filter((p) => LEVELS.indexOf(p.details.education) >= LEVELS.indexOf(lvl)).length >= 2, `${where}: ${lvl}+`);
  }
}
for (const p of people) {
  assert.ok(p.answers.briefcase.scenes.every(([, item]) => p.answers.briefcase.items.includes(item)), `${p.slug} scene item`);
  assert.equal(Object.values(p.answers.coins).reduce((a, b) => a + b, 0), 100, `${p.slug} coins`);
  assert.ok(/^[a-z0-9]+$/.test(p.slug), p.slug);
}
const all = new Set([...people, ...originals].map((p) => p.slug));
for (const p of people) assert.ok(!p.twin_of || all.has(p.twin_of), `${p.slug} twin_of ${p.twin_of}`);
assert.equal(new Set(people.map((p) => p.name)).size, people.length, "names repeat");
const fingerprints = new Set(people.map((p) => JSON.stringify([p.answers.briefcase.items.toSorted(), p.answers.phone.type, p.answers.flags])));
assert.equal(fingerprints.size, people.length, "two people have identical answers");

writeFileSync(new URL("pool.json", here), JSON.stringify({
  _about: "Generated by build_pool.mjs. Extra demo profiles so every tester finds someone: 19 per gender × city pair, spread across every hard filter. twin_of names the profile a twin echoes. Load with seed_demo.mjs.",
  people: people.map(({ archetype, ...p }) => ({ ...p, archetype })),
}, null, 1) + "\n");
const count = (f) => Object.entries(Object.groupBy(people, f)).map(([k, v]) => `${k} ${v.length}`).join(", ");
console.log(`${people.length} people written to scripts/demo/pool.json, ${twinOfSlug.size} of them twins. All coverage checks passed.`);
console.log("archetypes:", count((p) => p.archetype));
console.log("types:", count((p) => p.answers.phone.type));
console.log("dates:", count((p) => p.answers.second_date));
