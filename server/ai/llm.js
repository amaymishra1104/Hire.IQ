const Groq = require("groq-sdk");

const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";

let cachedGroqClient = null;

function getGroqModel() {
  return process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
}

function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY environment variable is required.");
  }
  if (!cachedGroqClient) {
    cachedGroqClient = new Groq({ apiKey });
  }
  return cachedGroqClient;
}

function supportsJsonMode(model) {
  return !/deepseek-r1|reasoning/i.test(String(model || ""));
}

const llmClient = {
  async generate(prompt, options = {}) {
    const client = options.client || getGroqClient();
    const model = options.model || getGroqModel();
    const params = {
      messages: [{ role: "user", content: prompt }],
      model,
    };
    if (typeof options.maxTokens === "number" && options.maxTokens > 0) {
      params.max_tokens = options.maxTokens;
    }
    if (options.jsonMode && supportsJsonMode(model)) {
      params.response_format = { type: "json_object" };
    }

    try {
      const chatCompletion = await client.chat.completions.create(params);
      return (chatCompletion.choices[0]?.message?.content || "").trim();
    } catch (err) {
      const isJsonModeRejection =
        Boolean(params.response_format) &&
        (err?.status === 400 ||
          err?.status === 422 ||
          /response_format|json_object|json_validate|not supported/i.test(err?.message || ""));
      if (isJsonModeRejection) {
        const retryParams = { ...params };
        delete retryParams.response_format;
        const chatCompletion = await client.chat.completions.create(retryParams);
        return (chatCompletion.choices[0]?.message?.content || "").trim();
      }
      throw err;
    }
  },

  async *generateStream(prompt, options = {}) {
    const client = options.client || getGroqClient();
    const model = options.model || getGroqModel();
    const stream = await client.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model,
      stream: true,
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content || "";
      if (text) yield text;
    }
  },
};

function getFirstName(resumeContext, candidateName) {
  const raw = (candidateName || resumeContext?.name || "").trim();
  if (!raw || /^unknown$/i.test(raw)) return null;
  return raw.split(/\s+/)[0];
}

function stripNamePlaceholders(text, firstName) {
  if (!text) return text;
  const name = firstName || "there";
  return text
    .replace(/\[Candidate Name\]/gi, name)
    .replace(/\[candidate'?s? name\]/gi, name)
    .replace(/\[Name\]/gi, name);
}

function mapLLMError(error) {
  if (error?.status === 429 || error?.message?.includes("429") || error?.message?.includes("rate limit")) {
    return { status: 429, error: "AI rate limit reached. Please wait a moment and try again." };
  }
  return { status: 500, error: error?.message || "AI service error." };
}

function getLangInstruction(language) {
  if (language === "Hindi") return "\n\nLANGUAGE: Respond entirely in Hindi (Devanagari script). Technical terms (like API, recursion, SQL) can stay in English but everything else must be Hindi.";
  if (language === "Hinglish") return "\n\nLANGUAGE: Respond in Hinglish — a natural mix of Hindi and English the way Indian engineers actually talk in interviews. Example: 'Okay so tell me, tumhara last project mein kya kiya tha? Koi specific challenge tha jo interesting laga?'";
  return ""; // English — default
}

function buildQuestionPrompt(role, resumeContext, isCodingRound, candidateName, drillFocus = null, language = "English") {
  const langLine = getLangInstruction(language);

  if (isCodingRound) {
    const drillLine = drillFocus
      ? `\nFocus: This is a targeted drill. Design the problem to specifically test: "${drillFocus}".`
      : "";
    return `You are a technical interviewer conducting a coding interview for a ${role} position.${drillLine}${langLine}
Generate ONE coding problem. Include:
1. Clear problem statement
2. Input/Output format
3. Constraints
4. 1-2 examples with expected output

Output ONLY the problem. No extra commentary.`;
  }

  const firstName = getFirstName(resumeContext, candidateName);
  const nameLine = firstName
    ? `\n- Name: ${firstName} (use their first name naturally in your greeting — NEVER use placeholders like [Candidate Name])`
    : `\n- Name: not provided (do NOT use [Candidate Name] or any bracket placeholder — just skip the name)`;
  const resumeSection = resumeContext
    ? `\nCandidate:${nameLine}\n- Recent Role: ${resumeContext.recent_role} at ${resumeContext.recent_company}\n- Experience: ${resumeContext.years_experience} years\n- Skills: ${(resumeContext.top_skills || []).join(", ")}\n- Background: ${resumeContext.summary}\n\nTailor your opening question to their specific background.`
    : `\nCandidate:${nameLine}`;
  const drillLine = drillFocus
    ? `\n\nDRILL: Open with a question that directly probes the candidate's weakness in: "${drillFocus}". Be natural — don't mention it's a drill.`
    : "";

  return `You are a real human interviewer on a Zoom call for a ${role} role.${resumeSection}${drillLine}${langLine}

Open the interview exactly like a real person would — casual, direct, no corporate-speak.

HARD RULES — breaking any of these is failure:
- NEVER say: "Great question!", "Excellent!", "Certainly!", "Of course!", "Absolutely!", "That's interesting!", "Sure thing!", "As an interviewer", "As an AI"
- Do NOT use exclamation marks for praise
- Do NOT introduce yourself formally — just start
- ONE question, max 2 sentences
- Output ONLY the question — nothing else`;
}

async function generateQuestion(role, resumeContext = null, isCodingRound = false, candidateName = null, language = "English") {
  const prompt = buildQuestionPrompt(role, resumeContext, isCodingRound, candidateName, null, language);
  const firstName = getFirstName(resumeContext, candidateName);
  const text = await llmClient.generate(prompt);
  if (!text) throw new Error("LLM returned an empty response");
  return stripNamePlaceholders(text, firstName);
}

async function* streamQuestionChunks(role, resumeContext = null, isCodingRound = false, candidateName = null, drillFocus = null, language = "English") {
  const prompt = buildQuestionPrompt(role, resumeContext, isCodingRound, candidateName, drillFocus, language);
  const firstName = getFirstName(resumeContext, candidateName);
  for await (const raw of llmClient.generateStream(prompt)) {
    if (raw) yield stripNamePlaceholders(raw, firstName);
  }
}

module.exports = {
  DEFAULT_GROQ_MODEL,
  getGroqModel,
  supportsJsonMode,
  llmClient,
  generateQuestion,
  streamQuestionChunks,
  buildQuestionPrompt,
  getLangInstruction,
  getFirstName,
  stripNamePlaceholders,
  mapLLMError,
};
