import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";

const allowedDifficulties = new Set(["1", "2", "3", "4", "5"]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return res.status(503).json({ error: "Question database is not configured yet." });
  }

  const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
  const difficulty = typeof req.query.difficulty === "string" ? req.query.difficulty : "";
  const rawLimit = Number(req.query.limit ?? 10);
  const rawOffset = Number(req.query.offset ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 10;
  const offset = Number.isFinite(rawOffset) ? Math.min(1000000, Math.max(0, Math.floor(rawOffset))) : 0;

  if (difficulty && !allowedDifficulties.has(difficulty)) {
    return res.status(400).json({ error: "difficulty must be between 1 and 5" });
  }
  if (category.length > 80 || !/^[a-z0-9-]*$/i.test(category)) {
    return res.status(400).json({ error: "Invalid category slug" });
  }

  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    let query = supabase
      .from("questions")
      .select("id, category_slug, subcategory_slug, difficulty, question, options, correct_index, explanation, language", { count: "estimated" })
      .eq("status", "approved")
      .eq("language", "pt-BR")
      .order("id", { ascending: true });

    if (category) query = query.eq("category_slug", category);
    if (difficulty) query = query.eq("difficulty", Number(difficulty));

    const { data, error, count } = await query.range(offset, offset + limit);
    if (error) {
      console.error("QuizVerse question query failed:", error.message);
      return res.status(500).json({ error: "Could not load questions." });
    }

    const rows = data ?? [];
    const hasMore = rows.length > limit;
    const questions = hasMore ? rows.slice(0, limit) : rows;
    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=120");
    return res.status(200).json({
      questions,
      pagination: { limit, offset, hasMore, totalEstimate: count ?? null }
    });
  } catch (error) {
    console.error("QuizVerse API error:", error);
    return res.status(500).json({ error: "Unexpected server error." });
  }
}
