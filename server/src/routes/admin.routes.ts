import { Router } from 'express';
import * as controller from '../controllers/admin.controller';
import { auditAdmin, requireAdmin, requireSuperadmin } from '../middleware/admin.middleware';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  broadcastSchema,
  roleSchema,
  serviceCreateSchema,
  serviceUpdateSchema,
  suspendSchema,
} from '../validators/admin.validators';

const router = Router();

router.use(requireAuth, requireAdmin, auditAdmin);

router.get('/stats', controller.stats);
router.get('/reports', controller.reports);

// Users
router.get('/users', controller.listUsers);
router.get('/users/:id', controller.userDetail);
router.patch('/users/:id/suspend', validate(suspendSchema), controller.suspendUser);
router.patch('/users/:id/reactivate', validate(suspendSchema), controller.reactivateUser);
router.patch('/users/:id/role', requireSuperadmin, validate(roleSchema), controller.changeRole);
router.post('/users/:id/reset-password', controller.resetUserPassword);
router.delete('/users/:id', requireSuperadmin, controller.deleteUser);

// Services catalog
router.get('/services', controller.listServices);
router.post('/services', validate(serviceCreateSchema), controller.createService);
router.patch('/services/:id', validate(serviceUpdateSchema), controller.updateService);
router.delete('/services/:id', controller.deleteService);

// Broadcast
router.post('/broadcast', validate(broadcastSchema), controller.broadcast);

// Audit logs
router.get('/audit-logs', controller.auditLogs);
router.get('/audit-logs/export', controller.auditLogsCsv);

export default router;
