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
	const superEmail = process.env.SUPER_USER_EMAIL || 'admin@athleets.ma';
	const superPassword = process.env.SUPER_USER_PASSWORD || 'ChangeMe123!';
	const passwordHash = await bcrypt.hash(superPassword, 12);

	const superUser = await prisma.bDS.upsert({
		where: { email: superEmail },
		update: {
			role: 'SUPER_USER',
			status: 'ACTIVE',
		},
		create: {
			email: superEmail,
			firstName: process.env.SUPER_USER_FIRST_NAME || 'Super',
			lastName: process.env.SUPER_USER_LAST_NAME || 'Admin',
			phoneNumber: "0708583255",
			role: 'SUPER_USER',
			status: 'ACTIVE',
			passwordHash,
			campus: "Benguerir",
		},
	});
	console.log(`Seeded SUPER_USER: ${superUser.email}`);
}

main()
	.catch((err) => {
		console.error('Error during seed:', err);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
	});