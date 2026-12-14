// GET http://localhost:3000/api/ai-status
// Shows which AI the app is using. It NEVER shows the key itself, only whether one was found.
import { MODEL, isDemoMode } from '@/lib/ai';

export async function GET() {
  return Response.json({
    mode: isDemoMode() ? 'DEMO (no key found)' : 'REAL AI',
    model: MODEL,
    geminiKeyFound: Boolean(process.env.GEMINI_API_KEY),
    geminiKeyLooksRight: (process.env.GEMINI_API_KEY || '').startsWith('AIza'),
    anthropicKeyFound: Boolean(process.env.ANTHROPIC_API_KEY),
  });
}