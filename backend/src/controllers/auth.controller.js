import { prisma } from '../lib/prisma.js';

export async function signupFunction(req, res) {
  try {
    // 1. Get the data sent from your frontend form
    const { firstName, lastName, campus, email, phone } = req.body;

    // 2. Check if any field is empty
    if (!firstName || !lastName || !campus || !email || !phone) {
        return res.status(400).json({ message: 'All fields are required' });
    }
    console.log('req ---> ', req.body);

    // 3. Save the user in your PostgreSQL database
    const newUser = await prisma.user.create({
      data: {
				email: email,
				firstName: firstName,
				lastName: lastName,
				role: 'PLAYER',
				status: 'ACTIVE',
				intraId: 33333333,
				intraLogin: 'achraf',
				avatarUrl: null,
				campusId: '6909e1a3-393f-479c-8fa8-b5262276f18c',
      },
    });

    // 4. Send a success response back
    return res.status(201).json({
      message: 'Signup successful',
      user: newUser,
    });
  } catch (error) {
    // 5. If something goes wrong (like a duplicate email), catch it so the server doesn't crash
    return res.status(500).json({ message: 'Something went wrong', error: error.message });
  }
}