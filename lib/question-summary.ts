export type SearchResult = { title: string; snippet: string; link: string }

const fillers = new Set("a an the is am are was were do does did be been being in on of by for to at as from it its and or with this that these those what whats who where when why how which can could would should please explain define summarize summarise about tell me give details search information work works".split(" "))

function terms(text: string) {
  return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => !fillers.has(word)))]
}

export function cleanQuestion(text: string) {
  return text.trim().replace(/^(?:can|could|would) you (?:please )?/i, "").replace(/^(?:please\s+)?(?:search(?: the web)?(?: for| about)?|google|find(?: information about)?|get (?:details|information) (?:about|on)|look up|scrape|tell me about|give me (?:a summary of|details (?:of|about))|summari[sz]e)\s+/i, "")
    .replace(/\s+/g, " ").trim()
}

export function isQuestion(text: string) {
  if (/^(?:open|launch|start|set|turn|mute|unmute|volume|take a screenshot)\b/i.test(text)) return false
  return /\?$/.test(text) || /^(?:please\s+)?(?:who|what|where|when|why|how|which|whose|explain|define|describe|compare|summari[sz]e|search|google|find|look up|scrape|tell me about|get (?:details|information)|give me (?:a summary|details)|can you|could you|is|are|does|do|did|has|have|list|difference between|meaning of|history of|capital of|news|weather|latest)\b/i.test(text)
}

export function articleTitles(question: string) {
  const subject = topic(question).toLowerCase()
  const titles = [subject]
  const relation = subject.match(/^(?:capital|population|history|meaning) of (.+)$/)
  if (relation) titles.push(relation[1])
  const inventor = subject.match(/^who (invented|discovered|created|wrote) (?:the )?(.+)$/)
  if (inventor) {
    titles.push(inventor[2])
    if (inventor[1] === "invented") titles.push("invention of the " + inventor[2])
  }
  const why = subject.match(/^why (?:is|are|does|do) (?:the )?(.+) \w+$/)
  if (why) titles.push(why[1])
  return titles.filter(title => title.length <= 180 && !title.includes("|"))
}

export function topic(question: string) {
  const subject = question.replace(/^(?:what(?:'s| is| are)|who (?:was|is)|where is|explain|define|describe|how (?:does|do))\s+/i, "")
    .replace(/[?!.]+$/, "").replace(/\s+work$/i, "").replace(/^the\s+/i, "")
  return subject || question
}

function overlap(a: string[], b: string[]) {
  return a.filter(word => b.includes(word)).length
}

// Rank complete sentences by query coverage, inverse document frequency and
// source position. Penalize repeated facts when selecting the next sentence.
export function summarize(question: string, results: SearchResult[]) {
  const query = terms(question)
  const capital = topic(question).toLowerCase().match(/^capital of (.+)$/)
  const causal = /^why\b/i.test(question)
  const invention = /^who invented\b/i.test(question)
  const titles = articleTitles(question)
  const candidates = results.flatMap((source, rank) => {
    const title = terms(source.title)
    const sentences = Array.from(new Intl.Segmenter("en", { granularity: "sentence" })
      .segment(source.snippet.replace(/\s+/g, " ")), part => part.segment.trim())
    return sentences.map((text, index) => ({
      source, rank, title, text, index, words: terms(text)
    })).filter(s => s.text.length >= 20 && s.text.length <= 470 && !/may refer to:|can refer to:|\.\.\.|…/i.test(s.text))
  })
  const weights = query.map(word => 1 + Math.log((candidates.length + 1) /
    (1 + candidates.filter(c => c.words.includes(word)).length)))
  const scored = candidates.map(c => {
    const hits = overlap(query, c.words)
    const coverage = overlap(query, [...c.title, ...c.words])
    const title = c.source.title.toLowerCase()
    const exact = title === titles[0]
    const primary = titles.includes(title)
    const lower = c.text.toLowerCase()
    const directCapital = capital && lower.includes("capital of " + capital[1])
      && !/\b(former|until|formerly|distance|kilometres|miles)\b/.test(lower)
    const cause = causal && /\b(because|due to|caus\w*|result\w*|reason|as a consequence|explained by)\b/.test(lower)
    const attribution = invention && /\b(invent\w*|patent\w*|credited|developed|attributed)\b/.test(lower)
    const answer = capital ? (directCapital || (title === capital[1] && /\bcapital\b/.test(lower)))
      : causal ? cause && hits > 0 : invention ? primary && (attribution || /notable people/i.test(lower)) : true
    const relevance = query.reduce((sum, word, i) => sum + (c.words.includes(word) ? weights[i] : 0), 0)
    const score = (primary ? 4 : 0) + (directCapital ? 12 : 0) + (cause ? 9 : 0) +
      (attribution ? 6 : 0) + relevance + 2 * overlap(query, c.title) + (exact ? 4 : 0) +
      3 / (1 + c.rank) + 2 / (1 + c.index) - c.text.length / 350
    return { ...c, score, hits, coverage, exact, answer, primary }
  }).filter(c => c.answer && (c.primary || (query.length && c.hits && c.coverage >= Math.ceil(query.length * 0.6))))

  const chosen: typeof scored = []
  while (chosen.length < (capital || causal ? 1 : 3) && scored.length) {
    const adjusted = (c: typeof scored[number]) => {
      const similarity = Math.max(0, ...chosen.map(other =>
        overlap(c.words, other.words) / Math.max(1, Math.min(c.words.length, other.words.length))))
      if (similarity > 0.72 || chosen.some(other => other.text === c.text)) return -Infinity
      if (chosen[0]?.primary && !c.primary && c.source.link.includes("en.wikipedia.org/")) return -Infinity
      if (chosen.length && chosen.map(item => item.text).join(" ").length + c.text.length > 560) return -Infinity
      return c.score - 4 * similarity
    }
    scored.sort((a, b) => adjusted(b) - adjusted(a))
    if (!Number.isFinite(adjusted(scored[0]))) break
    chosen.push(scored.shift()!)
  }
  const sources = [...new Set(chosen.map(c => c.source))]
  chosen.sort((a, b) => sources.indexOf(a.source) - sources.indexOf(b.source) || a.index - b.index)
  return { response: chosen.map(c => c.text).join(" "), searchResults: sources }
}
