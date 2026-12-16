import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

interface AssistantRequestBody {
  message?: string;
  driverName?: string;
  hasParkingSpot?: boolean;
  preferredMapApp?: "google" | "yandex";
  history?: Array<{ role: "user" | "assistant"; text: string }>;
}

const VALID_ACTIONS = [
  "none",
  "youtube",
  "ytmusic",
  "tv",
  "radio",
  "maps",
  "park_here",
  "where_is_car",
  "apps",
  "settings",
  "whatsapp",
  "cockpit",
  "dark_mode",
  "light_mode",
] as const;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  // Healthcheck
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "endcar-assistant" });
  });

  // Conversational Endam Voice Assistant powered by Gemini Interactions API
  app.post("/api/assistant", async (req, res) => {
    const body = (req.body || {}) as AssistantRequestBody;
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!message) {
      res.status(400).json({ error: "Mesaj boş olamaz." });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: "Sunucu GEMINI_API_KEY yapılandırılmamış." });
      return;
    }

    const driver = (body.driverName || "").trim() || "Sürücü";
    const mapLabel = body.preferredMapApp === "yandex" ? "Yandex Haritalar" : "Google Haritalar";
    const parkInfo = body.hasParkingSpot
      ? "Sürücünün kayıtlı bir park konumu mevcut."
      : "Henüz kayıtlı bir park konumu yok.";

    const recentHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .map((h) => `${h.role === "user" ? driver : "Endam"}: ${String(h.text || "").slice(0, 240)}`)
          .join("\n")
      : "";

    const systemInstruction = [
      `Sen ENDCAR araç multimedya sisteminin akıcı, nazik, zeki ve doğal konuşan Türkçe sesli asistanı Endam'sın.`,
      `Sürücünün adı: ${driver}. Varsayılan harita uygulaması: ${mapLabel}. ${parkInfo}`,
      `Yanıtların araç içinde sesli okunacağı için kısa (1-3 cümle), akıcı, samimi ve doğal Türkçe olsun; asla markdown, yıldız, madde işareti veya emoji kullanma.`,
      `Eğer sürücü YouTube, YT Müzik, Canlı TV, Radyo, Harita, Park Etme ("park ettim" / "park yerini kaydet"), "Arabam nerede", WhatsApp, Uygulamalar, Ayarlar, Ana Ekran (Kokpit), Gece Modu veya Gündüz Modu isterse uygun action alanını seç.`,
      `Sohbet, yol tarifi bilgisi, genel sorular, hava durumu tavsiyesi, sürüş önerisi veya pratik bilgi sorularında action olarak "none" seç ve doğrudan yardımcı yanıt ver.`,
      `Eğer sürücü belirli bir video, şarkı, kanal veya radyo istasyonu istiyorsa query alanına o ismi yaz.`,
    ].join(" ");

    const fullPrompt = recentHistory
      ? `Önceki sohbet:\n${recentHistory}\n\nYeni söz: ${message}`
      : message;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: fullPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              reply: {
                type: "string",
                description: "Doğal, akıcı Türkçe sesli yanıt (emoji ve markdown yok).",
              },
              action: {
                type: "string",
                enum: [...VALID_ACTIONS],
                description: "Çalıştırılacak kokpit eylemi veya sohbet için none.",
              },
              query: {
                type: "string",
                description: "Varsa istasyon, kanal, uygulama veya video adı.",
              },
            },
            required: ["reply", "action"],
          },
        },
      });

      const raw = (interaction.output_text || "").trim();
      let parsed: { reply?: string; action?: string; query?: string } = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = { reply: raw || "Sizi anladım.", action: "none" };
      }

      const action = VALID_ACTIONS.includes(parsed.action as (typeof VALID_ACTIONS)[number])
        ? parsed.action
        : "none";

      res.json({
        reply: (parsed.reply || "Sizi dinliyorum.").trim(),
        action,
        query: typeof parsed.query === "string" ? parsed.query.trim() : "",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Asistan yanıtı alınamadı.";
      res.status(502).json({ error: msg });
    }
  });

  if (!isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build missing");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ENDCAR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
