import express from 'express';
import { createGroup } from '../controllers/group.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';


const router = express.Router();

router.post('/', authenticate, authorize('SUPER_USER', 'BDS'), createGroup);

export default router;