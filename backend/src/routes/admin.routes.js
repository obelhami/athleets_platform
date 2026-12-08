import express from 'express';

import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import {
    acceptBDSRequest,
    deleteBDSRequest,
    getApprovedBDS,
    getBDSRequests,
    getDashboardOverview,
} from '../controllers/admin.controller.js';

const router = express.Router();

router.use(authenticate, authorize('SUPER_USER'));

router.get('/overview', getDashboardOverview);
router.get('/bds/requests', getBDSRequests);
router.get('/bds/accounts', getApprovedBDS);
router.delete('/bds/:id', deleteBDSRequest);
router.post('/bds/:id/accept', acceptBDSRequest);

export default router;