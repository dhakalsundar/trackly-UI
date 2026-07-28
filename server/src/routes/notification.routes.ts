import { Router } from 'express';
import * as controller from '../controllers/notification.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { updatePreferencesSchema } from '../validators/notification.validators';

const router = Router();

router.use(requireAuth);

router.get('/', controller.list);
router.get('/preferences', controller.getPreferences);
router.patch('/preferences', validate(updatePreferencesSchema), controller.updatePreferences);
router.post('/read-all', controller.readAll);
router.post('/test', controller.test);
router.patch('/:id/read', controller.markRead);
router.delete('/:id', controller.remove);

export default router;
