import { prisma } from '../lib/prisma.js';
import { generateInvitationToken } from '../utils/token.js';
import { sendBDSInvitation } from '../services/emailService.js';
import { isValidUuid } from '../utils/teamAuthorization.js';

function getBDSRequestStatus(request) {
    if (request.invitationUsedAt) {
        return 'ACTIVATED';
    }
    if (request.invitationTokenHash) {
        if (request.invitationExpiresAt && request.invitationExpiresAt < new Date()) {
            return 'EXPIRED';
        }
        return 'INVITED';
    }
    return 'PENDING';
}

export async function getDashboardOverview(req, res) {
    try {
        const [
            totalBDSAccounts,
            pendingBDSRequests,
            awaitingActivationBDS,
            totalTournaments,
            recentTournaments,
        ] = await Promise.all([
            prisma.user.count({
                where: { role: 'BDS', status: 'ACTIVE' },
            }),
            prisma.bDSTemp.count({
                where: {
                    invitationTokenHash: null,
                    invitationUsedAt: null,
                },
            }),
            prisma.bDSTemp.count({
                where: {
                    invitationTokenHash: { not: null },
                    invitationUsedAt: null,
                },
            }),
            prisma.tournament.count(),
            prisma.tournament.findMany({
                take: 5,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    name: true,
                    campus: true,
                    format: true,
                    status: true,
                    teamCount: true,
                    startDate: true,
                    createdAt: true,
                    bds: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            email: true,
                        },
                    },
                },
            }),
        ]);

        return res.status(200).json({
            stats: {
                totalBDSAccounts,
                pendingBDSRequests,
                awaitingActivationBDS,
                totalTournaments,
            },
            recentTournaments,
        });
    } catch (error) {
        console.error('ADMIN OVERVIEW ERROR:', error);
        return res.status(500).json({
            message: 'Failed to load admin dashboard overview.',
        });
    }
}

export async function getBDSRequests(req, res) {
    try {
        const rows = await prisma.bDSTemp.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                campus: true,
                phoneNumber: true,
                invitationTokenHash: true,
                invitationExpiresAt: true,
                invitationUsedAt: true,
                createdAt: true,
            },
        });

        const requests = rows.map(({ invitationTokenHash, ...rest }) => ({
            ...rest,
            invited: Boolean(invitationTokenHash),
            status: getBDSRequestStatus({ ...rest, invitationTokenHash }),
        }));

        return res.status(200).json({ requests });
    } catch (error) {
        console.error('GET BDS REQUESTS ERROR:', error);
        return res.status(500).json({
            message: 'Failed to fetch BDS registration requests.',
        });
    }
}

export async function getApprovedBDS(req, res) {
    try {
        const accounts = await prisma.user.findMany({
            where: { role: 'BDS' },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                campus: true,
                phoneNumber: true,
                status: true,
                createdAt: true,
                _count: {
                    select: {
                        managedTournaments: true,
                    },
                },
            },
        });

        return res.status(200).json({ accounts });
    } catch (error) {
        console.error('GET APPROVED BDS ERROR:', error);
        return res.status(500).json({
            message: 'Failed to fetch approved BDS accounts.',
        });
    }
}

export async function acceptBDSRequest(req, res) {
    try {
        const id = isValidUuid(req.params.id);
        if (!id) {
            return res.status(400).json({
                message: 'Invalid BDS request ID.',
            });
        }

        // 1. Find pending BDS request
        const request = await prisma.bDSTemp.findUnique({
            where: { id },
        });

        if (!request) {
            return res.status(404).json({
                message: 'BDS request not found.',
            });
        }

        // 2. Prevent duplicate acceptance or already-activated accounts
        if (request.invitationUsedAt) {
            return res.status(409).json({
                message: 'This BDS request has already been accepted and activated.',
            });
        }

        const hasActiveInvitation =
            Boolean(request.invitationTokenHash) &&
            (!request.invitationExpiresAt || request.invitationExpiresAt > new Date());

        if (hasActiveInvitation) {
            return res.status(409).json({
                message: 'An active invitation has already been sent for this BDS request.',
            });
        }

        const existingUser = await prisma.user.findUnique({
            where: { email: request.email },
            select: { id: true },
        });

        if (existingUser) {
            return res.status(409).json({
                message: 'A user account with this email already exists.',
            });
        }

        // 3. Generate invitation token
        const { token, tokenHash } = generateInvitationToken();

        // 4. Set expiration (24 hours)
        const expiresAt = new Date(
            Date.now() + 24 * 60 * 60 * 1000
        );

        // 5. Save invitation hash and expiration
        const updatedRequest = await prisma.bDSTemp.update({
            where: { id },
            data: {
                invitationTokenHash: tokenHash,
                invitationExpiresAt: expiresAt,
                invitationUsedAt: null,
            },
        });

        // 6. Send invitation email (revert token state if email delivery fails)
        try {
            await sendBDSInvitation(
                updatedRequest.email,
                updatedRequest.firstName,
                token
            );
        } catch (emailError) {
            await prisma.bDSTemp.update({
                where: { id },
                data: {
                    invitationTokenHash: request.invitationTokenHash,
                    invitationExpiresAt: request.invitationExpiresAt,
                    invitationUsedAt: request.invitationUsedAt,
                },
            });
            throw emailError;
        }

        // 7. Return success
        return res.status(200).json({
            message: 'BDS request accepted. Invitation email sent successfully.',
            request: {
                id: updatedRequest.id,
                firstName: updatedRequest.firstName,
                lastName: updatedRequest.lastName,
                email: updatedRequest.email,
                campus: updatedRequest.campus,
                phoneNumber: updatedRequest.phoneNumber,
                invitationExpiresAt: updatedRequest.invitationExpiresAt,
                createdAt: updatedRequest.createdAt,
                invited: true,
                status: 'INVITED',
            },
        });

    } catch (error) {
        console.error('ACCEPT BDS ERROR:', error);

        return res.status(500).json({
            message: 'Something went wrong while accepting the BDS request.',
        });
    }
}

export async function deleteBDSRequest(req, res) {
    try {
        const id = isValidUuid(req.params.id);
        if (!id) {
            return res.status(400).json({
                message: 'Invalid BDS request ID.',
            });
        }

        const request = await prisma.bDSTemp.findUnique({
            where: { id },
        });

        if (!request) {
            return res.status(404).json({
                message: 'BDS request not found.',
            });
        }

        if (request.invitationUsedAt) {
            return res.status(400).json({
                message: 'Activated BDS accounts cannot be deleted from pending requests.',
            });
        }

        await prisma.bDSTemp.delete({
            where: { id },
        });

        return res.status(200).json({
            message: 'BDS request rejected successfully.',
        });

    } catch (error) {
        console.error('DELETE BDS REQUEST ERROR:', error);

        return res.status(500).json({
            message: 'Something went wrong while deleting the BDS request.',
        });
    }
}
