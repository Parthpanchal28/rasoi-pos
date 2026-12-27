import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import { useToast } from '../context/ToastContext';
import { VegDot } from './VegDot';

interface ScannedItem {
  id: string;
  category: string;
  name: string;
  price: number;
  is_veg: boolean;
  selected: boolean;
}

interface MenuScannerModalProps {
  onClose: () => void;
}

const GEMINI_KEY_STORAGE = 'rasoi_pos_gemini_key';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function MenuScannerModal({ onClose }: MenuScannerModalProps) {
  const { state, addCategory, addMenuItem } = usePos();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || '';
  const [apiKey, setApiKey] = useState(
    () => envKey || localStorage.getItem(GEMINI_KEY_STORAGE) || ''
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState<ScannedItem[]>([]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setPreviewUrl(URL.createObjectURL(file));

    const key = apiKey.trim();
    if (!key) {
      setError(
        'Please enter your Gemini API Key (or set VITE_GEMINI_API_KEY) to auto-scan menu photos.'
      );
      return;
    }

    localStorage.setItem(GEMINI_KEY_STORAGE, key);
    setScanning(true);
    try {
      const base64 = await fileToBase64(file);
      const mimeType = file.type || 'image/jpeg';

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          key
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: 'Extract every restaurant menu item from this image. Return ONLY a valid JSON array (no markdown, no explanation) where each element has: {"category": string, "name": string, "price": number, "is_veg": boolean}. Guess is_veg accurately (chicken, mutton, fish, egg, prawn = false, others = true). Use clean INR numeric prices.',
                  },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: base64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
            },
          }),
        }
      );

      if (!res.ok) {
        throw new Error(`API error (${res.status}). Check your Gemini API key.`);
      }

      const data = await res.json();
      const rawText: string =
        data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
      const cleaned = rawText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      const parsed = JSON.parse(cleaned) as Array<{
        category?: string;
        name?: string;
        price?: number;
        is_veg?: boolean;
      }>;

      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Could not detect menu items. Try a clearer photo.');
      }

      setItems(
        parsed
          .filter((p) => p?.name && Number(p.price) > 0)
          .map((p, idx) => ({
            id: `${Date.now()}-${idx}`,
            category: (p.category || 'General').trim(),
            name: String(p.name).trim(),
            price: Math.round(Number(p.price)),
            is_veg: p.is_veg !== false,
            selected: true,
          }))
      );
      showToast(`Detected ${parsed.length} items from menu photo!`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to scan menu image.');
    } finally {
      setScanning(false);
    }
  };

  const handleImport = () => {
    const chosen = items.filter((i) => i.selected && i.name.trim() && i.price > 0);
    if (chosen.length === 0) return;

    // Build category map (reuse existing categories case-insensitively)
    const catMap = new Map<string, string>();
    for (const c of state.categories) {
      catMap.set(c.name.trim().toLowerCase(), c.id);
    }

    // Create missing categories first
    for (const item of chosen) {
      const key = item.category.trim().toLowerCase();
      if (!catMap.has(key)) {
        addCategory(item.category.trim());
        catMap.set(key, ''); // fallback handled by PosContext / next render
      }
    }

    // Add items cleanly
    for (const item of chosen) {
      const existingCatId = catMap.get(item.category.trim().toLowerCase()) || state.categories[0]?.id || '';
      addMenuItem({
        name: item.name.trim(),
        price: item.price,
        category_id: existingCatId,
        is_veg: item.is_veg,
        is_available: true,
      });
    }

    showToast(`Imported ${chosen.length} dishes to your menu!`, 'success');
    onClose();
  };

  const selectedCount = items.filter((i) => i.selected).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl p-5 flex flex-col shadow-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Scan Menu Card Photo</h3>
              <p className="text-[11px] text-slate-500">
                Click or upload menu photo → auto-add dishes
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-3 flex-1 pr-0.5">
          {/* API Key Input (hidden if env var is baked into build) */}
          {!envKey && (
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                Gemini Vision API Key (saved securely on this device)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-mono"
              />
            </div>
          )}

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
          />

          {/* Capture / Upload Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.setAttribute('capture', 'environment');
                  fileInputRef.current.click();
                }
              }}
              disabled={scanning}
              className="min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Camera className="w-4 h-4" /> Take Photo
            </button>
            <button
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.removeAttribute('capture');
                  fileInputRef.current.click();
                }
              }}
              disabled={scanning}
              className="min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <ImagePlus className="w-4 h-4" /> Upload Image
            </button>
          </div>

          {previewUrl && (
            <div className="relative rounded-xl overflow-hidden border border-slate-200 max-h-40">
              <img
                src={previewUrl}
                alt="Menu preview"
                className="w-full h-40 object-cover"
              />
              {scanning && (
                <div className="absolute inset-0 bg-slate-900/60 flex flex-col items-center justify-center text-white gap-2">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-xs font-bold">Reading menu items...</span>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {/* Extracted Review List */}
          {items.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Detected Items ({selectedCount}/{items.length})</span>
                <button
                  onClick={() =>
                    setItems((prev) => prev.map((it) => ({ ...it, selected: true })))
                  }
                  className="text-orange-600 hover:underline"
                >
                  Select All
                </button>
              </div>
              {items.map((it) => (
                <div
                  key={it.id}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                    it.selected
                      ? 'bg-orange-50/40 border-orange-300'
                      : 'bg-slate-50 border-slate-200 opacity-60'
                  }`}
                >
                  <button
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, selected: !x.selected } : x))
                      )
                    }
                    className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                      it.selected
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : 'bg-white border-slate-300 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                  <button
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, is_veg: !x.is_veg } : x))
                      )
                    }
                    title="Toggle Veg/Non-Veg"
                  >
                    <VegDot isVeg={it.is_veg} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={it.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, name: e.target.value } : x))
                        )
                      }
                      className="w-full text-xs font-bold text-slate-900 bg-transparent focus:outline-none"
                    />
                    <div className="text-[10px] font-semibold text-slate-500">
                      {it.category}
                    </div>
                  </div>
                  <input
                    type="number"
                    value={it.price}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) =>
                          x.id === it.id ? { ...x, price: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                    className="w-16 h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-right text-xs font-bold tabular-nums"
                  />
                  <button
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                    className="p-1 text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <button
            onClick={handleImport}
            disabled={selectedCount === 0}
            className="mt-3 w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            Import {selectedCount} Dishes to Menu
          </button>
        )}
      </div>
    </div>
  );
}
