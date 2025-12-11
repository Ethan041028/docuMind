import { Router } from 'express';
import multer from 'multer';
import { getDocuments, uploadDocument, deleteDocument, downloadDocument, chatWithDocument, searchDocumentsSmart, updateDocumentCategory } from '../controllers/document.controller'; 


const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get('/', getDocuments);
router.post('/', upload.single('file'), uploadDocument);
router.delete('/:id', deleteDocument);
router.get('/:id/download', downloadDocument);
router.post('/:id/chat', chatWithDocument);
router.post('/search-intent', searchDocumentsSmart);
router.patch('/:id', updateDocumentCategory); // Ajoute cette ligne

export default router;