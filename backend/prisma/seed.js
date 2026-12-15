import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/index.js';

const adapter = new PrismaPg({
	connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function seedSuperUser({ email, password, firstName, lastName, phoneNumber }) {
	if (!email || !password) {
		return;
	}

	const normalizedEmail = email.trim().toLowerCase();
	const existing = await prisma.user.findUnique({
		where: { email: normalizedEmail },
		select: { id: true },
	});

	if (existing) {
		// Preserve existing passwordHash so password rotations/resets are never overwritten on restart
		await prisma.user.update({
			where: { id: existing.id },
			data: {
				status: 'ACTIVE',
				role: 'SUPER_USER',
			},
		});
		console.log(`Verified SUPER_USER: ${normalizedEmail}`);
		return;
	}

	const passwordHash = await bcrypt.hash(password, 12);
	await prisma.user.create({
		data: {
			status: 'ACTIVE',
			role: 'SUPER_USER',
			campus: 'Benguerir',
			email: normalizedEmail,
			passwordHash,
			lastName: lastName || 'Admin',
			firstName: firstName || 'Super',
			phoneNumber: phoneNumber || null,
		},
	});
	console.log(`Seeded SUPER_USER: ${normalizedEmail}`);
}

async function main() {
	console.log('Starting database seed...');

	await seedSuperUser({
		email: process.env.FIRST_SUPER_USER_EMAIL,
		password: process.env.FIRST_SUPER_USER_PASSWORD,
		firstName: process.env.FIRST_SUPER_USER_FIRST_NAME,
		lastName: process.env.FIRST_SUPER_USER_LAST_NAME,
		phoneNumber: process.env.FIRST_SUPER_USER_PHONE_NUMBER,
	});

	await seedSuperUser({
		email: process.env.SECOND_SUPER_USER_EMAIL,
		password: process.env.SECOND_SUPER_USER_PASSWORD,
		firstName: process.env.SECOND_SUPER_USER_FIRST_NAME,
		lastName: process.env.SECOND_SUPER_USER_LAST_NAME,
		phoneNumber: process.env.SECOND_SUPER_USER_PHONE_NUMBER,
	});
}

main()
	.catch((err) => {
		console.error('Error during seed:', err?.message || err);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
