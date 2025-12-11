import { Router } from 'express';
import { getSettings, updateSettings, learnCategory } from '../controllers/settings.controller';

const router = Router();

// Définition des endpoints pour /api/settings
router.get('/', getSettings);
router.post('/', updateSettings);
router.post('/learn', learnCategory);

export default router;