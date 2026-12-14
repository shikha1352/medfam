// Talks to the AI. Imported ONLY by server code, so API keys never reach the browser.
//
// Which AI to use, decided by which key is in .env.local:
//   GEMINI_API_KEY    -> Google Gemini (has a FREE tier)
//   ANTHROPIC_API_KEY -> Anthropic Claude (paid)
//   neither           -> demo mode (sample results)
const PROVIDER = process.env.GEMINI_API_KEY ? 'gemini' : process.env.ANTHROPIC_API_KEY ? 'claude' : 'demo';

export const MODEL =
  PROVIDER === 'gemini' ? process.env.GEMINI_MODEL || 'gemini-2.5-flash'
  : PROVIDER === 'claude' ? process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'
  : 'demo';

export const isDemoMode = () => PROVIDER === 'demo';

// =====================================================================
// LOW LEVEL: send text (and optionally one image) to the AI, get text back
// =====================================================================
export async function askAI({ prompt, imageBase64, mediaType, json = true, maxTokens = 1500 }) {
  if (PROVIDER === 'gemini') {
    const parts = [];
    if (imageBase64) parts.push({ inline_data: { mime_type: mediaType, data: imageBase64 } });
    parts.push({ text: prompt });
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
      }),
    });
    if (!res.ok) {
      console.error('Gemini error', res.status, await res.text());
      throw new Error('AI service error');
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ?? '';
  }

  if (PROVIDER === 'claude') {
    const content = [];
    if (imageBase64) content.push({ type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBase64 } });
    content.push({ type: 'text', text: prompt });
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content }] }),
    });
    if (!res.ok) {
      console.error('AI error', res.status, await res.text());
      throw new Error('AI service error');
    }
    const data = await res.json();
    return data.content?.find((c) => c.type === 'text')?.text ?? '';
  }

  throw new Error('Demo mode: no AI key');
}

// The AI is asked for pure JSON, but we still cut out just the {...} part
export function safeParse(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

// =====================================================================
// AI FEATURE 1: read a prescription photo
// =====================================================================
const SCAN_PROMPT = `You read doctors' prescriptions from Bangladesh (handwritten or printed, English or Bangla).
Extract ONLY the medicines that are actually written. Never guess a medicine that is not visible.

Return ONLY JSON, no other text, in exactly this shape:
{"medicines":[{"name":"","strength":"","form":"tablet|capsule|syrup|injection|drops","pattern":"1+0+1","timing":"after_meal|before_meal|anytime","durationDays":null,"confidence":0.0,"note":""}]}

Rules:
- "pattern" uses the Bangladeshi morning+noon+night format, e.g. "1+0+1". Convert "BD"/"twice daily" to "1+0+1", "TDS"/"thrice daily" to "1+1+1", "OD"/"once daily" to "1+0+0" unless night is written ("0+0+1").
- "খাবারের পরে"/"after meal"/"p.c." -> "after_meal"; "খাবারের আগে"/"before meal"/"a.c." -> "before_meal".
- "durationDays": a number like 7 for "7 days"/"৭ দিন"; null if it says continue/চলবে or nothing is written.
- "confidence": 0 to 1, how sure you are that name, strength AND pattern are all read correctly. Use below 0.8 if any part is hard to read.
- "note": short reason when confidence is low, e.g. "Handwriting unclear". Otherwise "".
- If the image is not a prescription, return {"medicines":[]}.`;

const DEMO_SCAN = [
  { name: 'Napa', strength: '500 mg', form: 'tablet', pattern: '1+0+1', timing: 'after_meal', durationDays: 5, confidence: 0.95, note: '' },
  { name: 'Losartan', strength: '50 mg', form: 'tablet', pattern: '0+0+1', timing: 'after_meal', durationDays: null, confidence: 0.55, note: 'Handwriting unclear' },
  { name: 'Omeprazole', strength: '20 mg', form: 'capsule', pattern: '1+0+1', timing: 'before_meal', durationDays: 14, confidence: 0.9, note: '' },
];

export async function readPrescription(base64, mediaType) {
  if (isDemoMode()) {
    await new Promise((r) => setTimeout(r, 1500));
    return cleanScan(DEMO_SCAN);
  }
  const text = await askAI({ prompt: SCAN_PROMPT, imageBase64: base64, mediaType });
  return cleanScan(safeParse(text)?.medicines ?? []);
}

// NEVER trust AI output blindly: keep only known fields with sane values
function cleanScan(list) {
  const forms = ['tablet', 'capsule', 'syrup', 'injection', 'drops'];
  const timings = ['after_meal', 'before_meal', 'anytime'];
  const patternOk = (p) => /^\d+(\.\d+)?\+\d+(\.\d+)?\+\d+(\.\d+)?$/.test(p);
  return (Array.isArray(list) ? list : [])
    .filter((m) => m && typeof m.name === 'string' && m.name.trim())
    .slice(0, 15)
    .map((m) => {
      const pattern = String(m.pattern ?? '').replace(/\s/g, '');
      return {
        name: m.name.trim().slice(0, 100),
        strength: String(m.strength ?? '').slice(0, 40),
        form: forms.includes(m.form) ? m.form : 'tablet',
        pattern: patternOk(pattern) ? pattern : '',
        timing: timings.includes(m.timing) ? m.timing : 'after_meal',
        durationDays: Number.isInteger(m.durationDays) && m.durationDays > 0 && m.durationDays <= 365 ? m.durationDays : null,
        confidence: typeof m.confidence === 'number' ? Math.max(0, Math.min(1, m.confidence)) : 0.5,
        note: String(m.note ?? '').slice(0, 80),
      };
    });
}
