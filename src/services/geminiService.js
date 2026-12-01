// Service to call Google Gemini API for live sermon generation on any Bible verse
// Strictly prompts for natural, authentic, pastoral Vietnamese (không dịch máy gượng gạo)
// Uses SSE streaming + smart low-latency thinkingConfig + generous timeouts + live ListModels fallback

function buildThinkingConfig(modelId) {
  const lower = (modelId || '').toLowerCase();
  if (lower.includes('3.')) {
    return { thinkingLevel: 'LOW' };
  }
  if (lower.includes('2.5-flash')) {
    return { thinkingBudget: 0 };
  }
  return null;
}

function extractTextFromParts(parts = []) {
  return parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
}

function parseJsonSafely(rawText) {
  let cleaned = (rawText || '').trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json/, '').replace(/```$/, '').trim();
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```/, '').replace(/```$/, '').trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Fallback: extract substring from first '{' to last '}'
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse JSON response from Gemini.');
  }
}

export async function generateSermonStudy({
  apiKey,
  verseReference,
  audienceMode = 'sermon', // 'sermon' | 'youth' | 'smallGroup'
  lessonLength = 'medium', // 'short' | 'medium' | 'long'
  customFocus = '',
  selectedModel = 'gemini-3.8-flash',
  onProgress = null
}) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Vui lòng cung cấp Gemini API Key để tạo bài giảng cho câu Kinh Thánh mới.');
  }

  const audienceModeDescriptions = {
    sermon: {
      vi: 'Bài Giảng Chúa Nhật Cho Hội Thánh (Văn phong mục vụ trang trọng, sâu nhiệm, ấm áp, kêu gọi biến đổi)',
      en: 'Sunday Congregational Sermon (Expository, pastoral depth, clear homiletic structure)'
    },
    youth: {
      vi: 'Ban Giới Trẻ / Thanh Niên (Trẻ trung, hiện đại, chạm đúng áp lực học tập/sự nghiệp/overthinking/đời sống số)',
      en: 'Youth & Young Adults Ministry (Relatable, conversational, addressing burnout, comparison, and career anxiety)'
    },
    smallGroup: {
      vi: 'Nhóm Nhỏ / Tế Bào (Ấm cúng, tương tác, khơi mở chia sẻ thật lòng, gắn kết chi thể)',
      en: 'Small Group / Cell Group Bible Study (Interactive, relational, vulnerable discovery questions, community action)'
    }
  };

  const lengthDescriptions = {
    short: {
      en: 'Short (~15 mins): Concise devotional. 2m hook, 8m core truth, 3m parable, 2m action.',
      vi: 'Ngắn (~15 phút): Tĩnh nguyện cô đọng, 1 trọng tâm, 1 minh họa ngắn và 1 hành động cụ thể.'
    },
    medium: {
      en: 'Standard (30–45 mins): Full 3-point sermon/study with 2 vivid parables and 4-step teaching plan.',
      vi: 'Tiêu chuẩn (30–45 phút): Bài giảng 3 điểm then chốt, 2 câu chuyện minh họa đời sống và kế hoạch 4 bước.'
    },
    long: {
      en: 'Deep Dive (60+ mins): Extended workshop with deeper Greek/Hebrew word study, cross-references, 2 rich parables, and group breakout questions.',
      vi: 'Chuyên sâu (Trên 1 giờ): Giải kinh sâu từ gốc Hy Lạp/Hê-bơ-rơ, 2 minh họa sâu sắc và câu hỏi thảo luận bàn tròn.'
    }
  };

  const modeInfo = audienceModeDescriptions[audienceMode] || audienceModeDescriptions.sermon;
  const lengthInfo = lengthDescriptions[lessonLength] || lengthDescriptions.medium;

  const systemPrompt = `
You are an expert biblical theologian, homiletics professor, and seasoned Vietnamese pastor.
Generate a complete bilingual sermon & study package for the Bible passage: "${verseReference}".

Audience: ${modeInfo.en} / ${modeInfo.vi}
Duration: ${lengthInfo.en} / ${lengthInfo.vi}
${customFocus ? `Pastor's Focus: ${customFocus}` : ''}

CRITICAL VIETNAMESE STYLE RULE:
- Write the Vietnamese naturally as a warm, caring Vietnamese pastor speaking directly to Vietnamese believers — NEVER like a literal translation from English ("tránh dịch máy word-by-word, dùng văn phong mục vụ Tin Lành thuần Việt, ấm áp, gần gũi đời sống hằng ngày").
- Keep explanations clear, punchy, and preachable (2-3 crisp sentences per exegesis/application; 2-3 vivid paragraphs per parable).

Return ONLY a valid JSON object strictly matching this schema:
{
  "referenceVi": "Vietnamese reference (e.g. Ê-phê-sô 5:19-21)",
  "referenceEn": "English reference (e.g. Ephesians 5:19-21)",
  "category": "anxiety | grace | trials | purpose | love | mission",
  "categoryLabelVi": "Tên chủ đề tiếng Việt",
  "categoryLabelEn": "English Category Label",
  "translations": {
    "vi": {
      "BTT": "Bản Truyền Thống 1925",
      "NVB": "Bản Dịch Mới",
      "BPT": "Bản Phổ Thông",
      "BD2011": "Bản Dịch 2011"
    },
    "en": {
      "NIV": "NIV text",
      "ESV": "ESV text",
      "KJV": "KJV text"
    }
  },
  "context": {
    "vi": "Bối cảnh lịch sử & thần học ngắn gọn (2 câu tiếng Việt tự nhiên)",
    "en": "Concise historical & theological context (2 sentences in English)"
  },
  "studyPackage": {
    "titleVi": "Tiêu đề bài giảng tiếng Việt gợi cảm, dễ nhớ",
    "titleEn": "Memorable sermon title in English",
    "themeVi": "Chủ đề cốt lõi (1 câu đúc kết)",
    "themeEn": "Core overarching theme (1 sentence)",
    "keyPoints": [
      {
        "pointVi": "1. Tiêu đề điểm 1",
        "pointEn": "1. Point 1 title",
        "exegesisVi": "Giải nghĩa thần học & từ gốc Hy Lạp/Hê-bơ-rơ bằng tiếng Việt tự nhiên",
        "exegesisEn": "Theological exegesis & original language nuance in English",
        "applicationVi": "Áp dụng thực tế vào đời sống",
        "applicationEn": "Concrete daily life application"
      },
      {
        "pointVi": "2. Tiêu đề điểm 2",
        "pointEn": "2. Point 2 title",
        "exegesisVi": "Giải nghĩa điểm 2",
        "exegesisEn": "Exegesis of point 2",
        "applicationVi": "Áp dụng điểm 2",
        "applicationEn": "Application of point 2"
      },
      {
        "pointVi": "3. Tiêu đề điểm 3",
        "pointEn": "3. Point 3 title",
        "exegesisVi": "Giải nghĩa điểm 3",
        "exegesisEn": "Exegesis of point 3",
        "applicationVi": "Áp dụng điểm 3",
        "applicationEn": "Application of point 3"
      }
    ],
    "teachingPlan": {
      "hook": {
        "stepVi": "Hook / Mở Đề Thu Hút",
        "stepEn": "Hook / Attention Grabber",
        "descriptionVi": "Cách mở đầu gây chú ý cụ thể",
        "descriptionEn": "Concrete attention-grabbing opener"
      },
      "book": {
        "stepVi": "Book / Khám Phá Bản Văn",
        "stepEn": "Book / Scripture Discovery",
        "descriptionVi": "Cách dẫn dắt đọc và phân tích đoạn Kinh Thánh",
        "descriptionEn": "Walk-through of the scripture text"
      },
      "look": {
        "stepVi": "Look / Soi Chiếu Tấm Lòng",
        "stepEn": "Look / Heart Diagnostic",
        "descriptionVi": "Giúp người nghe soi chiếu bản thân",
        "descriptionEn": "Heart examination and reflection"
      },
      "took": {
        "stepVi": "Took / Hành Động Tuần Này",
        "stepEn": "Took / Weekly Life Assignment",
        "descriptionVi": "1 bước hành động cụ thể trong tuần",
        "descriptionEn": "1 concrete weekly action step"
      },
      "timeline": [
        { "time": "00 - 05m", "actionVi": "Mở đề & dẫn nhập", "actionEn": "Introduction & hook" },
        { "time": "05 - 20m", "actionVi": "Giải kinh 3 điểm chính", "actionEn": "Exegesis of 3 key points" },
        { "time": "20 - 30m", "actionVi": "Minh họa & ứng dụng", "actionEn": "Parables & application" },
        { "time": "30 - 35m", "actionVi": "Kêu gọi & cầu nguyện", "actionEn": "Response & prayer" }
      ],
      "discussionQuestions": [
        { "qVi": "Câu hỏi 1 (quan sát/cảm nhận)", "qEn": "Question 1 (observation)" },
        { "qVi": "Câu hỏi 2 (đào sâu ý nghĩa)", "qEn": "Question 2 (interpretation)" },
        { "qVi": "Câu hỏi 3 (cam kết hành động)", "qEn": "Question 3 (application)" }
      ]
    },
    "parables": [
      {
        "titleVi": "Minh Họa 1: Tiêu đề truyện ngụ ngôn đời sống",
        "titleEn": "Illustration 1: English title",
        "storyVi": "Câu chuyện đời sống thuần Việt truyền cảm, giàu hình ảnh (2-3 đoạn ngắn gọn, sâu sắc)",
        "storyEn": "Relatable illustration written warmly in English (2-3 crisp paragraphs)",
        "pastoralBridgeVi": "Lời chuyển ý trên bục giảng nối câu chuyện vào câu Kinh Thánh",
        "pastoralBridgeEn": "Pulpit bridge connecting illustration to the verse"
      },
      {
        "titleVi": "Minh Họa 2: Tiêu đề minh họa hiện đại",
        "titleEn": "Illustration 2: Modern English title",
        "storyVi": "Câu chuyện minh họa thứ hai bằng tiếng Việt tự nhiên (2-3 đoạn)",
        "storyEn": "Second illustration in English (2-3 paragraphs)",
        "pastoralBridgeVi": "Lời nối mục sư",
        "pastoralBridgeEn": "Pastoral bridge"
      }
    ]
  }
}
`;

  const primaryModel =
    selectedModel && selectedModel !== 'gemini-1.5-flash' && selectedModel !== 'gemini-3.8-pro'
      ? selectedModel
      : 'gemini-3.8-flash';

  // Queue entries: { model, disableThinkingConfig }
  const attemptsQueue = [{ model: primaryModel, disableThinkingConfig: false }];
  const triedModels = new Set([primaryModel]);

  let discoveredLiveFallbacks = false;
  let primaryError = null;
  let lastError = null;
  const startTime = Date.now();

  for (let i = 0; i < attemptsQueue.length && i < 5; i++) {
    const { model, disableThinkingConfig } = attemptsQueue[i];
    const controller = new AbortController();
    // Generous 120s total timeout + 55s inactivity timeout reset on every streaming chunk
    const totalTimer = setTimeout(() => controller.abort(), 120000);
    let inactivityTimer = setTimeout(() => controller.abort(), 55000);

    const resetInactivityTimer = () => {
      clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(() => controller.abort(), 55000);
    };

    try {
      if (onProgress) {
        onProgress({
          stage: 'connecting',
          model,
          charsReceived: 0,
          elapsedSec: Math.round((Date.now() - startTime) / 1000)
        });
      }

      const generationConfig = {
        temperature: 0.6,
        topP: 0.95,
        responseMimeType: 'application/json'
      };

      const thinkingCfg = !disableThinkingConfig ? buildThinkingConfig(model) : null;
      if (thinkingCfg) {
        generationConfig.thinkingConfig = thinkingCfg;
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey.trim())}`;

      const response = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: systemPrompt }]
            }
          ],
          generationConfig
        })
      });

      if (!response.ok) {
        clearTimeout(totalTimer);
        clearTimeout(inactivityTimer);

        const errorData = await response.json().catch(() => ({}));
        const rawMsg = errorData.error?.message || `API error (${response.status}: ${response.statusText})`;

        // If 400 was caused by thinkingConfig not being supported on this model, immediately retry same model without it
        if (response.status === 400 && thinkingCfg && /thinking|unknown name|invalid/i.test(rawMsg)) {
          attemptsQueue.splice(i + 1, 0, { model, disableThinkingConfig: true });
          continue;
        }

        if (i === 0) primaryError = new Error(rawMsg);
        lastError = new Error(rawMsg);

        // Auto-heal if Google suggests a specific model in the error message
        const match = rawMsg.match(/use\s+models\/([a-zA-Z0-9._-]+)/i);
        if (match && match[1] && !triedModels.has(match[1])) {
          triedModels.add(match[1]);
          attemptsQueue.splice(i + 1, 0, { model: match[1], disableThinkingConfig: false });
        }

        // Discover REAL live models from Google's ListModels API on 503/429/404/400
        if (!discoveredLiveFallbacks && [400, 404, 429, 503].includes(response.status)) {
          discoveredLiveFallbacks = true;
          try {
            const listCtrl = new AbortController();
            const listTimer = setTimeout(() => listCtrl.abort(), 6000);
            const listRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey.trim())}`,
              { signal: listCtrl.signal }
            );
            clearTimeout(listTimer);
            if (listRes.ok) {
              const listData = await listRes.json();
              const liveExtras = (listData.models || [])
                .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
                .map((m) => m.name.replace(/^models\//, ''))
                .filter((id) => {
                  const l = id.toLowerCase();
                  return (
                    l.includes('gemini') &&
                    !l.includes('embedding') &&
                    !l.includes('tts') &&
                    !l.includes('audio') &&
                    !l.includes('image') &&
                    !l.includes('live') &&
                    !l.includes('veo') &&
                    !l.includes('imagen') &&
                    !l.includes('robotics') &&
                    !l.includes('computer-use') &&
                    !l.includes('aqa') &&
                    !l.includes('1.0') &&
                    !l.includes('1.5') &&
                    !triedModels.has(id)
                  );
                });
              const sortedExtras = [
                ...liveExtras.filter((id) => id.includes('3.8')),
                ...liveExtras.filter((id) => id.includes('lite') && !id.includes('3.8')),
                ...liveExtras.filter((id) => id.includes('flash') && !id.includes('lite') && !id.includes('3.8')),
                ...liveExtras.filter((id) => !id.includes('flash') && !id.includes('lite') && !id.includes('3.8'))
              ];
              for (const extra of sortedExtras.slice(0, 2)) {
                triedModels.add(extra);
                attemptsQueue.push({ model: extra, disableThinkingConfig: false });
              }
            }
          } catch {
            // Ignore discovery error
          }
        }

        if (response.status === 503 && i === 0 && attemptsQueue.length === 1) {
          await new Promise((r) => setTimeout(r, 1500));
          attemptsQueue.push({ model: primaryModel, disableThinkingConfig: false });
        }

        continue;
      }

      // Stream SSE chunks cleanly
      let fullText = '';
      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          resetInactivityTimer();
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine.startsWith('data:')) continue;
            const jsonStr = trimmedLine.slice(5).trim();
            if (!jsonStr || jsonStr === '[DONE]') continue;

            try {
              const chunkData = JSON.parse(jsonStr);
              const parts = chunkData.candidates?.[0]?.content?.parts || [];
              const textPiece = extractTextFromParts(parts);
              if (textPiece) {
                fullText += textPiece;
                if (onProgress) {
                  onProgress({
                    stage: 'streaming',
                    model,
                    charsReceived: fullText.length,
                    elapsedSec: Math.round((Date.now() - startTime) / 1000)
                  });
                }
              }
            } catch {
              // Ignore partial non-JSON SSE heartbeat lines
            }
          }
        }

        // Flush remaining buffer line
        const remaining = buffer.trim();
        if (remaining.startsWith('data:')) {
          try {
            const chunkData = JSON.parse(remaining.slice(5).trim());
            const parts = chunkData.candidates?.[0]?.content?.parts || [];
            fullText += extractTextFromParts(parts);
          } catch {
            // Ignore
          }
        }
      } else {
        // Fallback if browser doesn't support ReadableStream
        const data = await response.json();
        const parts = data.candidates?.[0]?.content?.parts || [];
        fullText = extractTextFromParts(parts);
      }

      clearTimeout(totalTimer);
      clearTimeout(inactivityTimer);

      if (!fullText.trim()) {
        throw new Error('Không nhận được nội dung từ Gemini API.');
      }

      const parsed = parseJsonSafely(fullText);

      return {
        id: `ai-${Date.now()}`,
        isAiGenerated: true,
        usedModel: model,
        referenceVi: parsed.referenceVi || verseReference,
        referenceEn: parsed.referenceEn || verseReference,
        category: parsed.category || 'purpose',
        categoryLabelVi: parsed.categoryLabelVi || 'Bài Giảng Đặc Biệt',
        categoryLabelEn: parsed.categoryLabelEn || 'Special Study',
        translations: parsed.translations || {},
        context: parsed.context || { vi: '', en: '' },
        modes: {
          [audienceMode]: parsed.studyPackage
        },
        rawStudyPackage: parsed.studyPackage
      };
    } catch (err) {
      clearTimeout(totalTimer);
      clearTimeout(inactivityTimer);

      const handledErr =
        err.name === 'AbortError'
          ? new Error(`Model ${model} took too long to respond. Google may be under heavy load — please try again or pick a Lite/Flash model.`)
          : err;
      if (i === 0 && !primaryError) primaryError = handledErr;
      lastError = handledErr;
    }
  }

  throw primaryError || lastError || new Error('Không thể kết nối đến Gemini API. Vui lòng kiểm tra lại API Key và kết nối mạng.');
}
