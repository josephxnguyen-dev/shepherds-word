import React, { useState, useEffect } from 'react';
import { 
  X, 
  Key, 
  ExternalLink, 
  Check, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  Sparkles, 
  ShieldCheck, 
  Loader2, 
  Cpu, 
  CheckCircle2 
} from 'lucide-react';

export const GEMINI_MODELS = [
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    badge: 'Latest & Recommended',
    badgeVi: 'Mới Nhất (Khuyên Dùng)',
    descEn: 'Google’s latest generation model. Fastest, highest quality, and 100% free tier on Google AI Studio.',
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
  const [testResult, setTestResult] = useState(null); // { success: boolean, message: string }

  useEffect(() => {
    setInputKey(apiKey || '');
  }, [apiKey]);

  useEffect(() => {
    // If the saved model was the obsolete 2.5 or 1.5, auto-upgrade to 3.8
    if (!selectedModel || selectedModel === 'gemini-1.5-flash' || selectedModel === 'gemini-2.5-flash') {
      setCurrentModel('gemini-3.8-flash');
      if (onSelectModel) onSelectModel('gemini-3.8-flash');
    } else {
      setCurrentModel(selectedModel);
      const isPredefined = GEMINI_MODELS.some(m => m.id === selectedModel);
      if (!isPredefined && selectedModel) {
        setIsCustomModel(true);
        setCustomModelInput(selectedModel);
      }
    }
  }, [selectedModel]);

  if (!isOpen) return null;

  const handleTestAndSave = async (e) => {
    e.preventDefault();
    if (!inputKey.trim()) {
      setTestResult({ 
        success: false, 
        message: isEnglish ? 'Please enter your Google Gemini API key.' : 'Vui lòng nhập API Key.' 
      });
      return;
    }

    setTesting(true);
    setTestResult(null);

    let chosenModel = isCustomModel ? (customModelInput.trim() || 'gemini-3.8-flash') : currentModel;

    try {
      // 1. First test official /models endpoint to verify the key and get available models
      const modelsUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${inputKey.trim()}`;
      const modelsRes = await fetch(modelsUrl);

      if (!modelsRes.ok) {
        const errData = await modelsRes.json().catch(() => ({}));
        throw new Error(
          errData.error?.message || 
          (isEnglish ? 'Invalid API Key or expired credentials.' : 'Khóa API không hợp lệ hoặc đã hết hạn.')
        );
      }

      const modelsData = await modelsRes.json();
      const fetchedModels = (modelsData.models || []).map(m => m.name.replace('models/', ''));

      // If the chosen model is 2.5-flash and account only has 3.8, auto-switch
      if (fetchedModels.length > 0 && !fetchedModels.includes(chosenModel)) {
        const bestMatch = fetchedModels.find(m => m.includes('3.8-flash') || m.includes('3.8') || m.includes('flash')) || fetchedModels[0];
        if (bestMatch) {
          chosenModel = bestMatch;
        }
      }

      // 2. Test ping with the candidate model
      const pingUrl = `https://generativelanguage.googleapis.com/v1beta/models/${chosenModel}:generateContent?key=${inputKey.trim()}`;
      const pingRes = await fetch(pingUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Ping' }] }]
        })
      });

      if (!pingRes.ok) {
        const pingErrData = await pingRes.json().catch(() => ({}));
        const rawErrMsg = pingErrData.error?.message || '';

        // Check if Google suggested a specific model in the error message
        const match = rawErrMsg.match(/use\s+models\/([a-zA-Z0-9.-]+)/i);
        if (match && match[1]) {
          const suggestedModel = match[1];
          // Retry with the suggested model directly
          const retryUrl = `https://generativelanguage.googleapis.com/v1beta/models/${suggestedModel}:generateContent?key=${inputKey.trim()}`;
          const retryRes = await fetch(retryUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'Ping' }] }]
            })
          });

          if (retryRes.ok) {
            setCurrentModel(suggestedModel);
            onSelectModel(suggestedModel);
            onSaveApiKey(inputKey.trim());
            setTestResult({
              success: true,
              message: isEnglish
                ? `Successfully connected & upgraded to Google's latest ${suggestedModel}!`
                : `Kết nối thành công & đã tự động nâng cấp sang ${suggestedModel} mới nhất của Google!`
            });
            setTimeout(() => onClose(), 1500);
            return;
          }
        }

        // Try gemini-3.8-flash as fallback
        const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${inputKey.trim()}`;
        const fallbackRes = await fetch(fallbackUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Ping' }] }]
          })
        });

        if (fallbackRes.ok) {
          setCurrentModel('gemini-3.8-flash');
          onSelectModel('gemini-3.8-flash');
          onSaveApiKey(inputKey.trim());
          setTestResult({
            success: true,
            message: isEnglish 
              ? `Connected successfully! Auto-selected active model: gemini-3.8-flash`
              : `Kết nối thành công! Đã tự động kích hoạt: gemini-3.8-flash`
          });
          setTimeout(() => onClose(), 1500);
          return;
        }

        throw new Error(rawErrMsg || `Model ${chosenModel} is currently not accessible.`);
      }

      setCurrentModel(chosenModel);
      onSelectModel(chosenModel);
      onSaveApiKey(inputKey.trim());
      setTestResult({
        success: true,
        message: isEnglish 
          ? `Gemini API Key verified with model: ${chosenModel}!`
          : `Khóa API Gemini hợp lệ và đã kích hoạt mô hình: ${chosenModel}!`
      });

      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setTestResult({ 
        success: false, 
        message: err.message || (isEnglish ? 'API Key verification failed.' : 'Lỗi kiểm tra API Key.') 
      });
    } finally {
      setTesting(false);
    }
  };

  const handleClearKey = () => {
    setInputKey('');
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
        <div className="p-6 space-y-5">
          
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
            <div className="pt-2">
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
              <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                testResult.success 
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}>
                {testResult.success ? (
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex items-center justify-between pt-2">
              {apiKey ? (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline cursor-pointer"
                >
                  {isEnglish ? "Remove Current Key" : "Xóa Khóa Hiện Tại"}
                </button>
              ) : <div></div>}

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
                      <span>{isEnglish ? "Validating Key & Model..." : "Đang Kiểm Tra..."}</span>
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
