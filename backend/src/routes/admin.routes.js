import express from 'express';

import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { acceptBDSRequest, deleteBDSRequest } from '../controllers/admin.controller.js';

const router = express.Router();

router.delete('/bds/:id', authenticate, authorize('SUPER_USER'), deleteBDSRequest);
router.post('/bds/:id/accept', authenticate, authorize('SUPER_USER'), acceptBDSRequest);

export default router;