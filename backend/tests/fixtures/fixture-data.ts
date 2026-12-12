/**
 * Declarative fixture definitions. They are written to MongoDB (the test-data store) and loaded
 * back from it by the tests, which then persist them in PostgreSQL via the real repositories.
 * Dates are expressed as day offsets from "now" so the fixtures never go stale.
 */
export interface UserFixture {
  key: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: 'USER' | 'ADMIN';
  isActive: boolean;
}

export interface EventFixture {
  key: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  daysFromNow: number;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
}

export const userFixtures: UserFixture[] = [
  {
    key: 'admin',
    firstName: 'Ada',
    lastName: 'Admin',
    email: 'admin@example.test',
    password: 'AdminPassw0rd!',
    role: 'ADMIN',
    isActive: true,
  },
  {
    key: 'alice',
    firstName: 'Alice',
    lastName: 'Anderson',
    email: 'alice@example.test',
    password: 'AlicePassw0rd!',
    role: 'USER',
    isActive: true,
  },
  {
    key: 'bob',
    firstName: 'Bob',
    lastName: 'Brown',
    email: 'bob@example.test',
    password: 'BobPassw0rd!',
    role: 'USER',
    isActive: true,
  },
  {
    key: 'disabled',
    firstName: 'Dina',
    lastName: 'Disabled',
    email: 'disabled@example.test',
    password: 'DisabledPassw0rd!',
    role: 'USER',
    isActive: false,
  },
];

export const eventFixtures: EventFixture[] = [
  {
    key: 'rock',
    eventCode: 'ROCK-2027',
    name: 'Rock Night Live',
    description: 'A loud night of rock.',
    venue: 'Grand Arena',
    category: 'Music',
    daysFromNow: 30,
    ticketPrice: '49.99',
    totalSeats: 100,
    availableSeats: 100,
  },
  {
    key: 'jazz',
    eventCode: 'JAZZ-2027',
    name: 'Jazz in the Park',
    description: 'Smooth outdoor jazz.',
    venue: 'City Park',
    category: 'Music',
    daysFromNow: 10,
    ticketPrice: '25.00',
    totalSeats: 50,
    availableSeats: 50,
  },
  {
    key: 'tech',
    eventCode: 'TECH-CONF',
    name: 'Tech Conference',
    description: 'Talks on software.',
    venue: 'Expo Center',
    category: 'Conference',
    daysFromNow: 60,
    ticketPrice: '199.00',
    totalSeats: 300,
    availableSeats: 300,
  },
  {
    key: 'comedy',
    eventCode: 'COMEDY-1',
    name: 'Stand-up Comedy',
    description: 'Laugh out loud.',
    venue: 'Grand Arena',
    category: 'Comedy',
    daysFromNow: 5,
    ticketPrice: '15.50',
    totalSeats: 20,
    availableSeats: 20,
  },
  {
    key: 'soldout',
    eventCode: 'SOLD-OUT',
    name: 'Sold Out Gala',
    description: 'Gone in a minute.',
    venue: 'Opera House',
    category: 'Theatre',
    daysFromNow: 20,
    ticketPrice: '80.00',
    totalSeats: 10,
    availableSeats: 0,
  },
  {
    key: 'past',
    eventCode: 'PAST-EVT',
    name: 'Yesterday Festival',
    description: 'Already happened.',
    venue: 'Old Field',
    category: 'Festival',
    daysFromNow: -1,
    ticketPrice: '30.00',
    totalSeats: 40,
    availableSeats: 40,
  },
];
