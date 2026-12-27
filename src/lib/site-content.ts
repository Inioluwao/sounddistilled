/**
 * The services from the client's brief, with the wording for their pages.
 * Placeholder copy written from the original site; the client can review it.
 * Names from the client's notes for the home page (Nix 2026-12-26 06:07 Lagos), spelling tidied.
 */
export type Service = {
  slug: string;
  name: string;
  summary: string;
  body: string[];
  image: string;
  /** Ask for the event date and venue on the enquiry form. */
  eventDetails?: boolean;
  /** Show a link to the shop. */
  shopLink?: boolean;
};

export const SERVICES: Service[] = [
  {
    slug: "equipment-sales",
    name: "Sound equipment sales and supply",
    summary: "Speakers, microphones, amplifiers, mixers and lighting from trusted brands.",
    body: [
      "We supply professional audio equipment for churches, venues, studios, schools and event companies across Nigeria.",
      "Browse the shop for items in stock, or tell us what you need and we'll source it and send you a quote.",
    ],
    image: "/imgs/equipment1.jpg",
    shopLink: true,
  },
  {
    slug: "acoustic-design",
    name: "Architectural acoustic design and execution",
    summary: "Rooms that sound right: treatment, layout and system design for your space.",
    body: [
      "Good sound starts with the room. We assess your space and design acoustic treatment and speaker placement so speech is clear and music is full.",
      "Ideal for churches, halls, auditoriums, studios and offices, whether you're building new or fixing an existing room.",
    ],
    image: "/imgs/church1.jpg",
  },
  {
    slug: "live-sound",
    name: "Live sound reinforcement",
    summary: "On-site sound for concerts, conferences, weddings and corporate events.",
    body: [
      "Our engineers plan, set up and run the sound for your event, from small meetings to large outdoor concerts.",
      "Tell us the date, venue and audience size and we'll recommend a setup and send a quote.",
    ],
    image: "/imgs/service.jpg",
    eventDetails: true,
  },
  {
    slug: "training-maintenance",
    name: "Equipment training and maintenance",
    summary: "Keep your system working and your team confident using it.",
    body: [
      "We train sound teams to run their systems well, and we service, repair and maintain equipment so it lasts.",
      "Regular maintenance plans are available for churches and venues.",
    ],
    image: "/store-imgs/service2.jpg",
  },
  {
    slug: "event-rentals",
    name: "Sound equipment rentals for events",
    summary: "Rent speakers, mixers, microphones and lighting for your event.",
    body: [
      "Reliable rental equipment, with delivery, setup and an engineer if you need one.",
      "Send us your event date and what you need, and we'll confirm availability and price.",
    ],
    image: "/store-imgs/service3.jpg",
    eventDetails: true,
  },
  {
    slug: "consultancy",
    name: "Consultancy services",
    summary: "Expert advice on choosing the right equipment for your needs and budget.",
    body: [
      "Not sure what to buy? We'll look at your space, how you use it and your budget, and recommend a system that fits.",
      "Consultations can be on-site or remote.",
    ],
    image: "/imgs/consultx.jpg",
  },
];

export const CONTACT = {
  address: "Lagos, Nigeria",
  phone: "+234 806 513 9327",
  email: "soundistilledventures@gmail.com",
};

/** Brand colours carried over from the original site's style.css. */
export const BRAND_COLORS = {
  navy: "#00162a",
  violet: "#9400d3", // "darkviolet" buttons
  violetLight: "#ee82ee", // button hover
  maroon: "#531520",
  dark: "#121212",
  panel: "#1e1e1e",
  text: "#f5f5f5", // whitesmoke
};
