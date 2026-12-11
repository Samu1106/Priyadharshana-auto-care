import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  getJobCards,
  getJobCardById,
  updateMilestone,
  assignMechanic,
  getMyJobCards,
  partsRequest,
  cancelPartsRequest,
  previewPartsApprovalViaToken,
  approvePartsViaToken,
  approvePartsInApp,
  addTasks,
  updateTaskStatus
} from '../controllers/jobCardController.js';

const router = express.Router();

// ── Public route (no auth) — email token approval ──────────────────────────
// Must be before router.use(protect) so it's accessible without a session cookie
router.get('/approve-parts/:token/preview', previewPartsApprovalViaToken);
router.get('/approve-parts/:token', approvePartsViaToken);

// All routes below require authentication
router.use(protect);

// Customer: their own job cards summary
router.get('/my', getMyJobCards);

// All roles: list job cards (role-filtered inside controller)
router.get('/', getJobCards);

// All roles: single job card (access-checked inside controller)
router.get('/:id', getJobCardById);

// Mechanic + Owner: update milestone
router.patch('/:id/milestone', requireRole('employee', 'owner'), updateMilestone);

// Owner: assign mechanic
router.patch('/:id/assign', requireRole('owner'), assignMechanic);

// Mechanic + Owner: request parts approval
router.patch('/:id/parts-request', requireRole('employee', 'owner'), partsRequest);

// Mechanic + Owner: cancel a pending parts request
router.delete('/:id/parts-request', requireRole('employee', 'owner'), cancelPartsRequest);

// Mechanic + Owner: approve/reject parts in-app
router.patch('/:id/approve-parts', requireRole('customer', 'owner'), approvePartsInApp);

// ─── ALGORITHMIC FEATURE ROUTES ───
// Mechanic + Owner: add tasks to a job card
router.post('/:id/tasks', requireRole('employee', 'owner'), addTasks);

// Mechanic + Owner: update task status (triggers algorithm calculation)
router.patch('/:id/tasks/:taskId', requireRole('employee', 'owner'), updateTaskStatus);

export default router;
