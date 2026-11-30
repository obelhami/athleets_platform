import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/index.js';

const adapter = new PrismaPg({
	connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
	console.log('Starting database seed...');

	// 1. Seed SUPER_USER
	const achrafSuperMail = process.env.FIRST_SUPER_USER_EMAIL;
	const achrafSuperPassword = process.env.FIRST_SUPER_USER_PASSWORD;
	const achrafPasswordHash = await bcrypt.hash(achrafSuperPassword, 12);

	const firstSuperUser = await prisma.user.upsert({
		where: { email: achrafSuperMail },
		update: {
			status: 'ACTIVE',
			role: 'SUPER_USER',
			passwordHash: achrafPasswordHash,
		},
		create: {
			status: 'ACTIVE',
			role: 'SUPER_USER',
			campus: "Benguerir",
			email: achrafSuperMail,
			passwordHash: achrafPasswordHash,
			lastName: process.env.FIRST_SUPER_USER_LAST_NAME,
			firstName: process.env.FIRST_SUPER_USER_FIRST_NAME,
			phoneNumber: process.env.FIRST_SUPER_USER_PHONE_NUMBER,
		},
	});
	console.log(`Seeded SUPER_USER: ${firstSuperUser.email}`);

	const omarSuperMail = process.env.SECOND_SUPER_USER_EMAIL;
	const omarSuperPassword = process.env.SECOND_SUPER_USER_PASSWORD;
	const omarPasswordHash = await bcrypt.hash(omarSuperPassword, 12);
	const secondSuperUser = await prisma.user.upsert({
		where: { email: omarSuperMail },
		update: {
			status: 'ACTIVE',
			role: 'SUPER_USER',
			passwordHash: omarPasswordHash,
		},
		create: {
			status: 'ACTIVE',
			role: 'SUPER_USER',
			campus: "Benguerir",
			email: omarSuperMail,
			passwordHash: omarPasswordHash,
			lastName: process.env.SECOND_SUPER_USER_LAST_NAME,
			firstName: process.env.SECOND_SUPER_USER_FIRST_NAME,
			phoneNumber: process.env.SECOND_SUPER_USER_PHONE_NUMBER,
		},
	});
	console.log(`Seeded SUPER_USER: ${secondSuperUser.email}`);
}

main()
	.catch((err) => {
		console.error('Error during seed:', err);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
	});