import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function hasConfiguredApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI | null {
  if (!hasConfiguredApiKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/ai/status', (_req, res) => {
    res.json({ available: hasConfiguredApiKey() });
  });

  app.post('/api/ai/explain', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Tính năng giải thích sâu bằng AI chưa được kích hoạt vì chưa có khóa API trên máy chủ. Ứng dụng vẫn hoạt động đầy đủ 100% ngoại tuyến bằng dữ liệu từ PDF.',
      });
      return;
    }

    const { prompt, options, correctAnswer, explanation, chapterTitle, userChoice } =
      req.body ?? {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Thiếu nội dung câu hỏi.' });
      return;
    }

    const safeOptions = Array.isArray(options)
      ? options
          .slice(0, 4)
          .map((o, i) => `${String.fromCharCode(97 + i)}. ${String(o ?? '')}`)
          .join('\n')
      : '';

    const userMessage = [
      chapterTitle ? `Chủ đề: ${String(chapterTitle)}` : '',
      `Câu hỏi: ${prompt.trim()}`,
      safeOptions ? `Các lựa chọn:\n${safeOptions}` : '',
      correctAnswer ? `Đáp án đúng theo giáo trình/PDF: ${String(correctAnswer)}` : '',
      userChoice ? `Sinh viên vừa chọn: ${String(userChoice)}` : '',
      explanation ? `Giải thích tóm tắt trong PDF: ${String(explanation)}` : '',
      '',
      'Hãy giải thích sâu hơn ngắn gọn, súc tích bằng tiếng Việt cho sinh viên kỹ thuật gồm 3 ý:',
      '1. Bản chất vật liệu học & lý do đáp án đúng.',
      '2. Phân biệt bẫy / lý do các phương án gây nhiễu dễ nhầm.',
      '3. Mẹo nhớ nhanh 1 dòng khi vào phòng thi (ưu tiên dùng ký hiệu Fe₃C, α, γ, δ, °C).',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userMessage,
        system_instruction:
          'Bạn là giảng viên môn Vật liệu học giàu kinh nghiệm, giải thích dễ hiểu, chính xác, súc tích bằng tiếng Việt, không dùng văn phong lan man hay lời chào dài dòng. Sử dụng đúng ký hiệu kỹ thuật (Fe₃C, α, γ, δ, °C, ≤, ≥, HB, HRC, HRB, HV). Không bao giờ bịa đáp án trái với dữ liệu PDF.',
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({
          error: 'Không nhận được nội dung giải thích từ dịch vụ AI. Vui lòng thử lại.',
        });
        return;
      }

      res.json({ explanation: text });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('AI explain error:', message);
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Dịch vụ AI tạm vượt hạn mức lượt gọi. Vui lòng thử lại sau ít phút.',
        });
        return;
      }
      if (message.includes('403') || message.includes('API_KEY_INVALID')) {
        res.status(401).json({
          error: 'Khóa API chưa hợp lệ hoặc thiếu quyền truy cập. Kiểm tra lại trong Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error: 'Đã xảy ra lỗi khi tạo giải thích nâng cao. Bạn vẫn có thể xem phần giải thích gốc từ PDF.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
