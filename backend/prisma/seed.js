import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const CAMPUSES = ['Benguerir', 'Khouribga', 'Rabat', 'Tetouan'];

async function main() {
	console.log('Starting database seed...');

	// 1. Seed Campuses
	const campusMap = new Map();
	for (const name of CAMPUSES) {
		const campus = await prisma.campus.upsert({
			where: { name },
			update: {},
			create: { name },
		});
		campusMap.set(name, campus.id);
	}
	console.log(`Seeded ${campusMap.size} campuses.`);

	// 2. Seed SUPER_USER
	const superEmail = process.env.SUPER_USER_EMAIL || 'admin@athleets.ma';
	const superPassword = process.env.SUPER_USER_PASSWORD || 'ChangeMe123!';
	const passwordHash = await bcrypt.hash(superPassword, 12);

	const superUser = await prisma.user.upsert({
		where: { email: superEmail },
		update: {
			role: 'SUPER_USER',
			status: 'ACTIVE',
		},
		create: {
			email: superEmail,
			firstName: process.env.SUPER_USER_FIRST_NAME || 'Super',
			lastName: process.env.SUPER_USER_LAST_NAME || 'Admin',
			role: 'SUPER_USER',
			status: 'ACTIVE',
			passwordHash,
			campusId: null,
		},
	});
	console.log(`Seeded SUPER_USER: ${superUser.email}`);

	// 3. Seed BDS Allowlist from JSON
	const allowlistPath = path.join(__dirname, 'bds-allowlist.json');
	const rawData = await fs.readFile(allowlistPath, 'utf-8');
	const bdsEntries = JSON.parse(rawData);

	let allowlistCount = 0;
	for (const entry of bdsEntries) {
		const campusId = campusMap.get(entry.campus);
		if (!campusId) {
			console.warn(`Skipping ${entry.email}: unknown campus "${entry.campus}"`);
			continue;
		}

		await prisma.bdsAllowlist.upsert({
			where: { email: entry.email.toLowerCase() },
			update: { campusId },
			create: {
				email: entry.email.toLowerCase(),
				campusId,
			},
		});
		allowlistCount++;
	}
	console.log(
		`Seeded ${allowlistCount} entries into BdsAllowlist.`
	);
}

main()
	.catch((err) => {
		console.error('Error during seed:', err);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
	});