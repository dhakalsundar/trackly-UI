import { Router } from 'express';
import multer from 'multer';
import * as controller from '../controllers/subscription.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  bulkActionSchema,
  createSubscriptionSchema,
  updateSubscriptionSchema,
} from '../validators/subscription.validators';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

const router = Router();

router.use(requireAuth);

// Static/specific routes before parameterised ones.
router.get('/', controller.list);
router.get('/upcoming', controller.upcoming);
router.get('/export', controller.exportSubscriptions);
router.post('/import', upload.single('file'), controller.importSubscriptions);
router.post('/bulk', validate(bulkActionSchema), controller.bulk);
router.post('/', validate(createSubscriptionSchema), controller.create);

router.get('/:id', controller.getOne);
router.patch('/:id', validate(updateSubscriptionSchema), controller.update);
router.patch('/:id/pause', controller.pause);
router.patch('/:id/resume', controller.resume);
router.delete('/:id', controller.remove);

export default router;
