import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'; 
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

// Vérification de sécurité
if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_ENDPOINT) {
  throw new Error("❌ Configuration R2 manquante dans le .env");
}

// Initialisation du client S3 (compatible R2)
const s3Client = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

/**
 * Upload un fichier vers Cloudflare R2
 * @param file Le fichier reçu via Multer
 * @returns La "clé" (chemin) du fichier stocké
 */
export const uploadFileToR2 = async (file: Express.Multer.File): Promise<string> => {
  // 1. Générer un nom de fichier unique et propre
  // Ex: "uploads/2024/uuid-originalName.pdf"
  const fileExtension = file.originalname.split('.').pop();
  const uniqueFileName = `${uuidv4()}.${fileExtension}`;
  const storageKey = `uploads/${uniqueFileName}`;

  // 2. Préparer la commande d'envoi
  const command = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: storageKey,
    Body: file.buffer, // Le contenu binaire du fichier
    ContentType: file.mimetype, // ex: application/pdf
  });

  try {
    // 3. Envoyer
    await s3Client.send(command);
    console.log(`✅ Fichier uploadé avec succès : ${storageKey}`);
    return storageKey;
  } catch (error) {
    console.error("❌ Erreur lors de l'upload R2:", error);
    throw new Error("Impossible d'uploader le fichier sur le stockage distant.");
  }
};

export const getPresignedDownloadUrl = async (key: string): Promise<string> => {
    const command = new GetObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key,
    });

    // Génère une URL valide pendant 1 heure (3600 secondes)
    return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
};