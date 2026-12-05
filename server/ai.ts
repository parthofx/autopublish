import { GoogleGenAI, Type } from '@google/genai';
import type { AiIdeaItem } from '../src/shared/types';

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Add your Gemini API key in Settings -> Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateTopicIdeas(categoryName: string, focusNote: string): Promise<AiIdeaItem[]> {
  const ai = getAiClient();
  const prompt = `Generate 5 original, factual, non-sensational educational article topic ideas for an independent technical publication in the category "${categoryName}".${
    focusNote ? ` Editorial focus: ${focusNote}.` : ''
  } Keep topics concrete, evergreen, and informative.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a senior managing editor for an educational and technical magazine. Produce clear, accurate, non-clickbait topic proposals.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING, description: 'Clear article headline or topic title.' },
            angle: { type: Type.STRING, description: '1-2 sentence editorial angle explaining reader value.' },
            categorySlug: { type: Type.STRING, description: 'Matching kebab-case category slug.' },
            targetKeywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 concise SEO keywords.',
            },
          },
          required: ['topic', 'angle', 'categorySlug', 'targetKeywords'],
        },
      },
    },
  });

  const raw = (response.text ?? '[]').trim();
  return JSON.parse(raw) as AiIdeaItem[];
}

export interface GeneratedDraftPayload {
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  keywords: string[];
  tags: string[];
  content: string;
}

export async function generateStructuredArticle(input: {
  topic: string;
  categoryName: string;
  tone?: string;
  targetKeywords?: string[];
}): Promise<GeneratedDraftPayload> {
  const ai = getAiClient();
  const keywordHint = input.targetKeywords?.length ? ` Target keywords: ${input.targetKeywords.join(', ')}.` : '';
  const toneHint = input.tone ? ` Tone: ${input.tone}.` : ' Tone: measured, analytical, educational journalism.';

  const prompt = `Write a complete, original, well-structured educational article on the topic: "${input.topic}" for the "${input.categoryName}" section.${toneHint}${keywordHint}

Requirements:
- Write at least 350 words of substantive prose organized with "## " section headings and clean paragraphs.
- Do not include placeholder text like [insert ...] or "Lorem ipsum".
- Write a crisp 1-2 sentence excerpt.
- Write an SEO metaTitle (50-65 chars) and metaDescription (110-155 chars).
- Return 4-6 specific keywords and 1-3 concise tags.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are an experienced technical journalist. Produce accurate, clear, well-structured educational articles with clean markdown headings (##) and zero hype.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          metaTitle: { type: Type.STRING },
          metaDescription: { type: Type.STRING },
          excerpt: { type: Type.STRING },
          keywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          content: { type: Type.STRING },
        },
        required: ['title', 'metaTitle', 'metaDescription', 'excerpt', 'keywords', 'tags', 'content'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as GeneratedDraftPayload;
}
