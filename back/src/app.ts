import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import documentRoutes from './routes/document.routes';
import settingsRoutes from './routes/settings.routes';
import presetRoutes from './routes/presets.routes';
import { db } from './db';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Montage des routes RESTful
app.use('/api/documents', documentRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/presets', presetRoutes);

app.get('/', async (req, res) => {
    res.json({ status: 'API DocuMind en ligne 🚀' });
});

app.listen(PORT, () => {
    console.log(`\n🚀 Serveur RESTful démarré sur http://localhost:${PORT}`);
});