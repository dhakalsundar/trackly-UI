import { Router } from 'express';
import * as controller from '../controllers/analytics.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.use(requireAuth);
router.get('/summary', controller.summary);
router.get('/by-category', controller.byCategory);
router.get('/trend', controller.trend);
router.get('/top', controller.top);
router.get('/insights', controller.insights);

export default router;
