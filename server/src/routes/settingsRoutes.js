import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import { getAllSettings, getSettingByKey, updateSetting } from '../controllers/settingsController.js';

const router = express.Router();
router.use(protect);

router.get('/', getAllSettings);
router.get('/:key', getSettingByKey);
router.patch('/:key', requireRole('owner'), updateSetting);

export default router;
