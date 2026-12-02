'use client';

import React, { useState, useRef } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ProductImportValidationReport, ProductImportResult } from '@/lib/types';
import { validateProductImport, parseImportContent } from '@/lib/productImportEngine';
import { getAdminAuthHeaders } from '@/lib/auth-context';
import {
  UploadSimple,
  FileCode,
  CheckCircle,
  WarningCircle,
  XCircle,
  Sparkle,
  Lightning,
  Eye,
  FloppyDisk,
  DownloadSimple,
} from '@phosphor-icons/react';

interface ProductImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete?: () => Promise<void>;
}

export function ProductImportModal({
  isOpen,
  onClose,
  onImportComplete,
}: ProductImportModalProps) {
  const [jsonText, setJsonText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsedProducts, setParsedProducts] = useState<any[]>([]);
  const [validationReport, setValidationReport] = useState<ProductImportValidationReport | null>(null);

  const [isDryRun, setIsDryRun] = useState(true);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [isProcessing, setIsProcessing] = useState(false);
  const [importResult, setImportResult] = useState<ProductImportResult | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [isScraping, setIsScraping] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setApiError(null);
    setImportResult(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        setJsonText(content);
        const parsed = parseImportContent(content);
        setParsedProducts(parsed);
        const report = validateProductImport(parsed);
        setValidationReport(report);
      } catch (err: any) {
        setApiError(`Failed to parse file: ${err.message || String(err)}`);
        setValidationReport(null);
        setParsedProducts([]);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTextChange = (text: string) => {
    setJsonText(text);
    setApiError(null);
    setImportResult(null);

    if (!text.trim()) {
      setParsedProducts([]);
      setValidationReport(null);
      return;
    }

    try {
      const parsed = parseImportContent(text);
      setParsedProducts(parsed);
      const report = validateProductImport(parsed);
      setValidationReport(report);
    } catch (err: any) {
      setValidationReport(null);
      setParsedProducts([]);
    }
  };

  const handleExecuteImport = async (overrideDryRun?: boolean) => {
    if (parsedProducts.length === 0) return;

    const dryRunParam = overrideDryRun !== undefined ? overrideDryRun : isDryRun;
    setIsProcessing(true);
    setApiError(null);
    setImportResult(null);

    try {
      const res = await fetch(`/api/admin/products?dryRun=${dryRunParam}&mode=${mode}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(await getAdminAuthHeaders()),
        },
        body: JSON.stringify(parsedProducts),
      });

      const data = await res.json();

      if (!res.ok) {
        setApiError(data.error || 'Import request failed.');
        if (data.report) {
          setValidationReport(data.report);
        }
        return;
      }

      if (data.report) {
        setValidationReport(data.report);
      }

      if (data.result) {
        setImportResult(data.result);
      } else if (data.dryRun) {
        setImportResult({
          success: true,
          created: data.projectedActions?.filter((a: any) => a.action === 'will_create').length || 0,
          updated: data.projectedActions?.filter((a: any) => a.action !== 'will_create').length || 0,
          skipped: 0,
          errors: [],
          details: (data.projectedActions || []).map((a: any) => ({
            slug: a.slug,
            action: a.action,
            message: `Dry Run: ${a.action} (tables: ${a.hasVariantTables || a.hasPriceMatrix})`,
          })),
        });
      }

      if (!dryRunParam && onImportComplete) {
        await onImportComplete();
      }
    } catch (err: any) {
      setApiError(`Network or execution error: ${err.message || String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleScrapeUrl = async () => {
    const url = scrapeUrl.trim();
    if (!url) return;
    setIsScraping(true);
    setApiError(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/scrape-route1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch URL draft.');
      }
      const draft = [
        {
          title: data.title || 'Imported Product',
          slug: data.slug || 'imported-product',
          description: data.description || '',
          category: 'Roller Banners',
          kind: 'product',
          price: data.basePrice || 0,
          isActive: false,
          images: Array.isArray(data.images) ? data.images : [],
          variants: [],
        },
      ];
      handleTextChange(JSON.stringify(draft, null, 2));
    } catch (err: any) {
      setApiError(err.message || 'URL fetch failed.');
    } finally {
      setIsScraping(false);
    }
  };

  const handleDownloadSampleJson = () => {
    const sample = [
      {
        title: "Raptor Roller Banner",
        slug: "raptor-roller-banner",
        description: "Heavyweight wide-base exhibition roller banner stand with anti-curl graphic.",
        category: "Roller Banners",
        subcategory: "Standard Roller Banners",
        kind: "product",
        isActive: true,
        isFeatured: true,
        variants: [
          { id: "v_850", name: "850mm Raptor", description: "850mm-wide Raptor Roller Banner", priceGbp: 35.0, isActive: true, order: 0 },
          { id: "v_1000", name: "1000mm Raptor", description: "1000mm-wide Raptor Roller Banner", priceGbp: 45.0, isActive: true, order: 1 }
        ],
        specTable: {
          rows: ["Overall Height", "Overall Width", "Weight"],
          values: {
            "850mm Raptor": ["2150mm", "870mm", "4.8kg"],
            "1000mm Raptor": ["2150mm", "1020mm", "5.5kg"]
          }
        },
        artworkTemplates: [
          { variantId: "v_850", variantName: "850mm Raptor", pdf: "https://example.com/raptor-850.pdf" }
        ]
      },
      {
        title: "Aluminium Composite Material (ACM)",
        slug: "acm",
        description: "Rigid 3mm Dibond-style composite panel for durable outdoor signage.",
        category: "Materials",
        subcategory: "Rigid",
        kind: "material",
        pricePerSqm: 33.5,
        showPriceMatrix: true,
        isActive: true,
        finishes: [
          { id: "fin_trim", name: "Trimmed to Size", surchargeType: "none", surchargeValue: 0, isDefault: true, order: 0 },
          { id: "fin_gloss", name: "Gloss Lamination", surchargeType: "per_sqm", surchargeValue: 9.0, order: 1 },
          { id: "fin_holes", name: "Drilled Holes", surchargeType: "per_item", surchargeValue: 2.0, order: 2 }
        ]
      }
    ];

    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample-product-import.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Process 1: Bulk Product Import"
      maxWidth="5xl"
    >
      <div className="space-y-5" data-testid="product-import-modal">
        {/* Top Info Bar */}
        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-[#012169] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkle weight="fill" className="h-4 w-4 text-blue-600 shrink-0" />
            <span>
              Upload a JSON array of Hardware (<code>variants</code>) or Material (<code>pricePerSqm</code> + <code>finishes</code>) products matching the current Sign Today catalog schema.
            </span>
          </div>
          <button
            type="button"
            onClick={handleDownloadSampleJson}
            className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white border border-blue-300 hover:bg-blue-100 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
          >
            <DownloadSimple weight="bold" className="h-3 w-3" />
            <span>Sample JSON</span>
          </button>
        </div>

        {/* Optional External URL Draft Fetcher (Owner Q1) */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-700 shrink-0">
            Fetch draft from URL:
          </span>
          <input
            type="url"
            value={scrapeUrl}
            onChange={(e) => setScrapeUrl(e.target.value)}
            placeholder="https://example.com/product-page"
            className="flex-1 min-w-[200px] h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
          />
          <button
            type="button"
            onClick={handleScrapeUrl}
            disabled={isScraping || !scrapeUrl.trim()}
            className="px-3 h-8 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            {isScraping ? 'Fetching...' : 'Fetch Draft'}
          </button>
        </div>

        {/* Upload or Paste Area */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700">
              Select JSON File or Paste Payload:
            </label>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json,.csv"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer border border-slate-300"
              data-testid="choose-file-btn"
            >
              <UploadSimple weight="bold" className="h-3.5 w-3.5" />
              <span>{fileName ? `Replace: ${fileName}` : 'Choose File (.json)'}</span>
            </button>
          </div>

          <textarea
            rows={8}
            value={jsonText}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder='[ { "title": "Raptor Roller Banner", "slug": "raptor-roller-banner", "category": "Roller Banners", "kind": "product", "variants": [...] } ]'
            className="w-full p-3 font-mono text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#012169] text-slate-900 leading-relaxed"
            data-testid="import-json-textarea"
          />
        </div>

        {/* Import Configuration Controls */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Existing Products Conflict Mode (Matched on Slug):
            </label>
            <div className="flex items-center gap-4 text-xs mt-1">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  value="merge"
                  checked={mode === 'merge'}
                  onChange={() => setMode('merge')}
                  className="text-[#012169]"
                />
                <span className="font-semibold text-slate-700">Merge with existing</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  value="replace"
                  checked={mode === 'replace'}
                  onChange={() => setMode('replace')}
                  className="text-[#012169]"
                />
                <span className="font-semibold text-slate-700">Completely replace</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col justify-center sm:items-end">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isDryRun}
                onChange={(e) => setIsDryRun(e.target.checked)}
                className="rounded border-slate-300 text-[#012169] h-4 w-4"
                data-testid="dry-run-checkbox"
              />
              <span className="text-xs font-bold text-slate-800">
                Dry-Run Mode (Preview &amp; Validate without saving)
              </span>
            </label>
            <span className="text-[10px] text-slate-500 mt-0.5">
              Recommended: Run dry-run first to verify validation before writing to Firestore.
            </span>
          </div>
        </div>

        {/* Validation Report Card */}
        {validationReport && (
          <div
            className={`p-4 rounded-xl border ${
              validationReport.valid ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
            }`}
            data-testid="validation-report"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {validationReport.valid ? (
                  <CheckCircle weight="fill" className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle weight="fill" className="h-5 w-5 text-rose-600" />
                )}
                <span className="text-xs font-bold text-slate-900">
                  Validation Status: {validationReport.valid ? 'PASSED' : 'ERRORS DETECTED'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 bg-white rounded-md font-bold text-slate-700 border">
                  Total: {validationReport.totalProducts}
                </span>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md font-bold">
                  Valid: {validationReport.validCount}
                </span>
                {validationReport.invalidCount > 0 && (
                  <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded-md font-bold">
                    Invalid: {validationReport.invalidCount}
                  </span>
                )}
              </div>
            </div>

            {/* List Errors */}
            {validationReport.errors.length > 0 && (
              <div className="mt-3 space-y-2 max-h-40 overflow-y-auto pr-1">
                {validationReport.errors.map((errItem, idx) => (
                  <div key={idx} className="p-2 bg-white rounded-lg border border-rose-200 text-xs">
                    <span className="font-bold text-rose-800">
                      Product #{errItem.productIndex + 1} ({errItem.slug || errItem.title || 'Unknown'}):
                    </span>
                    <ul className="list-disc pl-5 mt-1 space-y-0.5 text-rose-700">
                      {errItem.errors.map((errStr, eIdx) => (
                        <li key={eIdx}>{errStr}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Import Results Box */}
        {importResult && (
          <div className="p-4 bg-slate-100 rounded-xl border border-slate-200 space-y-2">
            <h5 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle weight="bold" className="h-4 w-4 text-emerald-600" />
              <span>Import Execution Results</span>
            </h5>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="p-2 bg-white rounded-lg border">
                <div className="text-slate-400 text-[10px] uppercase font-bold">Created</div>
                <div className="text-base font-black text-emerald-600">{importResult.created}</div>
              </div>
              <div className="p-2 bg-white rounded-lg border">
                <div className="text-slate-400 text-[10px] uppercase font-bold">Updated</div>
                <div className="text-base font-black text-blue-600">{importResult.updated}</div>
              </div>
              <div className="p-2 bg-white rounded-lg border">
                <div className="text-slate-400 text-[10px] uppercase font-bold">Skipped</div>
                <div className="text-base font-black text-slate-600">{importResult.skipped}</div>
              </div>
              <div className="p-2 bg-white rounded-lg border">
                <div className="text-slate-400 text-[10px] uppercase font-bold">Errors</div>
                <div className="text-base font-black text-rose-600">{importResult.errors.length}</div>
              </div>
            </div>

            {importResult.details.length > 0 && (
              <div className="max-h-32 overflow-y-auto text-[11px] font-mono p-2 bg-white rounded border space-y-0.5">
                {importResult.details.map((d, idx) => (
                  <div key={idx} className="flex justify-between text-slate-700">
                    <span>{d.slug}</span>
                    <span className="font-bold uppercase text-slate-500">{d.action}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {apiError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700 flex items-center gap-2">
            <WarningCircle weight="fill" className="h-4 w-4 text-red-600 shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>

          <div className="flex items-center gap-2">
            {isDryRun ? (
              <Button
                variant="primary"
                size="sm"
                disabled={isProcessing || parsedProducts.length === 0}
                onClick={() => handleExecuteImport(true)}
                data-testid="dry-run-btn"
              >
                <Eye weight="bold" className="h-4 w-4 mr-1.5" />
                <span>{isProcessing ? 'Validating...' : 'Run Dry-Run Preview'}</span>
              </Button>
            ) : null}

            <Button
              variant="uk-blue"
              size="sm"
              disabled={isProcessing || parsedProducts.length === 0 || (validationReport ? !validationReport.valid : false)}
              onClick={() => handleExecuteImport(false)}
              data-testid="execute-import-btn"
            >
              <FloppyDisk weight="bold" className="h-4 w-4 mr-1.5" />
              <span>{isProcessing ? 'Writing to Catalog...' : 'Execute Live Import'}</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
