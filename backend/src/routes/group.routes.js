import express from 'express';
import { createGroup, addTeamToGroup } from '../controllers/group.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';


const router = express.Router();

router.post('/', authenticate, authorize('SUPER_USER', 'BDS'), createGroup);
router.post('/:groupId/teams', authenticate, authorize('SUPER_USER', 'BDS'), addTeamToGroup);

export default router;