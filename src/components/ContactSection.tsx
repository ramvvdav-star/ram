import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import type { SiteContent } from '../types/portfolio.ts';
import {
  buildTelHref,
  buildWhatsAppUrl,
  DEFAULT_WHATSAPP_MESSAGE,
  formatDisplayPhone,
} from '../utils/contact.ts';

interface PrefillData {
  projectType?: string;
  selectedServices?: string[];
  estimatedInr?: number;
  monthlyInr?: number;
}

interface Props {
  siteContent: SiteContent;
  prefill?: PrefillData | null;
}

export const ContactSection: React.FC<Props> = ({ siteContent, prefill }) => {
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [projectType, setProjectType] = useState('Custom Web Application');
  const [estimatedBudget, setEstimatedBudget] = useState('₹15,000 – ₹40,000');
  const [description, setDescription] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [calculatedEstimateInr, setCalculatedEstimateInr] = useState<number | undefined>(undefined);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.projectType) setProjectType(prefill.projectType);
    if (prefill.selectedServices) setSelectedServices(prefill.selectedServices);
    if (prefill.estimatedInr !== undefined) {
      setCalculatedEstimateInr(prefill.estimatedInr);
      setEstimatedBudget(
        `Indicative Estimate: ₹${prefill.estimatedInr.toLocaleString('en-IN')}${
          prefill.monthlyInr ? ` (+₹${prefill.monthlyInr.toLocaleString('en-IN')}/mo)` : ''
        }`,
      );
      setDescription(
        `Requesting a custom quotation for ${prefill.projectType || 'a custom project'} with modules: ${(
          prefill.selectedServices || []
        ).join(', ')}.`,
      );
    }
  }, [prefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessId(null);

    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          organization,
          email,
          phone,
          projectType,
          estimatedBudget,
          description,
          selectedServices,
          calculatedEstimateInr,
        }),
      });
      const data = (await res.json()) as { enquiryId?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit enquiry.');
      }
      setSuccessId(data.enquiryId || 'ENQ-RECEIVED');
      setName('');
      setOrganization('');
      setEmail('');
      setPhone('');
      setDescription('');
      setSelectedServices([]);
      setCalculatedEstimateInr(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error submitting enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const mailtoSubject = encodeURIComponent(`Project Enquiry: ${projectType}`);
  const mailtoBody = encodeURIComponent(
    `Hi RAM,\n\nI would like to discuss a ${projectType} project.\nEstimated Budget: ${estimatedBudget}\n\nDetails:\n${description}`,
  );
  const baseWhatsappMsg = (siteContent.whatsappDefaultMessage || DEFAULT_WHATSAPP_MESSAGE).trim();
  const whatsappMessage = description.trim()
    ? `${baseWhatsappMsg}\n\nProject Type: ${projectType}\nEstimated Budget: ${estimatedBudget}\nDetails: ${description.trim()}`
    : `${baseWhatsappMsg} (Project Type: ${projectType}, Budget: ${estimatedBudget})`;
  const displayPhone = formatDisplayPhone(siteContent.contactPhoneNumber);
  const telHref = buildTelHref(siteContent.contactPhoneNumber, siteContent.whatsappCountryCode);
  const whatsappHref = buildWhatsAppUrl(
    siteContent.whatsappNumber,
    siteContent.whatsappCountryCode,
    whatsappMessage,
  );

  return (
    <section id="contact" className="py-20 sm:py-24 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-mono text-[#8C82FF] tracking-wide mb-2">06. Project Enquiry</p>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight text-balance">
                Start a Project or Request a Custom Quotation
              </h2>
              <p className="text-sm sm:text-base text-[#A1A8B8] mt-3 leading-relaxed">
                Share your institution, business goals, and required features. You will receive an honest architectural
                breakdown, timeline, and transparent quotation.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <a
                href={telHref}
                className="w-full px-5 py-3.5 rounded-xl bg-[#0E1118] border border-white/10 hover:border-[#6D5EF9]/60 text-white text-sm font-semibold flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#8C82FF]" />
                  <span>Call Directly ({displayPhone})</span>
                </span>
                <span className="text-xs font-mono text-[#A1A8B8]">tel</span>
              </a>

              <a
                href={`mailto:${siteContent.contactEmailDisplay}?subject=${mailtoSubject}&body=${mailtoBody}`}
                className="w-full px-5 py-3.5 rounded-xl bg-[#0E1118] border border-white/10 hover:border-[#6D5EF9]/60 text-white text-sm font-semibold flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#8C82FF]" />
                  <span>Email Directly ({siteContent.contactEmailDisplay})</span>
                </span>
                <span className="text-xs font-mono text-[#A1A8B8]">mailto</span>
              </a>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full px-5 py-3.5 rounded-xl bg-[#0E1118] border border-white/10 hover:border-emerald-500/50 text-white text-sm font-semibold flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-3">
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>Send WhatsApp Enquiry</span>
                </span>
                <span className="text-xs font-mono text-[#A1A8B8]">WhatsApp</span>
              </a>
            </div>

            <div className="p-5 rounded-2xl bg-[#0E1118] border border-white/10 space-y-1.5 text-xs text-[#A1A8B8]">
              <div className="font-semibold text-white">Privacy &amp; Security Notice</div>
              <p className="leading-relaxed">
                Private contact details are protected. Enquiries submitted here are stored strictly for quotation review
                and never shared with third parties.
              </p>
            </div>
          </div>

          {/* Right Column: Enquiry Form */}
          <div className="lg:col-span-7 bg-[#0E1118] border border-white/10 rounded-2xl p-6 sm:p-8">
            {successId ? (
              <div className="p-6 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                <div className="flex items-center gap-2.5 text-emerald-300 font-bold text-base">
                  <CheckCircle2 className="w-5 h-5" />
                  Project Enquiry Received
                </div>
                <p className="text-sm text-emerald-100/90 leading-relaxed">
                  Reference ID: <span className="font-mono font-bold">{successId}</span>. Your requirements have been
                  logged for review.
                </p>
                <button
                  type="button"
                  onClick={() => setSuccessId(null)}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                >
                  Submit Another Enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {selectedServices.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#6D5EF9]/10 border border-[#6D5EF9]/40 text-xs text-white space-y-1">
                    <div className="font-semibold text-[#A7A0FF]">Pre-filled from Cost Calculator / Showcase:</div>
                    <div className="text-[#D4D8E4]">{selectedServices.join(' · ')}</div>
                  </div>
                )}

                {error && (
                  <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">Your Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">
                      Business / School / Hospital
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Organization name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">Email Address *</label>
                    <input
                      type="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@organization.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">Phone / WhatsApp Number</label>
                    <input
                      type="tel"
                      maxLength={40}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 9088473153"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">Project Type</label>
                    <select
                      value={projectType}
                      onChange={(e) => setProjectType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white"
                    >
                      <option>Landing Page</option>
                      <option>Business Website</option>
                      <option>School Website</option>
                      <option>School Management System</option>
                      <option>Hospital Website</option>
                      <option>Hospital Management System</option>
                      <option>E-commerce Website</option>
                      <option>SaaS Application</option>
                      <option>Custom Web Application</option>
                      <option>Security Audit</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">Estimated Budget (INR)</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={estimatedBudget}
                      onChange={(e) => setEstimatedBudget(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">Project Description *</label>
                  <textarea
                    required
                    rows={4}
                    maxLength={2500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe pages, portals, integrations (payment gateway, RFID, WhatsApp), and timeline..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Submitting Enquiry...' : 'Submit Project Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
