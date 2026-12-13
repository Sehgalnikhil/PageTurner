/**
 * PageTurner AI Literary Discovery Service
 * Supports Gemini API (GEMINI_API_KEY) or OpenAI API (OPENAI_API_KEY),
 * with a deterministic local literary semantic engine fallback so discovery
 * works seamlessly in every environment.
 */

const LITERARY_SYNONYMS = {
  melancholy: ['tragic', 'sorrow', 'grief', 'lonely', 'gothic', 'quiet', 'existential', 'decay', 'loss'],
  dark: ['gothic', 'shadow', 'mystery', 'murder', 'guilt', 'obsession', 'crime', 'night', 'decay'],
  academia: ['university', 'scholar', 'latin', 'greek', 'oxford', 'secret', 'library', 'classic', 'history'],
  philosophical: ['meaning', 'existence', 'ethics', 'soul', 'truth', 'stoic', 'absurd', 'consciousness', 'morality'],
  cozy: ['warm', 'tea', 'coffee', 'gentle', 'quiet', 'friendship', 'healing', 'village', 'home'],
  mindbending: ['reality', 'time', 'memory', 'dream', 'dystopia', 'surreal', 'identity', 'labyrinth'],
  romance: ['love', 'heart', 'passion', 'longing', 'marriage', 'devotion', 'letter'],
  epic: ['journey', 'war', 'empire', 'myth', 'odyssey', 'destiny', 'hero', 'sea'],
  rainy: ['london', 'autumn', 'storm', 'candle', 'winter', 'fog', 'quiet', 'window'],
  fast: ['thriller', 'twist', 'page-turner', 'suspense', 'chase', 'secret'],
  slow: ['meditative', 'lyrical', 'prose', 'quiet', 'contemplative', 'memoir'],
};

const MOOD_PROFILES = {
  'Dark Academia': {
    keywords: ['gothic', 'oxford', 'scholar', 'secret', 'greek', 'latin', 'tragedy', 'obsession', 'portrait', 'history'],
    categories: ['Fiction', 'Classics', 'Mystery'],
    curatorNote: 'Candlelit libraries, intellectual obsession, and shadowed corridors.',
  },
  'Quiet Contemplation': {
    keywords: ['quiet', 'solitude', 'memory', 'life', 'meaning', 'ordinary', 'gentle', 'reflection', 'stoner'],
    categories: ['Fiction', 'Non-Fiction', 'Biography'],
    curatorNote: 'Unrushed prose for rainy afternoons and deep inward reflection.',
  },
  'Mind-Bending': {
    keywords: ['time', 'memory', 'reality', 'dystopia', 'future', 'mind', 'universe', 'babel', 'dune', '1984'],
    categories: ['Sci-Fi', 'Fiction', 'Technology'],
    curatorNote: 'Reality-fracturing premises that linger long after the final page.',
  },
  'Heartache & Catharsis': {
    keywords: ['love', 'loss', 'grief', 'family', 'war', 'sacrifice', 'sorrow', 'little life', 'pachinko'],
    categories: ['Fiction', 'Biography'],
    curatorNote: 'Emotionally resonant stories of endurance, longing, and human tenderness.',
  },
  'Philosophical': {
    keywords: ['philosophy', 'ethics', 'stoic', 'absurd', 'sisyphus', 'meditations', 'truth', 'freedom', 'soul'],
    categories: ['Non-Fiction', 'Philosophy', 'Fiction'],
    curatorNote: 'Timeless inquiries into how to live, think, and endure.',
  },
  'Cozy Escape': {
    keywords: ['coffee', 'cafe', 'warm', 'magic', 'kindness', 'healing', 'village', 'before the coffee'],
    categories: ['Fiction'],
    curatorNote: 'Warmth, gentle wonder, and comforting sanctuary reads.',
  },
};

function expandQueryTokens(query) {
  const rawTokens = String(query || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);

  const expanded = new Set(rawTokens);
  for (const token of rawTokens) {
    for (const [root, syns] of Object.entries(LITERARY_SYNONYMS)) {
      if (token.includes(root) || syns.includes(token)) {
        expanded.add(root);
        syns.forEach((s) => expanded.add(s));
      }
    }
  }
  return Array.from(expanded);
}

function scoreBookLocally(book, tokens) {
  const haystack = `${book.title} ${book.author} ${book.category} ${book.description || ''}`.toLowerCase();
  let score = 0;
  const matchedTerms = [];

  for (const token of tokens) {
    if (book.title?.toLowerCase().includes(token)) {
      score += 5;
      matchedTerms.push(token);
    } else if (book.author?.toLowerCase().includes(token)) {
      score += 4;
      matchedTerms.push(token);
    } else if (book.category?.toLowerCase().includes(token)) {
      score += 3;
      matchedTerms.push(token);
    } else if (haystack.includes(token)) {
      score += 1.5;
      matchedTerms.push(token);
    }
  }

  // Slight boost for higher rated works
  score += (book.averageRating || 4.0) * 0.25;
  return { score, matchedTerms: [...new Set(matchedTerms)].slice(0, 3) };
}

class AIService {
  getProvider() {
    if (process.env.GEMINI_API_KEY) return 'gemini';
    if (process.env.OPENAI_API_KEY) return 'openai';
    return 'local-semantic';
  }

  async callLLMJson(prompt, { signal } = {}) {
    if (process.env.GEMINI_API_KEY) {
      const key = process.env.GEMINI_API_KEY.trim();
      const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest'];

      for (const model of models) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
          const resp = await fetch(url, {
            signal,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': key,
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.6 },
            }),
          });
          if (resp.ok) {
            const data = await resp.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
            return JSON.parse(text);
          }
          if (resp.status !== 404) {
            const errBody = await resp.text();
            console.warn(`Gemini (${model}) ${resp.status}: ${errBody.slice(0, 140)}`);
            throw new Error(`Gemini API ${resp.status}`);
          }
        } catch (err) {
          console.warn(`Gemini (${model}) attempt failed:`, err.message);
          if (model === models[models.length - 1] && (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.startsWith('your_'))) {
            throw err;
          }
        }
      }
    }

    if (process.env.OPENAI_API_KEY && !process.env.OPENAI_API_KEY.startsWith('your_')) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        signal,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.6,
        }),
      });
      if (!resp.ok) throw new Error(`OpenAI API ${resp.status}`);
      const data = await resp.json();
      return JSON.parse(data?.choices?.[0]?.message?.content || '{}');
    }

    return null;
  }

  /**
   * Natural-language literary search across catalog
   */
  async semanticSearchBooks(query, books, limit = 8, options = {}) {
    const provider = this.getProvider();
    const tokens = expandQueryTokens(query);

    // Pre-rank locally so we only send top 20 candidates to LLM (fast + low token cost)
    const preRanked = books
      .map((book) => {
        const { score, matchedTerms } = scoreBookLocally(book, tokens);
        return { book, score, matchedTerms };
      })
      .sort((a, b) => b.score - a.score);

    const candidates = preRanked.slice(0, 18);

    if (provider !== 'local-semantic' && candidates.length > 0) {
      try {
        const catalogSummary = candidates.map((c) => ({
          id: String(c.book._id),
          title: c.book.title,
          author: c.book.author,
          category: c.book.category,
          description: (c.book.description || '').slice(0, 180),
        }));

        const prompt = `You are PageTurner's literary curator. A reader searched: "${query}".
From these candidate books, pick up to ${limit} best matches in ranked order.
Return JSON: { "matches": [ { "id": "...", "reason": "One concise, evocative 1-sentence reason why this fits." } ] }
Candidates: ${JSON.stringify(catalogSummary)}`;

        const aiResult = await this.callLLMJson(prompt, options);
        if (Array.isArray(aiResult?.matches) && aiResult.matches.length > 0) {
          const bookMap = new Map(books.map((b) => [String(b._id), b]));
          const ranked = aiResult.matches
            .map((m) => {
              const b = bookMap.get(String(m.id));
              if (!b) return null;
              return { book: b, aiReason: m.reason, matchScore: 98 };
            })
            .filter(Boolean);

          if (ranked.length > 0) {
            return { provider, results: ranked };
          }
        }
      } catch (err) {
        console.warn('AI search falling back to local semantic engine:', err.message);
      }
    }

    const topResults = candidates.slice(0, limit).map(({ book, score, matchedTerms }) => {
      const reason =
        matchedTerms.length > 0
          ? `Matches your literary mood around ${matchedTerms.join(', ')} in ${book.category}.`
          : `Curated ${book.category} volume resonating with "${query}".`;
      return {
        book,
        aiReason: reason,
        matchScore: Math.min(99, Math.max(68, Math.round(65 + score * 4))),
      };
    });

    return { provider: 'local-semantic', results: topResults };
  }

  /**
   * Mood-based personalized recommendations
   */
  async recommendByMood(mood, books, favoriteCategories = [], limit = 6) {
    const profile = MOOD_PROFILES[mood] || {
      keywords: expandQueryTokens(mood),
      categories: [],
      curatorNote: `Selected for readers seeking a ${mood} atmosphere.`,
    };

    const scored = books.map((book) => {
      let score = 0;
      const text = `${book.title} ${book.category} ${book.description || ''}`.toLowerCase();
      for (const kw of profile.keywords) {
        if (text.includes(kw)) score += 3;
      }
      if (profile.categories.includes(book.category)) score += 2.5;
      if (favoriteCategories.includes(book.category)) score += 2;
      score += (book.averageRating || 4.2) * 0.4;
      return {
        book,
        score,
        aiReason: profile.curatorNote,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return {
      mood,
      curatorNote: profile.curatorNote,
      provider: this.getProvider(),
      results: scored.slice(0, limit),
    };
  }

  /**
   * Personalized Blind Date with a Book clues
   */
  async generateBlindDateClues(book, readerPreferences = {}) {
    const provider = this.getProvider();
    const favGenres = readerPreferences.favoriteGenres?.join(', ') || 'classic literature & atmospheric fiction';

    if (provider !== 'local-semantic') {
      try {
        const prompt = `Create 3 poetic, spoiler-free "Blind Date with a Book" clues for "${book.title}" by ${book.author} (${book.category}).
Do NOT mention the title, author, or character names.
Tailor the tone to a reader who loves: ${favGenres}.
Return JSON: { "clues": ["clue 1", "clue 2", "clue 3"], "whisperNote": "One short personal note why this parcel was wrapped for them." }`;
        const aiResult = await this.callLLMJson(prompt);
        if (Array.isArray(aiResult?.clues) && aiResult.clues.length >= 3) {
          return {
            clues: aiResult.clues.slice(0, 3),
            whisperNote: aiResult.whisperNote || `Wrapped especially for your taste in ${favGenres}.`,
            provider,
          };
        }
      } catch (err) {
        console.warn('Blind date AI clue generation fallback:', err.message);
      }
    }

    const era = book.publishYear < 1950 ? 'a bygone era of ink and candlelight' : 'a restless modern age';
    const lengthHint =
      book.pageCount > 450
        ? 'An immersive, unhurried volume meant for long evenings.'
        : 'A sharp, concentrated read you can finish over a rainy weekend.';

    return {
      clues: [
        `Genre & Atmosphere: Wrapped in ${book.category.toLowerCase()} intrigue from ${era}.`,
        `Reading Pace: ${lengthHint}`,
        `Curator’s Hint: ${(book.description || 'A story of quiet transformation and unforgettable prose.').slice(0, 95)}...`,
      ],
      whisperNote: `Selected for your affinity with ${favGenres}.`,
      provider: 'local-semantic',
    };
  }

  /**
   * Reader Companion: Ask Curator (passage explanation) OR Spoiler-Free Chapter Recap
   */
  async readerCompanion({ bookTitle, author, passage = '', currentPage = 1, totalPages = 200, mode = 'explain' }) {
    const provider = this.getProvider();
    if (provider !== 'local-semantic') {
      try {
        const prompt =
          mode === 'recap'
            ? `You are PageTurner's literary curator. A reader is on page ${currentPage} of ${totalPages} in "${bookTitle}" by ${author}.
Provide a concise, spoiler-free recap of the themes and narrative setup up to this early/mid point WITHOUT revealing later plot twists or endings. Also suggest the best ambient sound ("rain", "fireplace", or "clock").
Return JSON: { "title": "Spoiler-Free Catch-Up", "insight": "2-3 evocative sentences.", "recommendedAmbiance": "rain" }`
            : `You are PageTurner's literary curator. Explain the historical context, philosophical resonance, or symbolism of this passage from "${bookTitle}" by ${author}:
"${passage.slice(0, 600)}"
Return JSON: { "title": "Curator's Marginalia", "insight": "2-3 concise, illuminating sentences.", "recommendedAmbiance": "fireplace" }`;

        const aiResult = await this.callLLMJson(prompt);
        if (aiResult?.insight) {
          return { ...aiResult, provider };
        }
      } catch (err) {
        console.warn('Reader companion fallback:', err.message);
      }
    }

    return {
      title: mode === 'recap' ? 'Spoiler-Free Catch-Up' : 'Curator’s Marginalia',
      insight:
        mode === 'recap'
          ? `Up to page ${currentPage} of "${bookTitle}", ${author} establishes the central moral tension and atmosphere without rushing toward its resolution.`
          : `This passage in "${bookTitle}" reflects ${author}'s signature focus on inner perception and quiet consequence.`,
      recommendedAmbiance: 'rain',
      provider: 'local-semantic',
    };
  }

  /**
   * Book Details: "Should I Read This?" fit check + community review synthesis
   */
  async analyzeBookInsights({ book, favoriteGenres = [] }) {
    const provider = this.getProvider();
    const reviewsText = (book.reviews || [])
      .slice(0, 8)
      .map((r) => `(${r.rating}/5) ${r.comment}`)
      .join(' | ');

    if (provider !== 'local-semantic') {
      try {
        const prompt = `You are PageTurner's literary curator. Analyze "${book.title}" by ${book.author} (${book.category}, ${book.pageCount || 280} pages).
Description: ${(book.description || '').slice(0, 350)}
Reader reviews: ${reviewsText || 'No reader reviews yet.'}
Current reader's favorite genres: ${favoriteGenres.join(', ') || 'Fiction, Classics'}.
Return JSON: {
  "fitVerdict": "2 concise sentences on who will love this book and why it fits their shelf.",
  "whatReadersLoved": "1-2 sentences synthesizing the reviews or literary appeal.",
  "idealMood": "2-3 word mood label (e.g. Dark Academia, Quiet Contemplation)"
}`;
        const aiResult = await this.callLLMJson(prompt);
        if (aiResult?.fitVerdict) {
          return { ...aiResult, provider };
        }
      } catch (err) {
        console.warn('Book insights fallback:', err.message);
      }
    }

    return {
      fitVerdict: `A compelling ${book.category.toLowerCase()} volume by ${book.author} (${book.pageCount || 280}p) well suited for readers who enjoy ${favoriteGenres.slice(0, 2).join(' & ') || 'thoughtful prose'}.`,
      whatReadersLoved:
        book.reviews?.length > 0
          ? `Readers praised its atmosphere and depth across ${book.reviews.length} reflections (avg ${Number(book.averageRating || 4.8).toFixed(1)}★).`
          : 'Celebrated for its enduring voice, pacing, and literary craftsmanship.',
      idealMood: book.category === 'Sci-Fi' ? 'Mind-Bending' : 'Quiet Contemplation',
      provider: 'local-semantic',
    };
  }

  /**
   * Salon: AI Socratic Debate Moderator Synthesis
   */
  async synthesizeSocraticDebate({ topic, motion, thesisArgs = [], antithesisArgs = [] }) {
    const provider = this.getProvider();
    if (provider !== 'local-semantic') {
      try {
        const prompt = `You are the Socratic Moderator of PageTurner's Readers' Salon.
Topic: "${topic}"
Motion: "${motion}"
Thesis Arguments: ${thesisArgs.map((a) => a.text).join(' | ') || 'None yet'}
Antithesis Arguments: ${antithesisArgs.map((a) => a.text).join(' | ') || 'None yet'}
Synthesize both philosophical sides fairly and propose one provocative follow-up question for the Salon.
Return JSON: { "synthesis": "2-3 balanced, eloquent sentences.", "followUpQuestion": "One sharp Socratic question." }`;
        const aiResult = await this.callLLMJson(prompt);
        if (aiResult?.synthesis) {
          return { ...aiResult, provider };
        }
      } catch (err) {
        console.warn('Socratic synthesis fallback:', err.message);
      }
    }

    return {
      synthesis: `The Salon remains divided on "${topic}": Thesis defenders emphasize artistic transcendence, while Antithesis voices warn of moral detachment.`,
      followUpQuestion: 'Can beauty ever remain morally neutral once it shapes how we treat others?',
      provider: 'local-semantic',
    };
  }

  /**
   * Social Reading Lists: Auto-Curate a themed list from the catalog
   */
  async autoCurateList({ theme, books }) {
    const { results } = await this.semanticSearchBooks(theme, books, 5);
    const provider = this.getProvider();
    let title = theme.length > 42 ? `${theme.slice(0, 40)}...` : theme;
    let description = `Curated selection inspired by "${theme}".`;

    if (provider !== 'local-semantic') {
      try {
        const prompt = `A reader wants a curated book list for the theme: "${theme}".
Selected books: ${results.map((r) => r.book.title).join(', ')}.
Return JSON: { "title": "Evocative 3-6 word list title", "description": "One poetic 1-sentence description for the collection." }`;
        const aiResult = await this.callLLMJson(prompt);
        if (aiResult?.title) title = aiResult.title;
        if (aiResult?.description) description = aiResult.description;
      } catch {
        // use defaults
      }
    }

    return {
      title,
      description,
      books: results.map((r) => r.book),
      provider,
    };
  }

  /**
   * PageTurner Wrapped: Bespoke Literary Persona
   */
  async generateWrappedPersona(stats) {
    const provider = this.getProvider();
    if (provider !== 'local-semantic') {
      try {
        const prompt = `Create a bespoke literary persona for ${stats.username}'s ${stats.year} PageTurner Wrapped.
Stats: ${stats.booksFinished} books finished, ${stats.pagesTurned} pages turned, ${stats.highlightsCount} highlights, ${stats.reflectionsCount} reflections, top genres: ${stats.topGenres.map((g) => g.genre).join(', ')}.
Return JSON: { "persona": "3-4 word poetic title (e.g. The Midnight Cartographer)", "personaDesc": "One warm, evocative 2-sentence portrait of their reading year." }`;
        const aiResult = await this.callLLMJson(prompt);
        if (aiResult?.persona) {
          return { ...aiResult, provider };
        }
      } catch (err) {
        console.warn('Wrapped persona fallback:', err.message);
      }
    }

    return {
      persona:
        stats.highlightsCount >= 5
          ? 'The Marginalia Scribe'
          : stats.booksFinished >= 5
          ? 'The Voracious Archivist'
          : 'The Midnight Philosopher',
      personaDesc:
        'Drawn to atmospheric prose, thoughtful annotations, and quiet nocturnal reading sessions.',
      provider: 'local-semantic',
    };
  }

  /**
   * Curator Desk: Auto-fill Book Metadata from Title/ISBN (and optional Cover Image)
   */
  async autofillBookMetadata({ title = '', isbn = '', imageBase64 = '', mimeType = 'image/jpeg' }) {
    const provider = this.getProvider();
    if (process.env.GEMINI_API_KEY && provider === 'gemini') {
      try {
        const key = process.env.GEMINI_API_KEY.trim();
        const parts = [
          {
            text: `Identify this book from the provided details (Title: "${title}", ISBN: "${isbn}"${imageBase64 ? ', plus attached cover image' : ''}).
Return JSON with exact keys:
{ "title": "...", "author": "...", "publishYear": 1990, "category": "One of: Fiction, Non-Fiction, Sci-Fi, Biography, Technology, Classics", "pageCount": 280, "language": "English", "description": "Concise 2-sentence literary synopsis." }`,
          },
        ];
        if (imageBase64) {
          parts.push({ inlineData: { mimeType, data: imageBase64 } });
        }

        const resp = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              contents: [{ role: 'user', parts }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
            }),
          }
        );
        if (resp.ok) {
          const data = await resp.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          return { ...JSON.parse(text), provider: 'gemini' };
        }
      } catch (err) {
        console.warn('Autofill metadata fallback:', err.message);
      }
    }

    return {
      title: title || 'Untitled Volume',
      author: 'Literary Author',
      publishYear: 2020,
      category: 'Fiction',
      pageCount: 280,
      language: 'English',
      description: `A curated edition of ${title || 'this volume'} added to the PageTurner sanctuary.`,
      provider: 'local-semantic',
    };
  }
}

export const aiService = new AIService();
export default aiService;
