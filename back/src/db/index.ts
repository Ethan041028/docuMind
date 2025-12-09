// server/src/db/index.ts
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// Vérification que l'URL est bien la
if (!process.env.DATABASE_URL) {
  throw new Error('❌ DATABASE_URL manquante dans le fichier .env');
}

// Création du pool de connexion (Optimisé pour le web)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false, // Nécessaire pour Supabase en prod parfois
  },
});

// Petit log pour dire que ça se connecte
pool.on('connect', () => {
  console.log('✅ Connecté à la base de données Supabase');
});

pool.on('error', (err) => {
  console.error('❌ Erreur inattendue sur le client PG', err);
  process.exit(-1);
});

export const db = pool;