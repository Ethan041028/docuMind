require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

async function check() {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  
  console.log("🔍 Interrogation de Google...");
  
  try {
    // On demande la liste brute des modèles accessibles
    const modelResponse = await genAI.getGenerativeModel({ model: "gemini-1.5-flash" }).apiKey; 
    // Petite astuce pour accéder à la config, mais la vraie méthode est via l'instance globale si dispo, 
    // ou plus simplement, on va forcer une erreur pour voir, mais faisons propre :
    
    // Méthode officielle pour lister les modèles (parfois cachée dans le SDK)
    // On va faire plus simple : on va tester les 3 noms les plus probables un par un.
    
    const candidates = [
        "gemini-1.5-flash",
        "gemini-1.5-flash-001",
        "gemini-1.5-flash-002",
        "gemini-1.5-flash-8b",
        "gemini-pro",
        "gemini-1.0-pro"
    ];

    console.log("------------------------------------------------");
    for (const modelName of candidates) {
        process.stdout.write(`Test de [${modelName}] ... `);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("Test rapidité");
            console.log("✅ OK !");
        } catch (e) {
            if (e.message.includes("404")) console.log("❌ Introuvable (404)");
            else if (e.message.includes("429")) console.log("⚠️ Trop de requêtes (429) - Mais il existe !");
            else console.log("❌ Erreur autre: " + e.message.split(':')[0]);
        }
    }
    console.log("------------------------------------------------");

  } catch (e) {
    console.error("Erreur script:", e);
  }
}

check();