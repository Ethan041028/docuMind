require('dotenv').config();

async function listModels() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) { console.error("Pas de clé dans .env"); return; }

  console.log("🔍 Demande de la liste officielle via HTTP...");
  
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
    const data = await response.json();

    if (data.error) {
        console.error("❌ ERREUR API :", data.error.message);
    } else if (data.models) {
        console.log("✅ MODÈLES DISPONIBLES POUR TA CLÉ :");
        data.models.forEach(m => {
            // On affiche seulement ceux qui font du "generateContent"
            if (m.supportedGenerationMethods.includes("generateContent")) {
                console.log(`👉 ${m.name.replace('models/', '')}`);
            }
        });
    } else {
        console.log("⚠️ Aucune liste reçue (réponse vide).");
    }
  } catch (error) {
    console.error("❌ Erreur réseau :", error);
  }
}

listModels();