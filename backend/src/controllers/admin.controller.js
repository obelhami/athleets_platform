import { prisma } from '../lib/prisma.js';
import { generateInvitationToken } from '../utils/token.js';
import { sendBDSInvitation } from '../services/emailService.js';

export async function acceptBDSRequest(req, res) {
    try {
        const { id } = req.params;

        // 1. Find pending BDS request
        const request = await prisma.bDSTemp.findUnique({
            where: { id },
        });

        if (!request) {
            return res.status(404).json({
                message: 'BDS request not found.',
            });
        }

        // 2. Generate invitation token
        const { token, tokenHash } = generateInvitationToken();

        // 3. Set expiration (24 hours)
        const expiresAt = new Date(
            Date.now() + 24 * 60 * 60 * 1000
        );

        // 4. Save invitation hash and expiration
        const updatedRequest = await prisma.bDSTemp.update({
            where: { id },
            data: {
                invitationTokenHash: tokenHash,
                invitationExpiresAt: expiresAt,
                invitationUsedAt: null,
            },
        });

        // 5. Send invitation email
        await sendBDSInvitation(
            updatedRequest.email,
            updatedRequest.firstName,
            token
        );

        // 6. Return success
        return res.status(200).json({
            message: 'BDS request accepted. Invitation email sent successfully.',
            request: {
                id: updatedRequest.id,
                firstName: updatedRequest.firstName,
                lastName: updatedRequest.lastName,
                email: updatedRequest.email,
                campus: updatedRequest.campus,
                invitationExpiresAt: updatedRequest.invitationExpiresAt,
            },
        });

    } catch (error) {
        console.error('ACCEPT BDS ERROR:', error);

        return res.status(500).json({
            message: 'Something went wrong.',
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
