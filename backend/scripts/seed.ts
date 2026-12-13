import type { PrismaClient } from "../src/generated/prisma/client";

const demoEvents = [
  {
    eventCode: "DEMO-BLR-01", name: "Open Build Forum",
    description: "See what local makers built this month, from a hand-cranked radio to a tool that maps Bengaluru’s night buses.",
    venue: "Copper Canopy Centre, Bengaluru", category: "conference",
    slot: "today", startTime: "09:30",
    ticketPrice: "0.00", availableSeats: 120,
  },
  {
    eventCode: "DEMO-MUM-01", name: "Harbour After Dark",
    description: "A brass quartet and a percussion trio trade sets as the harbour lights come on.",
    venue: "Lantern Dock Hall, Mumbai", category: "concert",
    slot: "today", startTime: "19:30",
    ticketPrice: "850.00", availableSeats: 72,
  },
  {
    eventCode: "DEMO-PUN-01", name: "The Borrowed Monsoon",
    description: "A touring theatre troupe gets stranded in a hill town and stages a play to earn its way home.",
    venue: "Rainroom Stage, Pune", category: "theatre",
    slot: "tomorrow", startTime: "18:00",
    ticketPrice: "450.00", availableSeats: 18,
  },
  {
    eventCode: "DEMO-DEL-01", name: "Neighbourhood Futsal Cup",
    description: "Cheer on neighbourhood five-a-side teams as they play short matches for the community cup.",
    venue: "Marigold Sports Court, New Delhi", category: "sports",
    slot: "weekendSunday", startTime: "16:00",
    ticketPrice: "250.00", availableSeats: 48,
  },
  {
    eventCode: "DEMO-HYD-01", name: "Indigo Frequency",
    description: "An electronic duo builds a live set from field recordings, analogue synths and a borrowed drum machine.",
    venue: "Quartz Courtyard, Hyderabad", category: "concert",
    slot: "weekendSaturday", startTime: "20:00",
    ticketPrice: "1250.50", availableSeats: 0,
  },
  {
    eventCode: "DEMO-CHE-01", name: "The Paper Lighthouse",
    description: "Two siblings build a paper lighthouse and find that its beam reaches somewhere unexpected.",
    venue: "Windward Playhouse, Chennai", category: "theatre",
    slot: "tomorrow", startTime: "19:00",
    ticketPrice: "600.00", availableSeats: 4,
  },
  {
    eventCode: "DEMO-KOL-01", name: "City Stories Lab",
    description: "Bring a memory of your street and turn it into a short audio story with a local radio producer.",
    venue: "Inkbridge Forum, Kolkata", category: "conference",
    slot: "nextTuesday", startTime: "10:00",
    ticketPrice: "900.00", availableSeats: 65,
  },
  {
    eventCode: "DEMO-AHM-01", name: "Riverside Relay Meet",
    description: "Watch club runners race the baton along a riverside course, with junior heats before the finals.",
    venue: "Reedbank Athletics Ground, Ahmedabad", category: "sports",
    slot: "nextThursday", startTime: "07:30",
    ticketPrice: "300.00", availableSeats: 90,
  },
  {
    eventCode: "DEMO-MUM-02", name: "Noon On The Terrace",
    description: "Spend the afternoon on a rooftop listening to acoustic folk sets and new songs by Mumbai writers.",
    venue: "Wavelength Terrace, Mumbai", category: "concert",
    slot: "nextFriday", startTime: "12:00",
    ticketPrice: "500.00", availableSeats: 32,
  },
  {
    eventCode: "DEMO-BLR-02", name: "The Clockmaker's Guest",
    description: "A clockmaker’s late-night visitor asks for one impossible repair in this small-cast mystery.",
    venue: "Lantern Letter Theatre, Bengaluru", category: "theatre",
    slot: "yesterday", startTime: "18:30",
    ticketPrice: "1050.00", availableSeats: 26,
  },
  {
    eventCode: "DEMO-DEL-02", name: "Better Streets Exchange",
    description: "Compare ideas for safer crossings and shaded bus stops with planners and neighbourhood groups.",
    venue: "Ridgefold Assembly Hall, New Delhi", category: "conference",
    slot: "laterSixWeeks", startTime: "10:30",
    ticketPrice: "1800.00", availableSeats: 140,
  },
  {
    eventCode: "DEMO-PUN-02", name: "Hill Circuit Finals",
    description: "Club cyclists tackle the final hill circuit while spectators follow the race from marked viewing points.",
    venue: "Fernloop Arena, Pune", category: "sports",
    slot: "lastWeek", startTime: "17:00",
    ticketPrice: "375.50", availableSeats: 55,
  },
  {
    eventCode: "DEMO-CHE-02", name: "Saltglass Sessions",
    description: "Three Chennai bands share a stage for an evening of guitar, hand percussion and stripped-back vocals.",
    venue: "Tideglass Hall, Chennai", category: "concert",
    slot: "laterThreeWeeks", startTime: "19:30",
    ticketPrice: "700.00", availableSeats: 41,
  },
  {
    eventCode: "DEMO-HYD-02", name: "Small Screens, Big Ideas",
    description: "Watch short films from independent crews and stay for a conversation about making them on a small budget.",
    venue: "Mosaic Workshop Hall, Hyderabad", category: "conference",
    slot: "laterMonths", startTime: "09:00",
    ticketPrice: "2400.00", availableSeats: 16,
  },
] as const;

const minute = 60_000;
const day = 24 * 60 * minute;

function istStart(startOfToday: number, daysFromNow: number, startTime: string): number {
  const [hours, minutes] = startTime.split(":").map(Number);
  return startOfToday + daysFromNow * day + (hours * 60 + minutes) * minute;
}

// A future authorized runner can supply its verified Prisma client and database time.
export async function seedDemoEvents(prisma: Pick<PrismaClient, "event">, now: Date) {
  const indiaDate = new Date(now.getTime() + 330 * minute);
  const calendarDate = indiaDate.toISOString().slice(0, 10);
  const startOfToday = new Date(`${calendarDate}T00:00:00+05:30`).getTime();
  const weekday = indiaDate.getUTCDay();
  const daysUntilSaturday = (6 - weekday + 7) % 7;
  // Keep the weekend pair on the first full weekend after today and tomorrow.
  const saturday = daysUntilSaturday < 2 ? daysUntilSaturday + 7 : daysUntilSaturday;
  const nextMonday = ((8 - weekday) % 7) || 7;
  const offsets = {
    today: 0, tomorrow: 1,
    weekendSaturday: saturday, weekendSunday: saturday + 1,
    nextTuesday: nextMonday + 1, nextThursday: nextMonday + 3, nextFriday: nextMonday + 4,
    laterThreeWeeks: 21, laterSixWeeks: 42, laterMonths: 75,
    yesterday: -1, lastWeek: -8,
  };
  let earliestTodayStart = now.getTime() + 15 * minute;

  const data = demoEvents.map(({ slot, startTime, ...event }) => {
    let start = istStart(startOfToday, offsets[slot], startTime);
    if (slot === "today") {
      start = Math.max(start, earliestTodayStart);
      earliestTodayStart = start + 15 * minute;
      if (start >= startOfToday + day) {
        start = istStart(startOfToday, 1, startTime);
      }
    }
    return { ...event, startsAt: new Date(start) };
  });

  const { count } = await prisma.event.createMany({ data, skipDuplicates: true });
  return { inserted: count, skipped: data.length - count };
}

function pointsToLocalDevelopment(): boolean {
  const url = URL.parse(process.env.DATABASE_URL ?? "");
  if (!url) {
    return false;
  }

  const localHosts = ["127.0.0.1", "localhost", "[::1]"];
  return (
    url.protocol === "postgresql:" &&
    localHosts.includes(url.hostname) &&
    url.username === "tickets_dev" &&
    url.pathname === "/tickets_dev" &&
    url.search === "" &&
    url.hash === ""
  );
}

async function main(): Promise<void> {
  await import("dotenv/config");
  if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "test" || !pointsToLocalDevelopment()) {
    console.error("Seeding requires the local tickets_dev database and role.");
    process.exitCode = 1;
    return;
  }

  const { prisma } = await import("../src/db/prisma.js");
  try {
    const [identity] = await prisma.$queryRaw<{ database: string; username: string; now: Date }[]>`
      SELECT current_database() AS database, current_user AS username, clock_timestamp() AS now
    `;
    if (identity.database !== "tickets_dev" || identity.username !== "tickets_dev") {
      console.error("The connected database and role must both be tickets_dev.");
      process.exitCode = 1;
      return;
    }

    const { inserted, skipped } = await seedDemoEvents(prisma, identity.now);
    console.log(`Demo events in tickets_dev: ${inserted} inserted, ${skipped} already present.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error("Demo seed failed. Check local PostgreSQL and the applied migrations.");
    process.exitCode = 1;
  });
}
