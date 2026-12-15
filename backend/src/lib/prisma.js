import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/index.js';

const adapter = new PrismaPg({
	connectionString: process.env.DATABASE_URL || process.env.DIRECT_URL,
});

export const prisma = new PrismaClient({ adapter });