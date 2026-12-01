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

// Fallback presets shown before live ListModels discovery runs
export const DEFAULT_GEMINI_MODELS = [
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    badge: 'Recommended',
    badgeVi: 'Khuyên Dùng',
    descEn: 'Google’s latest Flash model. Fast, high quality, and free tier on Google AI Studio.',
    descVi: 'Mô hình Flash mới nhất của Google. Tốc độ cao, thần học chuẩn và hỗ trợ miễn phí.'
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    badge: 'Standard',
    badgeVi: 'Tiêu Chuẩn',
    descEn: 'Available on existing Google AI Studio accounts.',
    descVi: 'Khả dụng trên các tài khoản Google AI Studio hiện có.'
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

export function extractLiveGeminiModels(modelsArray = []) {
  const filtered = modelsArray
    .filter((m) =>
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => ({
      id: m.name.replace(/^models\//, ''),
      name: m.displayName || m.name.replace(/^models\//, ''),
      description: m.description || ''
    }))
    .filter((m) => {
      const lower = m.id.toLowerCase();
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
        !lower.includes('aqa') &&
        !lower.includes('1.0') &&
        !lower.includes('1.5')
      );
    });

  // Sort newest / flash models to the top
  const scoreModel = (id) => {
    const l = id.toLowerCase();
    if (l === 'gemini-3.8-flash') return 100;
    if (l.includes('3.8-flash')) return 95;
    if (l.includes('3.8')) return 90;
    if (l.includes('3.5') || l.includes('3.0')) return 80;
    if (l.includes('2.5-flash') && !l.includes('lite')) return 70;
    if (l.includes('2.5-pro')) return 65;
    if (l.includes('flash-lite') || l.includes('lite')) return 60;
    if (l.includes('flash')) return 50;
    if (l.includes('pro')) return 40;
    return 10;
  };

  return filtered.sort((a, b) => scoreModel(b.id) - scoreModel(a.id));
}

function pickBestModel(liveModels, preferredModel) {
  if (!liveModels || liveModels.length === 0) return preferredModel || 'gemini-3.8-flash';
  const ids = liveModels.map((m) => m.id);
  if (preferredModel && ids.includes(preferredModel)) return preferredModel;
  return ids[0];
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
  const [loadingModels, setLoadingModels] = useState(false);
  const [statusStep, setStatusStep] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [liveModels, setLiveModels] = useState([]);

  const loadLiveModels = async (keyToUse) => {
    const trimmed = (keyToUse || '').trim();
    if (!trimmed) return [];
    setLoadingModels(true);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmed)}`;
      const res = await fetchWithTimeout(url, { method: 'GET' }, 8000);
      if (!res.ok) return [];
      const data = await res.json();
      const extracted = extractLiveGeminiModels(data.models || []);
      setLiveModels(extracted);
      return extracted;
    } catch {
      return [];
    } finally {
      setLoadingModels(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setInputKey(apiKey || '');
      setTestResult(null);
      setStatusStep('');
      const initialModel =
        selectedModel && selectedModel !== 'gemini-3.8-pro' && selectedModel !== 'gemini-1.5-flash'
          ? selectedModel
          : 'gemini-3.8-flash';
      setCurrentModel(initialModel);
      setIsCustomModel(false);

      // Automatically fetch real live models if key is already present
      if (apiKey && apiKey.trim()) {
        loadLiveModels(apiKey);
      }
    }
  }, [isOpen, apiKey, selectedModel]);

  if (!isOpen) return null;

  const displayedModels =
    liveModels.length > 0
      ? liveModels.slice(0, 8).map((m, idx) => ({
          id: m.id,
          name: m.name,
          badge: idx === 0 ? 'Recommended' : m.id.includes('pro') ? 'Pro' : m.id.includes('lite') ? 'Lite' : 'Live',
          badgeVi: idx === 0 ? 'Khuyên Dùng' : m.id.includes('pro') ? 'Chuyên Sâu' : m.id.includes('lite') ? 'Nhẹ' : 'Khả Dụng',
          descEn: m.description || `Live model available on your Google AI Studio key.`,
          descVi: m.description || `Mô hình thực tế khả dụng trên khóa Google AI Studio của bạn.`
        }))
      : DEFAULT_GEMINI_MODELS;

  const getActiveChosenModel = () => {
    return isCustomModel ? (customModelInput.trim() || 'gemini-3.8-flash') : currentModel;
  };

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
    setStatusStep(isEnglish ? 'Checking API key & models (1/2)...' : 'Đang xác thực khóa & danh sách mô hình (1/2)...');

    let chosenModel = getActiveChosenModel();

    try {
      // Step 1: Validate key & list REAL models via Google ListModels (8s timeout)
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
      const validModels = extractLiveGeminiModels(modelsData.models || []);
      setLiveModels(validModels);

      const validIds = validModels.map((m) => m.id);
      if (!isCustomModel && validIds.length > 0 && !validIds.includes(chosenModel)) {
        chosenModel = pickBestModel(validModels, chosenModel);
      }

      // Step 2: Fast ping with strict 10-second timeout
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
        if (pingErr.name === 'AbortError') {
          setCurrentModel(chosenModel);
          onSelectModel(chosenModel);
          onSaveApiKey(trimmedKey);
          setTestResult({
            success: true,
            message: isEnglish
              ? `API key verified & saved with ${chosenModel}! (Model response was slow during test ping, ready to use.)`
              : `Khóa API hợp lệ & đã lưu với ${chosenModel}! (Phản hồi thử nghiệm hơi chậm nhưng đã sẵn sàng sử dụng.)`
          });
          setTimeout(() => onClose(), 1600);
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

        if (isTransientOverload) {
          // Try one real alternative from Google's ListModels response
          const altModel = validIds.find((id) => id !== chosenModel);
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
                setIsCustomModel(false);
                onSelectModel(altModel);
                onSaveApiKey(trimmedKey);
                setTestResult({
                  success: true,
                  message: isEnglish
                    ? `API Key verified & saved! (${chosenModel} had high demand, switched to ${altModel}.)`
                    : `Khóa API hợp lệ & đã lưu! (${chosenModel} đang cao điểm, đã chuyển sang ${altModel}.)`
                });
                setTimeout(() => onClose(), 1600);
                return;
              }
            } catch {
              // Save valid key below
            }
          }

          setCurrentModel(chosenModel);
          onSelectModel(chosenModel);
          onSaveApiKey(trimmedKey);
          setTestResult({
            success: true,
            message: isEnglish
              ? `API Key verified & saved! Note: Google reports temporary high demand on ${chosenModel} right now. You can pick another live model listed above or retry shortly.`
              : `Khóa API hợp lệ & đã lưu! Lưu ý: Google báo ${chosenModel} đang quá tải tạm thời — bạn có thể chọn mô hình khác phía trên hoặc thử lại sau ít phút.`
          });
          return;
        }

        // Auto-heal if Google suggests a specific model in error message
        const match = rawErrMsg.match(/use\s+models\/([a-zA-Z0-9._-]+)/i);
        const suggestedModel = match?.[1] || validIds.find((id) => id !== chosenModel);

        if (suggestedModel && suggestedModel !== chosenModel) {
          setStatusStep(
            isEnglish 
              ? `Switching to ${suggestedModel}...` 
              : `Đang chuyển sang ${suggestedModel}...`
          );
          try {
            const retryRes = await testModelPing(suggestedModel);
            if (retryRes.ok || retryRes.status === 503 || retryRes.status === 429) {
              setCurrentModel(suggestedModel);
              setIsCustomModel(false);
              onSelectModel(suggestedModel);
              onSaveApiKey(trimmedKey);
              setTestResult({
                success: true,
                message: retryRes.ok
                  ? (isEnglish
                      ? `Connected & switched automatically to ${suggestedModel}!`
                      : `Kết nối thành công & đã chuyển sang ${suggestedModel}!`)
                  : (isEnglish
                      ? `API Key verified & saved with ${suggestedModel}! (Temporary high demand at Google.)`
                      : `Khóa API hợp lệ & đã lưu với ${suggestedModel}!`)
              });
              if (retryRes.ok) setTimeout(() => onClose(), 1500);
              return;
            }
          } catch {
            // Fall through to error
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
    setLiveModels([]);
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
                  ? "Auto-discovers live models available on your Google AI Studio key" 
                  : "Tự động nhận diện các mô hình thực tế khả dụng trên khóa Google của bạn"}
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
                ? "Paste your Google AI Studio key and click 'Refresh Models' or 'Save & Activate' to automatically see every live Gemini model supported on your account."
                : "Dán khóa Google AI Studio và bấm 'Tải Danh Sách Mô Hình' hoặc 'Lưu & Kích Hoạt' để tự động hiển thị đúng các mô hình Gemini khả dụng trên tài khoản của bạn."}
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Google Gemini API Key
                </label>
                {inputKey.trim() && (
                  <button
                    type="button"
                    onClick={() => loadLiveModels(inputKey)}
                    disabled={loadingModels}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-900 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingModels ? 'animate-spin' : ''}`} />
                    <span>{isEnglish ? "Refresh Live Models" : "Tải Mô Hình Thực Tế"}</span>
                  </button>
                )}
              </div>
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

            {/* Model Selection Grid (Live from Google ListModels when loaded!) */}
            <div className="pt-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>
                  {liveModels.length > 0
                    ? (isEnglish ? `Live Models on Your Key (${liveModels.length})` : `Mô Hình Thực Tế Trên Khóa (${liveModels.length})`)
                    : (isEnglish ? "Select Gemini Model" : "Chọn Mô Hình Gemini")}
                </span>
                <span className="text-[11px] font-normal text-slate-500 lowercase">
                  active: {getActiveChosenModel()}
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {displayedModels.map((m) => {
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
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="font-bold text-xs text-slate-900 truncate">{m.name}</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                            isChecked ? 'bg-amber-200 text-amber-950' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {isEnglish ? m.badge : m.badgeVi}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                          {isEnglish ? m.descEn : m.descVi}
                        </p>
                      </div>

                      <div className="mt-2 pt-1 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <code className="truncate">{m.id}</code>
                        {isChecked && <CheckCircle2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Extra Live Models Chips if account has more than 8 */}
              {liveModels.length > 8 && (
                <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                    {isEnglish ? "More models on your key:" : "Các mô hình khác trên khóa của bạn:"}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                    {liveModels.slice(8).map((m) => {
                      const active = getActiveChosenModel() === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setIsCustomModel(false);
                            setCurrentModel(m.id);
                          }}
                          className={`text-[11px] font-mono px-2 py-0.5 rounded-md border cursor-pointer ${
                            active
                              ? 'bg-amber-700 text-white border-amber-700 font-bold'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
                          }`}
                        >
                          {m.id}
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
                      {isEnglish ? "Custom Model ID (Advanced)" : "Tên Mô Hình Tự Nhập (Nâng Cao)"}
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
                      placeholder="e.g. gemini-3.8-flash"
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
