import { Router } from 'express';
import * as controller from '../controllers/service.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.use(requireAuth);
router.get('/', controller.list);

export default router;
