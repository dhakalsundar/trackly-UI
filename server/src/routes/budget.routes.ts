import { Router } from 'express';
import * as controller from '../controllers/budget.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { updateBudgetSchema } from '../validators/budget.validators';

const router = Router();

router.use(requireAuth);
router.get('/', controller.get);
router.put('/', validate(updateBudgetSchema), controller.update);

export default router;
