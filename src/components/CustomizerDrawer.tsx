import { useEffect, useState } from 'react';
import { Check, Download, FileText, Link2, RotateCcw, Save, X } from 'lucide-react';
import type { SkyConfig } from '../types/surprise';
import { downloadStandaloneHtml } from '../utils/exportHtml';
import { buildSkyShareUrl, DEFAULT_SKY_CONFIG } from '../utils/storage';

interface CustomizerDrawerProps {
  open: boolean;
  config: SkyConfig;
  onClose: () => void;
  onSave: (next: SkyConfig) => void;
  onReset: () => void;
}

type TabKey = 'gate' | 'messages' | 'finale';

export function CustomizerDrawer({
  open,
  config,
  onClose,
  onSave,
  onReset,
}: CustomizerDrawerProps) {
  const [draft, setDraft] = useState<SkyConfig>(config);
  const [tab, setTab] = useState<TabKey>('gate');
  const [notice, setNotice] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setNotice('');
      setConfirmReset(false);
    }
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const update = <K extends keyof SkyConfig>(key: K, value: SkyConfig[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    const cleaned: SkyConfig = {
      ...draft,
      password: draft.password.trim() || DEFAULT_SKY_CONFIG.password,
      greetingTitle: draft.greetingTitle.trim() || DEFAULT_SKY_CONFIG.greetingTitle,
      skySubtitle: draft.skySubtitle.trim() || DEFAULT_SKY_CONFIG.skySubtitle,
    };
    onSave(cleaned);
    setNotice('تم الحفظ بنجاح');
    window.setTimeout(() => setNotice(''), 2500);
  };

  const handleShare = async () => {
    const cleaned: SkyConfig = {
      ...draft,
      password: draft.password.trim() || DEFAULT_SKY_CONFIG.password,
    };
    onSave(cleaned);
    const shareUrl = buildSkyShareUrl(cleaned);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setNotice('تم نسخ رابط المشاركة — ابعته مباشرة');
    } catch {
      setNotice('تم الحفظ، يمكنك مشاركة رابط الصفحة الآن');
    }
    window.setTimeout(() => setNotice(''), 3500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تعديل السما والباسورد"
      className="fixed inset-0 z-50 flex justify-start bg-[#07091B]/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-[#131430] border-e border-white/10 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">تعديل المفاجأة</h2>
            <p className="text-xs text-white/60">عدّل الباسورد أو الرسائل وانسخ رابط المشاركة</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-full border border-white/15 text-white/70 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/10">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/5">
            {(
              [
                { id: 'gate', label: 'القفل' },
                { id: 'messages', label: 'الـ 10 نجوم' },
                { id: 'finale', label: 'النهاية' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#E5B85B] text-[#1D1528]'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {tab === 'gate' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  العنوان اللي فوق
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.greetingTitle}
                  onChange={(e) => update('greetingTitle', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white text-right focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  السطر تحت العنوان
                </label>
                <input
                  type="text"
                  value={draft.skySubtitle}
                  onChange={(e) => update('skySubtitle', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  الباسورد
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.password}
                  onChange={(e) => update('password', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white text-right focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  كلام زرار الفتح
                </label>
                <input
                  type="text"
                  value={draft.unlockButtonLabel}
                  onChange={(e) => update('unlockButtonLabel', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  عنوان شاشة النجوم
                </label>
                <input
                  type="text"
                  value={draft.constellationTitle}
                  onChange={(e) => update('constellationTitle', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
            </>
          )}

          {tab === 'messages' && (
            <div className="space-y-3">
              {draft.messages.map((msg, idx) => (
                <div key={idx} className="flex items-center gap-2.5">
                  <span className="font-mono text-xs tabular-nums text-[#E5B85B] w-6 shrink-0">
                    {(idx + 1).toString().padStart(2, '0')}
                  </span>
                  <input
                    type="text"
                    value={msg}
                    onChange={(e) =>
                      update(
                        'messages',
                        draft.messages.map((m, i) => (i === idx ? e.target.value : m))
                      )
                    }
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'finale' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  الجملة الرئيسية بعد اكتمال القلب
                </label>
                <input
                  type="text"
                  value={draft.finalHeadline}
                  onChange={(e) => update('finalHeadline', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  السؤال
                </label>
                <input
                  type="text"
                  value={draft.finalQuestion}
                  onChange={(e) => update('finalQuestion', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-white/85 mb-1.5">
                    الزرار الأول
                  </label>
                  <input
                    type="text"
                    value={draft.yesButtonOne}
                    onChange={(e) => update('yesButtonOne', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/85 mb-1.5">
                    الزرار الثاني
                  </label>
                  <input
                    type="text"
                    value={draft.yesButtonTwo}
                    onChange={(e) => update('yesButtonTwo', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/85 mb-1.5">
                  الرسالة النهائية بعد الضغط
                </label>
                <input
                  type="text"
                  value={draft.acceptedMessage}
                  onChange={(e) => update('acceptedMessage', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#E5B85B]"
                />
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-4 border-t border-white/10 bg-[#0D0F29] space-y-3">
          {notice && (
            <p className="text-xs text-[#F5D27B] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{notice}</span>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-full bg-[#E5B85B] hover:bg-[#F0C86E] text-[#1D1528] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleaned = {
                    ...draft,
                    password: draft.password.trim() || DEFAULT_SKY_CONFIG.password,
                  };
                  onSave(cleaned);
                  downloadStandaloneHtml(cleaned);
                  setNotice('تم تحميل ملف index.html — ابعته على واتساب زي الفيديو');
                  window.setTimeout(() => setNotice(''), 3500);
                }}
                className="px-3.5 py-2 rounded-full border border-white/20 hover:border-[#E5B85B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#E5B85B]" />
                <span>ملف index.html</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleaned = {
                    ...draft,
                    password: draft.password.trim() || DEFAULT_SKY_CONFIG.password,
                  };
                  onSave(cleaned);
                  onClose();
                  window.setTimeout(() => window.print(), 180);
                }}
                className="px-3.5 py-2 rounded-full border border-white/20 hover:border-[#E5B85B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#E5B85B]" />
                <span>حفظ PDF</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="px-3.5 py-2 rounded-full border border-white/20 hover:border-[#E5B85B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[#E5B85B]" />
                <span>نسخ رابط</span>
              </button>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-xs text-white/55 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    setDraft(DEFAULT_SKY_CONFIG);
                    setConfirmReset(false);
                    setNotice('رجعنا الإعدادات الافتراضية');
                  }}
                  className="text-[#F5D27B] font-semibold cursor-pointer"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-white/60 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
