import express from 'express';

import {
  acceptBDSRequest,
  deleteBDSRequest,
} from '../controllers/admin.controller.js';

const router = express.Router();

router.post('/bds/:id/accept', acceptBDSRequest);

router.delete('/bds/:id', deleteBDSRequest);

export default router;