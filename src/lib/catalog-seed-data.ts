/**
 * Starting category tree, taken from the client's brief.
 * The client can rename, move or delete any of these in the admin portal.
 *
 * Interpretation notes (confirm with the client):
 * - Speakers: "active/passive" are the second level, and the use cases
 *   (live sound packages, installation, touring, club, portable, wedges) sit
 *   under both. Speaker types that are not active/passive specific (ceiling,
 *   raw drivers, crossovers, ...) sit directly under Speakers.
 * - "Black market" is in the brief but not built until its meaning is confirmed.
 */
export type CategoryNode = { name: string; children?: CategoryNode[] };

const speakerUseCases = (): CategoryNode[] => [
  { name: "Live Sound Packages" },
  { name: "Installation" },
  { name: "Touring" },
  { name: "Club" },
  { name: "Portable" },
  { name: "Wedges" },
];

const poweredUnpowered = (): CategoryNode[] => [{ name: "Powered" }, { name: "Unpowered" }];
const dynamicCondenser = (): CategoryNode[] => [{ name: "Dynamic" }, { name: "Condenser" }];

export const CATEGORY_TREE: CategoryNode[] = [
  {
    name: "Speakers",
    children: [
      { name: "Active", children: speakerUseCases() },
      { name: "Passive", children: speakerUseCases() },
      { name: "Covert" },
      { name: "Studio" },
      { name: "Ceiling" },
      { name: "Wall" },
      { name: "Vehicle" },
      { name: "Eco Enclosures" },
      { name: "Raw Drivers" },
      { name: "Crossovers" },
      { name: "Compression Tweeters" },
      { name: "Ribbon Tweeters" },
      { name: "Customised" },
      { name: "TV" },
    ],
  },
  {
    name: "Amplifiers",
    children: [
      { name: "Class A" },
      { name: "Class AB" },
      { name: "Class B" },
      { name: "Class C" },
      { name: "Class D" },
      { name: "Class E" },
      { name: "Class F" },
      { name: "Class G" },
      { name: "Class H" },
      { name: "Digital" },
      {
        name: "Combo Amplifiers",
        children: [{ name: "Keyboard" }, { name: "Bass Guitar" }, { name: "Lead Guitar" }],
      },
      { name: "Vehicle" },
    ],
  },
  {
    name: "Processors and Mixers",
    children: [
      { name: "Digital", children: poweredUnpowered() },
      { name: "Analogue", children: poweredUnpowered() },
    ],
  },
  {
    name: "Microphones",
    children: [
      { name: "Wired", children: dynamicCondenser() },
      { name: "Wireless", children: dynamicCondenser() },
    ],
  },
  {
    name: "Instruments",
    children: [
      { name: "Strings" },
      { name: "Horns" },
      { name: "Drums" },
      {
        name: "Percussion",
        children: [
          { name: "Konga" },
          { name: "Gongon" },
          { name: "Omele" },
          { name: "Bata" },
          { name: "Iyaalu" },
        ],
      },
      { name: "Pianos and Synths" },
    ],
  },
  { name: "Conference Systems" },
];

/** Nigerian states and the FCT, as a starting list of pricing regions. */
export const NIGERIAN_STATES: { name: string; code: string }[] = [
  ["Abia", "AB"], ["Adamawa", "AD"], ["Akwa Ibom", "AK"], ["Anambra", "AN"], ["Bauchi", "BA"],
  ["Bayelsa", "BY"], ["Benue", "BE"], ["Borno", "BO"], ["Cross River", "CR"], ["Delta", "DE"],
  ["Ebonyi", "EB"], ["Edo", "ED"], ["Ekiti", "EK"], ["Enugu", "EN"], ["Federal Capital Territory", "FC"],
  ["Gombe", "GO"], ["Imo", "IM"], ["Jigawa", "JI"], ["Kaduna", "KD"], ["Kano", "KN"],
  ["Katsina", "KT"], ["Kebbi", "KE"], ["Kogi", "KO"], ["Kwara", "KW"], ["Lagos", "LA"],
  ["Nasarawa", "NA"], ["Niger", "NI"], ["Ogun", "OG"], ["Ondo", "ON"], ["Osun", "OS"],
  ["Oyo", "OY"], ["Plateau", "PL"], ["Rivers", "RI"], ["Sokoto", "SO"], ["Taraba", "TA"],
  ["Yobe", "YO"], ["Zamfara", "ZA"],
].map(([name, code]) => ({ name, code: `NG-${code}` }));
