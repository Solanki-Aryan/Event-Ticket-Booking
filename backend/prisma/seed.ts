import 'dotenv/config';
import bcrypt from 'bcrypt';
import { loadConfig } from '../src/config/environment.config';
import { createPrismaClient } from '../src/config/database.config';

const DAY = 24 * 60 * 60 * 1000;

const sampleEvents = [
  {
    eventCode: 'ROCK-NIGHT',
    name: 'Rock Night Live',
    category: 'Music',
    venue: 'Grand Arena',
    ticketPrice: 49.99,
    totalSeats: 500,
    days: 21,
    description: 'An electrifying night of live rock with three headline bands.',
  },
  {
    eventCode: 'JAZZ-PARK',
    name: 'Jazz in the Park',
    category: 'Music',
    venue: 'Riverside Park',
    ticketPrice: 25,
    totalSeats: 200,
    days: 9,
    description: 'Smooth open-air jazz at sunset. Bring a blanket.',
  },
  {
    eventCode: 'TECH-SUMMIT',
    name: 'Tech Summit 2027',
    category: 'Conference',
    venue: 'Expo Center',
    ticketPrice: 199,
    totalSeats: 1000,
    days: 45,
    description: 'Two days of talks and workshops on software, AI and cloud.',
  },
  {
    eventCode: 'COMEDY-NIGHT',
    name: 'Stand-up Comedy Night',
    category: 'Comedy',
    venue: 'The Laugh Factory',
    ticketPrice: 15.5,
    totalSeats: 120,
    days: 6,
    description: 'Five comedians, one unforgettable evening.',
  },
  {
    eventCode: 'FOOD-FEST',
    name: 'Street Food Festival',
    category: 'Festival',
    venue: 'Central Square',
    ticketPrice: 10,
    totalSeats: 2000,
    days: 30,
    description: 'Taste 60+ street-food stalls from around the world.',
  },
  {
    eventCode: 'SHAKESPEARE',
    name: 'Hamlet – Live Theatre',
    category: 'Theatre',
    venue: 'Opera House',
    ticketPrice: 65,
    totalSeats: 350,
    days: 14,
    description: 'A modern staging of Shakespeare’s classic tragedy.',
  },
  {
    eventCode: 'WORKSHOP-UX',
    name: 'UX Design Workshop',
    category: 'Workshop',
    venue: 'Design Hub',
    ticketPrice: 89,
    totalSeats: 40,
    days: 12,
    description: 'Hands-on workshop on user research and prototyping.',
  },
];

async function main(): Promise<void> {
  const config = loadConfig();
  const prisma = createPrismaClient(config.DATABASE_URL);
  try {
    if (config.ADMIN_EMAIL && config.ADMIN_PASSWORD) {
      const email = config.ADMIN_EMAIL.toLowerCase();
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        console.log(`Admin ${email} already exists – left unchanged.`);
      } else {
        await prisma.user.create({
          data: {
            email,
            firstName: config.ADMIN_FIRST_NAME,
            lastName: config.ADMIN_LAST_NAME,
            password: await bcrypt.hash(config.ADMIN_PASSWORD, config.BCRYPT_SALT_ROUNDS),
            role: 'ADMIN',
          },
        });
        console.log(`Created admin account ${email}.`);
      }
    } else {
      console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set – skipping admin creation.');
    }

    if (config.SEED_SAMPLE_DATA) {
      let created = 0;
      for (const { days, ...event } of sampleEvents) {
        const exists = await prisma.event.findUnique({ where: { eventCode: event.eventCode } });
        if (exists) continue;
        await prisma.event.create({
          data: {
            ...event,
            eventDate: new Date(Date.now() + days * DAY),
            availableSeats: event.totalSeats,
          },
        });
        created += 1;
      }
      console.log(`Seeded ${created} sample event(s).`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Seeding failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
