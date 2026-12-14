'use server';
// Two more AI features:
//   explainMedicine()       -> "What is this medicine for?" in simple Bangla/English
//   getAdherenceInsights()  -> AI finds patterns in the last 14 days and gives kind tips
//
// Safety rules for both:
//   - AI gives GENERAL information only. Never doses, never "stop/change your medicine".
//   - Every answer is labelled "AI-generated" in the app, with "ask your doctor/pharmacist".
//   - We send the AI as little personal data as possible (no names).
import { db } from '@/lib/db';
import { requireAction, memberInFamily } from '@/lib/auth';
import { askAI, safeParse, isDemoMode, MODEL } from '@/lib/ai';
import { todayKey } from '@/lib/doses';

const LANG_NAME = { en: 'simple English', bn: 'simple Bangla (বাংলা), easy for elderly people in Bangladesh' };
const cleanText = (v, max = 220) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanList = (v, max = 4) => (Array.isArray(v) ? v.map((x) => cleanText(x, 160)).filter(Boolean).slice(0, max) : []);

// =====================================================================
// AI FEATURE 2: medicine explainer
// =====================================================================
const DEMO_INFO = {
  en: {
    known: true,
    usedFor: 'Demo mode: a sample explanation. Add a GEMINI_API_KEY to get real information about this medicine.',
    howToTake: ['Take it at the times on your prescription', 'Swallow with a glass of water'],
    commonSideEffects: ['Mild stomach upset', 'Headache'],
    warningSigns: ['Rash, swelling or trouble breathing: get medical help at once'],
    tip: 'Keep your medicines in a cool, dry place away from children.',
  },
  bn: {
    known: true,
    usedFor: 'ডেমো মোড: এটি একটি নমুনা ব্যাখ্যা। আসল তথ্যের জন্য GEMINI_API_KEY যোগ করুন।',
    howToTake: ['প্রেসক্রিপশনে লেখা সময়ে খান', 'এক গ্লাস পানি দিয়ে গিলে খান'],
    commonSideEffects: ['হালকা পেটে অস্বস্তি', 'মাথাব্যথা'],
    warningSigns: ['র‍্যাশ, মুখ ফুলে যাওয়া বা শ্বাসকষ্ট হলে সাথে সাথে ডাক্তারের কাছে যান'],
    tip: 'ওষুধ ঠান্ডা ও শুকনো জায়গায়, শিশুদের নাগালের বাইরে রাখুন।',
  },
};

export async function explainMedicine(medName, lang = 'en') {
  // Must be logged in (protects the AI quota)
  const { error: denied } = await requireAction('viewer');
  if (denied) return { error: denied };
  lang = lang === 'bn' ? 'bn' : 'en';
  const name = cleanText(medName, 100);
  if (!name) return { error: lang === 'bn' ? 'ওষুধের নাম নেই' : 'No medicine name' };
  const key = name.toLowerCase();

  // 1. Already explained before? Use the saved answer (fast + saves free AI quota)
  try {
    const [[row]] = await db.query('SELECT info_json FROM ai_medicine_info WHERE name_key = ? AND lang = ?', [key, lang]);
    if (row) return { info: JSON.parse(row.info_json), cached: true };
  } catch (e) {
    console.warn('ai_medicine_info not available:', e.code);
  }

  if (isDemoMode()) {
    await new Promise((r) => setTimeout(r, 1000));
    return { info: DEMO_INFO[lang], demo: true };
  }

  // 2. Ask the AI
  const prompt = `You explain medicines to families in Bangladesh, for a medication reminder app.
Medicine name as written on the prescription: "${name.replace(/"/g, '')}"

Write in ${LANG_NAME[lang]}. Short sentences. No medical jargon.
Give GENERAL information only. NEVER give doses or amounts. NEVER tell anyone to stop, start or change a medicine.
If you do not recognise this medicine (including Bangladeshi brand names), set "known" to false and leave the rest empty. Do not guess.

Return ONLY JSON in exactly this shape:
{"known":true,"usedFor":"one or two sentences","howToTake":["max 3 short general tips, e.g. with food"],"commonSideEffects":["max 4"],"warningSigns":["max 3 signs that need a doctor quickly"],"tip":"one practical tip"}`;

  let parsed;
  try {
    parsed = safeParse(await askAI({ prompt, maxTokens: 800 }));
  } catch (e) {
    return { error: lang === 'bn' ? 'এখন AI-এর সাথে যোগাযোগ করা যাচ্ছে না। একটু পরে চেষ্টা করুন।' : "Couldn't reach the AI right now. Try again in a minute." };
  }
  if (!parsed) return { error: lang === 'bn' ? 'AI-এর উত্তর বোঝা যায়নি। আবার চেষ্টা করুন।' : "Couldn't understand the AI's answer. Try again." };

  // 3. Never trust AI output blindly: keep only known fields, limit lengths
  const info = {
    known: parsed.known !== false,
    usedFor: cleanText(parsed.usedFor, 300),
    howToTake: cleanList(parsed.howToTake, 3),
    commonSideEffects: cleanList(parsed.commonSideEffects, 4),
    warningSigns: cleanList(parsed.warningSigns, 3),
    tip: cleanText(parsed.tip),
  };

  // 4. Save for next time (only if the AI knew the medicine)
  if (info.known) {
    await db
      .query('INSERT IGNORE INTO ai_medicine_info (name_key, lang, info_json, model) VALUES (?, ?, ?, ?)', [key, lang, JSON.stringify(info), MODEL])
      .catch(() => {});
  }
  return { info };
}

// =====================================================================
// AI FEATURE 3: adherence insights
// =====================================================================
function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d + n));
}
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Step A: plain code turns 14 days of rows into a few clear numbers ("facts")
async function buildFacts(memberId) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayKey(), -(14 - i)));
  const dayTable = days.map(() => 'SELECT ? AS day').join(' UNION ALL ');
  const [rows] = await db.query(
    `SELECT dd.day, d.name AS med, TIME_FORMAT(t.dose_time, '%H:%i') AS time, e.status
       FROM (${dayTable}) dd
       JOIN medications d
            ON d.member_id = ?
           AND d.start_date <= dd.day
           AND (d.days IS NULL OR dd.day < DATE_ADD(d.start_date, INTERVAL d.days DAY))
       JOIN medication_times t ON t.medication_id = d.id
       LEFT JOIN dose_events e
            ON e.medication_id = d.id AND e.dose_date = dd.day AND e.dose_time = t.dose_time`,
    [...days, memberId]
  );
  if (rows.length === 0) return null;

  const bySlot = {};
  const byWeekday = Object.fromEntries(WEEKDAY.map((w) => [w, { planned: 0, missed: 0 }]));
  let taken = 0;
  for (const r of rows) {
    const k = `${r.med} at ${r.time}`;
    bySlot[k] ??= { medicine: r.med, time: r.time, planned: 0, taken: 0, skipped: 0, missed: 0 };
    const s = bySlot[k];
    s.planned++;
    const w = WEEKDAY[new Date(`${String(r.day).slice(0, 10)}T00:00:00`).getDay()];
    byWeekday[w].planned++;
    if (r.status === 'taken') { s.taken++; taken++; }
    else if (r.status === 'skipped') s.skipped++;
    else { s.missed++; byWeekday[w].missed++; }
  }

  const slots = Object.values(bySlot)
    .map((s) => ({ ...s, takenPercent: Math.round((s.taken / s.planned) * 100) }))
    .sort((a, b) => a.takenPercent - b.takenPercent);

  return {
    period: 'last 14 days',
    overallTakenPercent: Math.round((taken / rows.length) * 100),
    plannedDoses: rows.length,
    doses: slots,
    missedByWeekday: Object.fromEntries(Object.entries(byWeekday).filter(([, v]) => v.planned > 0).map(([k, v]) => [k, `${v.missed} of ${v.planned}`])),
  };
}

// Used in demo mode, and as a backup if the AI fails: simple rules, no AI
function ruleBasedInsights(facts, lang) {
  const bn = lang === 'bn';
  const out = [];
  out.push(
    facts.overallTakenPercent >= 90
      ? { kind: 'praise', title: bn ? 'দারুণ!' : 'Great job', detail: bn ? `গত ১৪ দিনে ${facts.overallTakenPercent}% ডোজ খাওয়া হয়েছে।` : `${facts.overallTakenPercent}% of doses were taken in the last 14 days.` }
      : { kind: 'pattern', title: bn ? 'সার্বিক অবস্থা' : 'Overall', detail: bn ? `গত ১৪ দিনে ${facts.overallTakenPercent}% ডোজ খাওয়া হয়েছে।` : `${facts.overallTakenPercent}% of doses were taken in the last 14 days.` }
  );
  const worst = facts.doses[0];
  if (worst && worst.takenPercent < 80) {
    out.push({
      kind: 'pattern',
      title: bn ? 'যে ডোজ বেশি বাদ পড়ছে' : 'Most missed dose',
      detail: bn
        ? `${worst.medicine} (${worst.time}) ${worst.planned}বারের মধ্যে ${worst.missed}বার বাদ পড়েছে। এই সময়ে একটা অ্যালার্ম বা কারো মনে করিয়ে দেওয়া সাহায্য করতে পারে।`
        : `${worst.medicine} at ${worst.time} was missed ${worst.missed} of ${worst.planned} times. An extra alarm or a family member's reminder at this time may help.`,
    });
  }
  return out;
}

export async function getAdherenceInsights(memberId, lang = 'en') {
  lang = lang === 'bn' ? 'bn' : 'en';
  const { ctx, error: denied } = await requireAction('viewer');
  if (denied) return { insights: [], error: denied };
  if (!(await memberInFamily(memberId, ctx.family.id))) return { insights: [], empty: true };
  const facts = await buildFacts(Number(memberId));
  if (!facts) return { insights: [], empty: true };

  if (isDemoMode()) return { insights: ruleBasedInsights(facts, lang), demo: true };

  // Step B: the AI turns the facts into short, kind, practical advice.
  // We send NO names, only medicine names, times and counts.
  const prompt = `You help a family caregiver in Bangladesh understand how well a family member takes their medicines.
Here are the facts from a medication reminder app (JSON):
${JSON.stringify(facts)}

Write up to 3 insights in ${LANG_NAME[lang]}. Each must be based ONLY on these numbers. Look for patterns: a time of day that is often missed, certain weekdays, or good progress worth praising.
Rules:
- Be kind and practical (alarms, family reminders, keeping medicines visible). Never blame.
- NEVER give medical advice. NEVER suggest stopping, skipping or changing a dose. If moving a dose time could help, say to ask the doctor first.
- Refer to the person as "they" (Bangla: "উনি"). Do not invent names.
Return ONLY JSON: {"insights":[{"kind":"praise|pattern|tip","title":"max 6 words","detail":"max 2 short sentences"}]}`;

  try {
    const parsed = safeParse(await askAI({ prompt, maxTokens: 700 }));
    const insights = (Array.isArray(parsed?.insights) ? parsed.insights : [])
      .slice(0, 3)
      .map((x) => ({
        kind: ['praise', 'pattern', 'tip'].includes(x?.kind) ? x.kind : 'tip',
        title: cleanText(x?.title, 60),
        detail: cleanText(x?.detail, 260),
      }))
      .filter((x) => x.title && x.detail);
    if (insights.length === 0) throw new Error('empty');
    return { insights, overall: facts.overallTakenPercent };
  } catch {
    // AI unavailable -> still useful: fall back to simple rules
    return { insights: ruleBasedInsights(facts, lang), fallback: true };
  }
}
