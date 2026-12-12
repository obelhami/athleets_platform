import express from 'express';
import { createGroup, addTeamToGroup, removeTeamFromGroup } from '../controllers/group.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';


const router = express.Router();

router.post('/', authenticate, authorize('SUPER_USER', 'BDS'), createGroup);
router.post('/:groupId/teams', authenticate, authorize('SUPER_USER', 'BDS'), addTeamToGroup);
router.delete('/:groupId/teams/:teamId', authenticate, authorize('SUPER_USER', 'BDS'), removeTeamFromGroup);

export default router;