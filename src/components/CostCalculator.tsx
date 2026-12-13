import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Info } from 'lucide-react';
import type { CalculatorOption } from '../types/portfolio.ts';

interface Props {
  options: CalculatorOption[];
  disclaimer: string;
  onRequestQuotation: (payload: {
    projectType: string;
    selectedServices: string[];
    estimatedInr: number;
    monthlyInr: number;
  }) => void;
}

export const CostCalculator: React.FC<Props> = ({ options, disclaimer, onRequestQuotation }) => {
  const websiteTypes = useMemo(
    () => options.filter((o) => o.category === 'websiteType' && o.enabled),
    [options],
  );
  const pageCounts = useMemo(
    () => options.filter((o) => o.category === 'pageCount' && o.enabled),
    [options],
  );
  const addons = useMemo(
    () => options.filter((o) => o.category === 'addon' && o.enabled),
    [options],
  );

  const [selectedTypeId, setSelectedTypeId] = useState<string>(websiteTypes[1]?.id || websiteTypes[0]?.id || '');
  const [selectedPagesId, setSelectedPagesId] = useState<string>(pageCounts[1]?.id || pageCounts[0]?.id || '');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(['ao-whatsapp', 'ao-seo']);

  const selectedType = websiteTypes.find((t) => t.id === selectedTypeId) || websiteTypes[0];
  const selectedPages = pageCounts.find((p) => p.id === selectedPagesId) || pageCounts[0];
  const selectedAddons = addons.filter((a) => selectedAddonIds.includes(a.id));

  const oneTimeEstimate =
    (selectedType?.priceInr || 0) +
    (selectedPages?.priceInr || 0) +
    selectedAddons.reduce((sum, a) => sum + (a.priceInr || 0), 0);

  const monthlyEstimate = selectedAddons.reduce((sum, a) => sum + (a.monthlyInr || 0), 0);

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleQuotationClick = () => {
    const selectedLabels = [
      selectedType?.label,
      selectedPages?.label,
      ...selectedAddons.map((a) => a.label),
    ].filter((v): v is string => Boolean(v));

    onRequestQuotation({
      projectType: selectedType?.label || 'Custom Web Application',
      selectedServices: selectedLabels,
      estimatedInr: oneTimeEstimate,
      monthlyInr: monthlyEstimate,
    });
  };

  return (
    <section id="calculator" className="py-20 sm:py-24 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-6">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-mono text-[#8C82FF] tracking-wide mb-2">04. Project Cost Estimator</p>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight text-balance">
            Interactive Website &amp; Software Cost Calculator
          </h2>
          <p className="text-sm sm:text-base text-[#A1A8B8] mt-3 leading-relaxed">
            Configure your project scope, page scale, and functional modules to preview an indicative starting budget in
            Indian Rupees.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Configuration Controls */}
          <div className="lg:col-span-7 space-y-8 bg-[#0E1118] border border-white/10 rounded-2xl p-6 sm:p-8">
            {/* Step 1: Website Type */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">1. Select Project Type</h3>
                <span className="text-xs font-mono text-[#A1A8B8]">Required</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {websiteTypes.map((wt) => {
                  const active = wt.id === selectedType?.id;
                  return (
                    <button
                      key={wt.id}
                      type="button"
                      onClick={() => setSelectedTypeId(wt.id)}
                      className={`px-4 py-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-[#6D5EF9]/15 border-[#6D5EF9] text-white'
                          : 'bg-[#131722] border-white/10 text-[#C5CBD8] hover:border-white/25'
                      }`}
                    >
                      <span className="text-xs font-semibold">{wt.label}</span>
                      <span className="text-xs font-mono tabular-nums text-[#8C82FF]">
                        ₹{wt.priceInr.toLocaleString('en-IN')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Number of Pages */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">2. Number of Pages / Scope Tier</h3>
                <span className="text-xs font-mono text-[#A1A8B8]">Architecture</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {pageCounts.map((pg) => {
                  const active = pg.id === selectedPages?.id;
                  return (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => setSelectedPagesId(pg.id)}
                      className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-[#6D5EF9]/15 border-[#6D5EF9] text-white'
                          : 'bg-[#131722] border-white/10 text-[#C5CBD8] hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold">{pg.label}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[#A1A8B8] mt-0.5">
                        {pg.priceInr === 0 ? 'Included' : `+ ₹${pg.priceInr.toLocaleString('en-IN')}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Additional Requirements */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">3. Additional Modules &amp; Integrations</h3>
                <span className="text-xs font-mono text-[#A1A8B8]">{selectedAddons.length} selected</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {addons.map((addon) => {
                  const active = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`px-3.5 py-3 rounded-xl border text-left transition-colors flex items-start justify-between gap-2 ${
                        active
                          ? 'bg-[#6D5EF9]/15 border-[#6D5EF9] text-white'
                          : 'bg-[#131722] border-white/10 text-[#C5CBD8] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            active ? 'bg-[#6D5EF9] border-[#6D5EF9] text-white' : 'border-white/25'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </span>
                        <span className="text-xs font-medium leading-snug">{addon.label}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#A1A8B8] shrink-0">
                        {addon.monthlyInr
                          ? `₹${addon.monthlyInr.toLocaleString('en-IN')}/mo`
                          : `+₹${addon.priceInr.toLocaleString('en-IN')}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Estimate Summary */}
          <div className="lg:col-span-5 bg-[#0E1118] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[#A1A8B8]">Estimated Starting Investment</div>
              <div className="text-3xl sm:text-4xl font-mono font-bold text-white tabular-nums">
                Starting from ₹{oneTimeEstimate.toLocaleString('en-IN')}
              </div>
              {monthlyEstimate > 0 && (
                <div className="text-xs font-mono text-[#8C82FF] tabular-nums pt-1">
                  + ₹{monthlyEstimate.toLocaleString('en-IN')} / month recurring maintenance
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-4 border-t border-white/10">
              <div className="text-xs font-semibold text-white">Selected Scope Breakdown</div>
              <div className="space-y-2 text-xs">
                {selectedType && (
                  <div className="flex justify-between gap-2 text-[#C5CBD8]">
                    <span>{selectedType.label}</span>
                    <span className="font-mono tabular-nums">₹{selectedType.priceInr.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {selectedPages && (
                  <div className="flex justify-between gap-2 text-[#C5CBD8]">
                    <span>{selectedPages.label}</span>
                    <span className="font-mono tabular-nums">
                      {selectedPages.priceInr === 0 ? '₹0' : `₹${selectedPages.priceInr.toLocaleString('en-IN')}`}
                    </span>
                  </div>
                )}
                {selectedAddons.map((a) => (
                  <div key={a.id} className="flex justify-between gap-2 text-[#A1A8B8]">
                    <span>{a.label}</span>
                    <span className="font-mono tabular-nums">
                      {a.monthlyInr
                        ? `₹${a.monthlyInr.toLocaleString('en-IN')}/mo`
                        : `₹${a.priceInr.toLocaleString('en-IN')}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#131722] border border-white/10 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#8C82FF] shrink-0 mt-0.5" />
              <p className="text-[11px] text-[#A1A8B8] leading-relaxed">
                <strong className="text-white">Indicative Estimate Only:</strong> This calculator provides a starting
                budget guideline and does not represent a final contract quotation. {disclaimer}
              </p>
            </div>

            <button
              type="button"
              onClick={handleQuotationClick}
              className="w-full py-3.5 px-5 rounded-xl bg-[#6D5EF9] hover:bg-[#5C4CE8] text-white text-xs sm:text-sm font-bold tracking-wide inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              REQUEST A CUSTOM QUOTATION
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
