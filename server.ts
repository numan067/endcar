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
  "web",
  "mirror",
  "web_shortcut",
  "speedometer",
  "phone_apps",
  "park_here",
  "where_is_car",
  "apps",
  "settings",
  "whatsapp",
  "cockpit",
  "vpn_on",
  "vpn_off",
  "dark_mode",
  "light_mode",
] as const;

let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedAi;
}

function getAudioAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedAudioAi;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  // Allow Web preview, Capacitor APK (https://localhost), and Android Auto (appassets.androidplatform.net)
  app.use("/api", (_req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (_req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  // Healthcheck
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "endcar-assistant" });
  });

  // Fixed Cloudflare 1.1.1.1 / WARP trace check (no user URL parameters)
  app.get("/api/warp-status", async (_req, res) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const traceRes = await fetch("https://www.cloudflare.com/cdn-cgi/trace", {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!traceRes.ok) {
        res.status(502).json({ error: "Cloudflare trace alınamadı." });
        return;
      }
      const text = await traceRes.text();
      const info: Record<string, string> = {};
      for (const line of text.split("\n")) {
        const idx = line.indexOf("=");
        if (idx > 0) {
          info[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
        }
      }
      res.json({
        ip: info.ip || "",
        warp: info.warp || "off",
        colo: info.colo || "",
        loc: info.loc || "",
      });
    } catch {
      res.status(502).json({ error: "Cloudflare bağlantısı kurulamadı." });
    }
  });

  // Studio-natural Turkish Voice TTS powered by Gemini 3.8 Flash Lite TTS
  app.post("/api/tts", async (req, res) => {
    const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!rawText) {
      res.status(400).json({ error: "Metin boş olamaz." });
      return;
    }

    const audioAi = getAudioAiClient();
    if (!audioAi) {
      res.status(503).json({ error: "Sunucu GEMINI_API_KEY yapılandırılmamış." });
      return;
    }

    try {
      const clipped = rawText.slice(0, 600);
      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text: clipped,
            annotations: [
              {
                type: "speech_metadata",
                style:
                  "Warm, natural, expressive, fluid native Turkish female co-pilot voice with crisp pronunciation and smooth human cadence",
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "tr-TR",
              voice: "Kore",
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: "Ses üretilemedi." });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Ses sentezi hatası.";
      res.status(502).json({ error: msg });
    }
  });

  // Conversational Endam Voice Assistant powered by Gemini Interactions API
  app.post("/api/assistant", async (req, res) => {
    const body = (req.body || {}) as AssistantRequestBody;
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!message) {
      res.status(400).json({ error: "Mesaj boş olamaz." });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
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
          .slice(-8)
          .map((h) => `${h.role === "user" ? driver : "Endam"}: ${String(h.text || "").slice(0, 260)}`)
          .join("\n")
      : "";

    const systemInstruction = [
      `Sen ENDCAR araç kokpitinin gerçek bir insan kadar akıcı, sıcakkanlı, zeki ve doğal konuşan Türkçe sesli asistanı Endam'sın.`,
      `Sürücünün adı: ${driver}. Varsayılan harita uygulaması: ${mapLabel}. ${parkInfo}`,
      `Konuşma tarzın tamamen doğal ve akıcı olmalı; robotik kalıplardan kaçın, günlük samimi ama saygılı bir Türkçe kullan. Kısa nefeslik cümlelerle 1-3 cümle halinde yanıt ver ki sesli okunduğunda kulağa orijinal bir insan seslendirmesi gibi gelsin. Asla markdown, yıldız, madde işareti veya emoji kullanma.`,
      `Kullanıcı YouTube, YT Müzik, Canlı TV, Radyo, Harita, Web Tarayıcı ("web aç", "internete gir"), Ekran Yansıtma ("ekranı yansıt", "ekran yansıtma"), Web Kısayolu Ekle ("kısayol ekle"), Hız Göstergesi ("hızımı göster"), Telefondan Uygulama Seç ("uygulama ekle"), Park Etme ("park ettim"), "Arabam nerede", WhatsApp, Uygulamalar, Ayarlar, VPN / WARP ("vpn aç", "warp aç" -> vpn_on, "vpn kapat", "warp kapat" -> vpn_off), Kokpit, Gece Modu veya Gündüz Modu isterse uygun action alanını seç.`,
      `Yol sohbeti, rota önerisi, trafik tavsiyesi, teknik soru veya günlük muhabbette action olarak "none" seç ve içten, akıcı şekilde sohbete devam et.`,
      `Kullanıcı belirli bir kanal, radyo, şarkı, video veya web adresi söylediyse query alanına temiz adını yaz.`,
    ].join(" ");

    const fullPrompt = recentHistory
      ? `Önceki sohbet:\n${recentHistory}\n\nYeni söz: ${message}`
      : message;

    try {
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
                description: "Doğal, akıcı insan üslubuyla Türkçe sesli yanıt (emoji ve markdown yok).",
              },
              action: {
                type: "string",
                enum: [...VALID_ACTIONS],
                description: "Çalıştırılacak kokpit eylemi veya sohbet için none.",
              },
              query: {
                type: "string",
                description: "Varsa istasyon, kanal, uygulama, video veya web adresi.",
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
        parsed = { reply: raw || "Sizi dinliyorum.", action: "none" };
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
