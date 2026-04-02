import { GoogleGenAI, Type } from "@google/genai";
import { Question, GameConfig } from "../types";

const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateQuestions(config: GameConfig): Promise<Question[]> {
  const model = "gemini-3.1-flash-lite-preview";
    const prompt = `Hãy soạn ${config.questionCount} câu hỏi trắc nghiệm cho trò chơi Rung Chuông Vàng.
  Môn học: ${config.subject}
  Chủ đề: ${config.topic || 'Tổng hợp'}
  Khối lớp: ${config.grade}
  Độ khó: ${config.difficulty}
  Yêu cầu: Câu hỏi hay, kiến thức chuẩn THPT, có giải thích chi tiết.
  Định dạng trả về là một mảng JSON các đối tượng có cấu trúc:
  {
    "id": số thứ tự,
    "type": "MULTIPLE_CHOICE",
    "content": "nội dung câu hỏi",
    "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
    "answer": "đáp án đúng (ví dụ: A)",
    "explanation": "giải thích tại sao"
  }`;

  try {
    const response = await genAI.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.NUMBER },
              type: { type: Type.STRING, enum: ["MULTIPLE_CHOICE"] },
              content: { type: Type.STRING },
              options: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              answer: { type: Type.STRING },
              explanation: { type: Type.STRING }
            },
            required: ["id", "type", "content", "answer", "explanation"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];
    return JSON.parse(text);
  } catch (error) {
    console.error("Error generating questions:", error);
    return [];
  }
}
