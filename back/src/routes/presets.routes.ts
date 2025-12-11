import { Router } from 'express';
import { getAllPresets, createPreset, deletePreset, updatePreset } from '../controllers/presets.controller';

const router = Router();

router.get('/', getAllPresets);
router.post('/', createPreset);
router.delete('/:id', deletePreset);
router.put('/:id', updatePreset);

export default router;