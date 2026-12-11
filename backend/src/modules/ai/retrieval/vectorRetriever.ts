import mongoose from 'mongoose';
import { AiVectorModel } from '../../../models/AiVector.model';
import { ensureSystemSeedData } from '../../../services/seed.service';
import { generateEmbedding } from '../providers/gemini.provider';

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function lexicalScore(query: string, docText: string, tags: string[]): number {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
  if (words.length === 0) return 0;
  const hay = `${docText} ${tags.join(' ')}`.toLowerCase();
  let hits = 0;
  for (const w of words) {
    if (hay.includes(w)) hits++;
  }
  return hits / words.length;
}

export async function retrieveRelevantKnowledge(
  userId: string,
  query: string,
  problemCodes: string[],
  topK = 3
) {
  await ensureSystemSeedData();

  // Strictly enforce userId isolation before building context (PDF 05)
  const candidates = await AiVectorModel.find({
    $or: [
      { scope: 'system_playbook' },
      { scope: 'user', userId: new mongoose.Types.ObjectId(userId) }
    ]
  })
    .limit(40)
    .lean();

  if (candidates.length === 0) return [];

  const hasEmbeddings = candidates.some(
    (doc) => Array.isArray(doc.embedding) && doc.embedding.length > 0
  );
  const queryEmbedding = hasEmbeddings ? await generateEmbedding(query) : null;
  const augmentedQuery = `${query} ${problemCodes.join(' ').toLowerCase()}`;

  const scored = candidates.map((doc) => {
    const vecScore =
      queryEmbedding && Array.isArray(doc.embedding) && doc.embedding.length > 0
        ? cosineSimilarity(queryEmbedding, doc.embedding)
        : 0;
    const lex = lexicalScore(augmentedQuery, `${doc.title} ${doc.text}`, doc.tags || []);
    return {
      sourceType: doc.sourceType,
      title: doc.title,
      text: doc.text,
      score: vecScore > 0 ? vecScore * 0.65 + lex * 0.35 : lex
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
