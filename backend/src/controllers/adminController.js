import { prisma } from '../lib/prisma.js';

export async function acceptBDSRequest(req, res) {
  try {
    const { id } = req.params;

    console.log('BDS REQUEST ID:', id);
    // 1. Find the pending request
    const request = await prisma.bDSTemp.findUnique({
      where: {
        id: id,
      },
    });

 console.log('here test ---> ', request);

    if (!request) {
      return res.status(404).json({
        message: 'BDS request not found',
      });
    }

    // 2. Create the BDS user and delete temporary request
    const newBDS = await prisma.$transaction(async (tx) => {

      const user = await tx.bDS.create({
        data: {
          firstName: request.firstName,
          lastName: request.lastName,
          email: request.email,
          campus: request.campus,
          phoneNumber: request.phoneNumber,
          status: 'ACTIVE',
        },
      });

      await tx.bDSTemp.delete({
        where: {
          id: request.id,
        },
      });

      return user;
    });

    return res.status(200).json({
      message: 'BDS request accepted successfully',
      user: newBDS,
    });

  } catch (error) {
    console.error('ACCEPT BDS ERROR:', error);

    return res.status(500).json({
        message: 'Something went wrong',
        error: error.message
    });
}
}


export async function deleteBDSRequest(req, res) {
  try {
    const { id } = req.params;

    const request = await prisma.bDSTemp.findUnique({
      where: {
        id: id,
      },
    });

    if (!request) {
      return res.status(404).json({
        message: 'BDS request not found',
      });
    }

    await prisma.bDSTemp.delete({
      where: {
        id: id,
      },
    });

    return res.status(200).json({
      message: 'BDS request rejected successfully',
    });

  } catch (error) {
    console.error('ACCEPT BDS ERROR:', error);

    return res.status(500).json({
        message: 'Something went wrong',
        error: error.message
    });
}
}