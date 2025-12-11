import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settings.controller';

const router = Router();

// Définition des endpoints pour /api/settings
router.get('/', getSettings);
router.post('/', updateSettings);

export default router;