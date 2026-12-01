import React, { useState, useEffect } from 'react';
import { 
  X, 
  ExternalLink, 
  Check, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  Sparkles, 
  ShieldCheck, 
  Loader2, 
  Cpu, 
  CheckCircle2,
  RefreshCw
} from 'lucide-react';

export const GEMINI_MODELS = [
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    badge: 'Latest & Recommended',
    badgeVi: 'Mới Nhất (Khuyên Dùng)',
    descEn: 'Google’s latest generation model. Fastest, highest quality, and free tier on Google AI Studio.',
    descVi: 'Mô hình thế hệ 3.8 mới nhất của Google. Tốc độ cao nhất, thần học sâu sắc và hỗ trợ miễn phí.'
  },
  {
    id: 'gemini-3.8-pro',
    name: 'Gemini 3.8 Pro',
    badge: 'Pro Reasoning',
    badgeVi: 'Chuyên Sâu 3.8',
    descEn: 'Supreme theological reasoning, deep Greek/Hebrew exegesis, and expansive sermon illustrations.',
    descVi: 'Khả năng suy luận thần học và giải kinh chuyên sâu nhất cho bục giảng.'
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    badge: 'Legacy 2.5',
    badgeVi: 'Thế Hệ 2.5',
    descEn: 'Prior generation model (may only be available to older account keys).',
    descVi: 'Mô hình thế hệ 2.5 (dành cho các tài khoản cũ).'
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    badge: 'Legacy 2.5 Pro',
    badgeVi: 'Thế Hệ 2.5 Pro',
    descEn: 'Prior generation Pro model for existing accounts.',
    descVi: 'Mô hình Pro thế hệ 2.5.'
  }
];

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timerId);
  }
}

function filterValidTextModels(modelsArray = []) {
  return modelsArray
    .filter((m) =>
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((id) => {
      const lower = id.toLowerCase();
      return (
        lower.includes('gemini') &&
        !lower.includes('embedding') &&
        !lower.includes('tts') &&
        !lower.includes('audio') &&
        !lower.includes('image') &&
        !lower.includes('live') &&
        !lower.includes('veo') &&
        !lower.includes('imagen') &&
        !lower.includes('robotics') &&
        !lower.includes('computer-use') &&
        !lower.includes('aqa')
      );
    });
}

function pickBestModel(validIds, preferredModel) {
  if (!validIds || validIds.length === 0) return preferredModel || 'gemini-3.8-flash';
  if (preferredModel && validIds.includes(preferredModel)) return preferredModel;

  // Ordered priority checks (never combine with || inside a single .find())
  return (
    validIds.find((id) => id === 'gemini-3.8-flash') ||
    validIds.find((id) => id.includes('3.8-flash')) ||
    validIds.find((id) => id.includes('3.8')) ||
    validIds.find((id) => id.includes('3.5-flash') || id.includes('3.0-flash')) ||
    validIds.find((id) => id.includes('flash') && !id.includes('1.5') && !id.includes('2.0')) ||
    validIds.find((id) => id.includes('flash')) ||
    validIds[0]
  );
}

export default function ApiKeyModal({
  isOpen,
  onClose,
  apiKey,
  onSaveApiKey,
  selectedModel = 'gemini-3.8-flash',
  onSelectModel,
  mainLanguage = 'en'
}) {
  const isEnglish = mainLanguage === 'en';
  const [inputKey, setInputKey] = useState(apiKey || '');
  const [currentModel, setCurrentModel] = useState(selectedModel || 'gemini-3.8-flash');
  const [customModelInput, setCustomModelInput] = useState('');
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusStep, setStatusStep] = useState('');
  const [testResult, setTestResult] = useState(null); // { success: boolean, message: string }
  const [discoveredModels, setDiscoveredModels] = useState([]);

  useEffect(() => {
    if (isOpen) {
      setInputKey(apiKey || '');
      setTestResult(null);
      setStatusStep('');
      const initialModel = selectedModel || 'gemini-3.8-flash';
      setCurrentModel(initialModel);
      const isPredefined = GEMINI_MODELS.some((m) => m.id === initialModel);
      if (!isPredefined && initialModel) {
        setIsCustomModel(true);
        setCustomModelInput(initialModel);
      } else {
        setIsCustomModel(false);
      }
    }
  }, [isOpen, apiKey, selectedModel]);

  if (!isOpen) return null;

  const getActiveChosenModel = () => {
    return isCustomModel ? (customModelInput.trim() || 'gemini-3.8-flash') : currentModel;
  };

  // Direct save without network ping (instant fallback)
  const handleDirectSave = () => {
    const trimmedKey = inputKey.trim();
    if (!trimmedKey) {
      setTestResult({
        success: false,
        message: isEnglish ? 'Please enter your Google Gemini API key.' : 'Vui lòng nhập API Key.'
      });
      return;
    }
    const chosenModel = getActiveChosenModel();
    onSelectModel(chosenModel);
    onSaveApiKey(trimmedKey);
    setTestResult({
      success: true,
      message: isEnglish
        ? `Saved key with model: ${chosenModel}`
        : `Đã lưu khóa API với mô hình: ${chosenModel}`
    });
    setTimeout(() => onClose(), 800);
  };

  const handleTestAndSave = async (e) => {
    e.preventDefault();
    const trimmedKey = inputKey.trim();
    if (!trimmedKey) {
      setTestResult({ 
        success: false, 
        message: isEnglish ? 'Please enter your Google Gemini API key.' : 'Vui lòng nhập API Key.' 
      });
      return;
    }

    setTesting(true);
    setTestResult(null);
    setStatusStep(isEnglish ? 'Checking API key (1/2)...' : 'Đang xác thực khóa API (1/2)...');

    let chosenModel = getActiveChosenModel();

    try {
      // Step 1: Validate key & list real available models via official /models endpoint (8s timeout)
      const modelsUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmedKey)}`;
      const modelsRes = await fetchWithTimeout(modelsUrl, { method: 'GET' }, 8000);

      if (!modelsRes.ok) {
        const errData = await modelsRes.json().catch(() => ({}));
        throw new Error(
          errData.error?.message || 
          (isEnglish ? `Invalid API Key (HTTP ${modelsRes.status}).` : `Khóa API không hợp lệ (HTTP ${modelsRes.status}).`)
        );
      }

      const modelsData = await modelsRes.json();
      const validModels = filterValidTextModels(modelsData.models || []);
      setDiscoveredModels(validModels);

      // If user didn't pick a custom model and chosenModel isn't in account's list, pick best match cleanly
      if (!isCustomModel && validModels.length > 0 && !validModels.includes(chosenModel)) {
        chosenModel = pickBestModel(validModels, chosenModel);
      }

      // Step 2: Fast model ping with strict 10-second timeout and small maxOutputTokens
      setStatusStep(
        isEnglish 
          ? `Testing ${chosenModel} (2/2)...` 
          : `Đang thử mô hình ${chosenModel} (2/2)...`
      );

      const testModelPing = async (modelId) => {
        const pingUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
        return fetchWithTimeout(
          pingUrl,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }],
              generationConfig: { maxOutputTokens: 16 }
            })
          },
          10000
        );
      };

      let pingRes;
      try {
        pingRes = await testModelPing(chosenModel);
      } catch (pingErr) {
        // If only Step 2 timed out, Step 1 ALREADY verified the key is valid!
        if (pingErr.name === 'AbortError') {
          setCurrentModel(chosenModel);
          onSelectModel(chosenModel);
          onSaveApiKey(trimmedKey);
          setTestResult({
            success: true,
            message: isEnglish
              ? `API key verified & saved with ${chosenModel}! (Model response was slow during test ping, ready for use.)`
              : `Khóa API hợp lệ & đã lưu với ${chosenModel}! (Phản hồi thử nghiệm hơi chậm nhưng đã sẵn sàng sử dụng.)`
          });
          setTimeout(() => onClose(), 1800);
          return;
        }
        throw pingErr;
      }

      if (!pingRes.ok) {
        const pingErrData = await pingRes.json().catch(() => ({}));
        const rawErrMsg = pingErrData.error?.message || `HTTP ${pingRes.status}`;
        const isTransientOverload =
          pingRes.status === 503 ||
          pingRes.status === 429 ||
          /high demand|overloaded|temporarily unavailable|try again later|rate limit/i.test(rawErrMsg);

        // If the model is temporarily overloaded (503/429), Step 1 ALREADY verified the key is 100% valid!
        if (isTransientOverload) {
          // Try one alternative discovered model quickly (e.g. lite or pro) if available
          const altModel = validModels.find(
            (id) => id !== chosenModel && (id.includes('lite') || id.includes('3.8') || id.includes('flash'))
          );
          if (altModel) {
            setStatusStep(
              isEnglish
                ? `${chosenModel} busy, trying ${altModel}...`
                : `${chosenModel} đang quá tải, đang thử ${altModel}...`
            );
            try {
              const altRes = await testModelPing(altModel);
              if (altRes.ok) {
                setCurrentModel(altModel);
                const isPredefined = GEMINI_MODELS.some((m) => m.id === altModel);
                setIsCustomModel(!isPredefined);
                if (!isPredefined) setCustomModelInput(altModel);
                onSelectModel(altModel);
                onSaveApiKey(trimmedKey);
                setTestResult({
                  success: true,
                  message: isEnglish
                    ? `API Key verified & saved! (${chosenModel} had high demand, so auto-switched to ${altModel}.)`
                    : `Khóa API hợp lệ & đã lưu! (${chosenModel} đang cao điểm nên đã chuyển sang ${altModel}.)`
                });
                setTimeout(() => onClose(), 1800);
                return;
              }
            } catch {
              // Ignore fallback ping error and save anyway below
            }
          }

          // Save the valid key anyway — don't block the user because of Google's temporary 503 spike!
          setCurrentModel(chosenModel);
          onSelectModel(chosenModel);
          onSaveApiKey(trimmedKey);
          setTestResult({
            success: true,
            message: isEnglish
              ? `API Key verified & saved! Note: Google reports temporary high demand on ${chosenModel} right now. You can pick another live model below or start using the app in a moment.`
              : `Khóa API hợp lệ & đã lưu! Lưu ý: Google báo ${chosenModel} đang quá tải tạm thời — bạn có thể chọn mô hình khác bên dưới hoặc thử lại sau ít phút.`
          });
          return;
        }

        // Auto-heal if Google recommends a specific replacement model in error text
        const match = rawErrMsg.match(/use\s+models\/([a-zA-Z0-9._-]+)/i);
        const suggestedModel = match?.[1] || (chosenModel !== 'gemini-3.8-flash' ? 'gemini-3.8-flash' : null);

        if (suggestedModel && suggestedModel !== chosenModel) {
          setStatusStep(
            isEnglish 
              ? `Switching to ${suggestedModel}...` 
              : `Đang chuyển sang ${suggestedModel}...`
          );
          try {
            const retryRes = await testModelPing(suggestedModel);
            if (retryRes.ok || retryRes.status === 503 || retryRes.status === 429) {
              chosenModel = suggestedModel;
              setCurrentModel(suggestedModel);
              setIsCustomModel(!GEMINI_MODELS.some((m) => m.id === suggestedModel));
              if (!GEMINI_MODELS.some((m) => m.id === suggestedModel)) {
                setCustomModelInput(suggestedModel);
              }
              onSelectModel(suggestedModel);
              onSaveApiKey(trimmedKey);
              setTestResult({
                success: true,
                message: retryRes.ok
                  ? (isEnglish
                      ? `Connected & upgraded automatically to ${suggestedModel}!`
                      : `Kết nối thành công & tự động nâng cấp sang ${suggestedModel}!`)
                  : (isEnglish
                      ? `API Key verified & upgraded to ${suggestedModel}! (Google reports temporary high demand — ready to use.)`
                      : `Khóa API hợp lệ & đã nâng cấp sang ${suggestedModel}! (Google đang có lưu lượng cao tạm thời.)`)
              });
              if (retryRes.ok) setTimeout(() => onClose(), 1500);
              return;
            }
          } catch (retryErr) {
            if (retryErr.name === 'AbortError') {
              onSelectModel(suggestedModel);
              onSaveApiKey(trimmedKey);
              setTestResult({
                success: true,
                message: isEnglish
                  ? `API key verified & saved with ${suggestedModel}!`
                  : `Khóa API hợp lệ & đã lưu với ${suggestedModel}!`
              });
              setTimeout(() => onClose(), 1500);
              return;
            }
          }
        }

        throw new Error(rawErrMsg);
      }

      // Success!
      setCurrentModel(chosenModel);
      onSelectModel(chosenModel);
      onSaveApiKey(trimmedKey);
      setTestResult({
        success: true,
        message: isEnglish 
          ? `Gemini API Key verified with model: ${chosenModel}!`
          : `Khóa API Gemini hợp lệ và đã kích hoạt mô hình: ${chosenModel}!`
      });

      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      const msg =
        err.name === 'AbortError'
          ? (isEnglish
              ? 'Connection timed out after 8 seconds. Check your internet/VPN, or click "Save Without Test".'
              : 'Quá thời gian kết nối (8 giây). Vui lòng kiểm tra mạng/VPN, hoặc bấm "Lưu Nhanh".')
          : (err.message || (isEnglish ? 'API Key verification failed.' : 'Lỗi kiểm tra API Key.'));
      setTestResult({
        success: false,
        message: msg
      });
    } finally {
      setTesting(false);
      setStatusStep('');
    }
  };

  const handleClearKey = () => {
    setInputKey('');
    setDiscoveredModels([]);
    onSaveApiKey('');
    setTestResult({ 
      success: true, 
      message: isEnglish ? 'API Key removed.' : 'Đã xóa khóa API.' 
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-8">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 to-amber-700 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg">
                {isEnglish ? "Google Gemini AI & Model Selector" : "Cài Đặt Google Gemini & Chọn Mô Hình"}
              </h2>
              <p className="text-xs text-amber-100">
                {isEnglish 
                  ? "Featuring Google's latest Gemini 3.8 Flash & 3.8 Pro" 
                  : "Hỗ trợ các mô hình mới nhất Gemini 3.8 Flash & 3.8 Pro"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          
          {/* Free Tier Info Banner */}
          <div className="bg-amber-50 rounded-xl p-4 border border-amber-200/80 text-xs text-slate-700 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-900">
              <Sparkles className="w-4 h-4 text-amber-700" />
              <span>{isEnglish ? "Google AI Studio Free Tier" : "Gói Miễn Phí Tại Google AI Studio"}</span>
            </div>
            <p className="leading-relaxed">
              {isEnglish 
                ? "Google has updated its latest models to Gemini 3.8 Flash. Enjoy the generous free tier up to 1,500 daily requests!"
                : "Google đã nâng cấp mô hình mới nhất sang Gemini 3.8 Flash. Tận hưởng gói miễn phí lên tới 1.500 yêu cầu / ngày!"}
            </p>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-amber-800 hover:text-amber-950 font-bold underline cursor-pointer pt-1"
            >
              <span>{isEnglish ? "Get Free API Key at Google AI Studio" : "Lấy API Key Miễn Phí Tại Google AI Studio"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Form */}
          <form onSubmit={handleTestAndSave} className="space-y-4">
            
            {/* API Key Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Google Gemini API Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={inputKey}
                  onChange={(e) => setInputKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-700 mt-1 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                {isEnglish 
                  ? "Stored securely in your local browser storage. Never transmitted to third-party servers."
                  : "Khóa được lưu bảo mật trong trình duyệt của bạn (LocalStorage) và không gửi tới bất kỳ máy chủ nào khác."}
              </p>
            </div>

            {/* Model Selection Radios */}
            <div className="pt-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>{isEnglish ? "Select Gemini Model" : "Chọn Mô Hình Gemini"}</span>
                <span className="text-[11px] font-normal text-slate-500 lowercase">
                  active: {isCustomModel ? (customModelInput || 'custom') : currentModel}
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GEMINI_MODELS.map((m) => {
                  const isChecked = !isCustomModel && currentModel === m.id;
                  return (
                    <div
                      key={m.id}
                      onClick={() => {
                        setIsCustomModel(false);
                        setCurrentModel(m.id);
                      }}
                      className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                        isChecked 
                          ? 'border-amber-600 bg-amber-50/80 ring-1 ring-amber-600/20 shadow-xs' 
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs text-slate-900">{m.name}</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                            isChecked ? 'bg-amber-200 text-amber-950' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {isEnglish ? m.badge : m.badgeVi}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {isEnglish ? m.descEn : m.descVi}
                        </p>
                      </div>

                      <div className="mt-2 pt-1 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                        <code>{m.id}</code>
                        {isChecked && <CheckCircle2 className="w-3.5 h-3.5 text-amber-700" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Discovered Live Models from User's Account (shown after fetching /models) */}
              {discoveredModels.length > 0 && (
                <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                    <RefreshCw className="w-3 h-3 text-emerald-600" />
                    <span>
                      {isEnglish
                        ? `Live Models Available on Your Key (${discoveredModels.length}):`
                        : `Các Mô Hình Khả Dụng Trên Khóa Của Bạn (${discoveredModels.length}):`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {discoveredModels.map((modelId) => {
                      const active = getActiveChosenModel() === modelId;
                      return (
                        <button
                          key={modelId}
                          type="button"
                          onClick={() => {
                            const isPredefined = GEMINI_MODELS.some((m) => m.id === modelId);
                            if (isPredefined) {
                              setIsCustomModel(false);
                              setCurrentModel(modelId);
                            } else {
                              setIsCustomModel(true);
                              setCustomModelInput(modelId);
                            }
                          }}
                          className={`text-[11px] font-mono px-2 py-0.5 rounded-md border cursor-pointer transition-all ${
                            active
                              ? 'bg-amber-700 text-white border-amber-700 font-bold'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
                          }`}
                        >
                          {modelId}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Custom Model Input Option */}
              <div className="mt-2.5">
                <div 
                  onClick={() => setIsCustomModel(true)}
                  className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isCustomModel ? 'border-amber-600 bg-amber-50/60' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800">
                      {isEnglish ? "Custom Model Name (Advanced)" : "Tên Mô Hình Tự Nhập (Nâng Cao)"}
                    </span>
                    <input
                      type="radio"
                      checked={isCustomModel}
                      onChange={() => setIsCustomModel(true)}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                  </div>
                  {isCustomModel && (
                    <input
                      type="text"
                      value={customModelInput}
                      onChange={(e) => setCustomModelInput(e.target.value)}
                      placeholder="e.g. gemini-3.8-flash or gemini-3.8-pro"
                      className="w-full mt-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  )}
                </div>
              </div>

            </div>

            {/* Test result message */}
            {testResult && (
              <div className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                testResult.success 
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}>
                {testResult.success ? (
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span className="break-words">{testResult.message}</span>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-3">
                {apiKey && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline cursor-pointer"
                  >
                    {isEnglish ? "Remove Key" : "Xóa Khóa"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDirectSave}
                  disabled={testing}
                  className="text-xs font-semibold text-slate-600 hover:text-amber-800 underline cursor-pointer disabled:opacity-50"
                  title="Save key & model directly without running a live ping"
                >
                  {isEnglish ? "Save Without Test" : "Lưu Nhanh (Bỏ Qua Thử)"}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  {isEnglish ? "Close" : "Đóng"}
                </button>
                <button
                  type="submit"
                  disabled={testing}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {testing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{statusStep || (isEnglish ? "Validating..." : "Đang Kiểm Tra...")}</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{isEnglish ? "Save & Activate" : "Lưu & Kích Hoạt"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </form>

        </div>

      </div>
    </div>
  );
}
