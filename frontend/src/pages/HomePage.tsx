import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import QRCode from 'qrcode';
import { ArrowRight, Check, ChevronDown, ChevronUp, Download, Building2, Sliders } from 'lucide-react';
import { AppView } from '../components/common/AppHeader';
import { useAuth } from '../context/AuthContext';

interface HomePageProps { onNavigate: (view: AppView) => void; }
interface ColorOption { id: string; name: string; fg: string; bg: string; }

const COLOR_OPTIONS: ColorOption[] = [
  { id: 'emerald', name: 'Forest Green', fg: '#1F4D3A', bg: '#FFFFFF' },
  { id: 'dark', name: 'Classic Black', fg: '#16211B', bg: '#FFFFFF' },
  { id: 'navy', name: 'Deep Navy', fg: '#1E3A8A', bg: '#FFFFFF' },
  { id: 'burgundy', name: 'Wine Red', fg: '#7F1D1D', bg: '#FFFFFF' },
];

const COMPARISON: [string, string, string][] = [
  ['Changing links after printing', 'Impossible. Requires reprinting all materials.', 'Change destination in 5 seconds from dashboard.'],
  ['Center logo support', 'Often causes scan failures if logo covers data dots.', 'Automatic high error correction protects readability.'],
  ['Scan tracking & metrics', 'None. You have no idea if anyone scanned.', 'Live counts, device types, top days, and cities.'],
  ['Print file formats', 'Low-resolution PNGs that blur on large prints.', 'Scalable SVG and 300 DPI PNG exports.'],
  ['Team collaboration', 'Unmanaged files scattered across email threads.', 'Shared enterprise dashboard with member limits.'],
];

const fadeUp = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0 } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } };

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { isAuthenticated, user } = useAuth();
  const reduceMotion = useReducedMotion();

  const [url, setUrl] = useState('https://qrstudio.cloud/welcome');
  const [selectedColor, setSelectedColor] = useState<ColorOption>(COLOR_OPTIONS[0]);
  const [hasLogo, setHasLogo] = useState(true);
  const [frameText, setFrameText] = useState<'NONE' | 'SCAN ME' | 'VISIT LINK'>('SCAN ME');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let isCancelled = false;
    const generate = async () => {
      try {
        const target = url.trim() || 'https://qrstudio.cloud';
        const dataUrl = await QRCode.toDataURL(target, {
          width: 500, margin: 2, errorCorrectionLevel: hasLogo ? 'H' : 'M',
          color: { dark: selectedColor.fg, light: selectedColor.bg },
        });
        if (!isCancelled) setQrDataUrl(dataUrl);
      } catch (err) { console.error('Failed to generate live QR', err); }
    };
    generate();
    return () => { isCancelled = true; };
  }, [url, selectedColor, hasLogo]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.download = 'qrstudio-code.png'; link.href = qrDataUrl; link.click();
  };
  const handleCopyLink = () => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const handlePrimaryAction = () => {
    if (isAuthenticated) {
      if (user?.account_type === 'enterprise') onNavigate('enterprise'); else onNavigate('campaigns');
    } else { onNavigate('register'); }
  };
  const reveal = reduceMotion ? {} : { initial: 'hidden' as const, whileInView: 'show' as const, viewport: { once: true, amount: 0.15 } };

  return (
    <div className="flex-1 flex flex-col w-full text-[#16211B]">
      <section className="w-full pt-10 pb-20 px-4 sm:px-8 max-w-[1280px] mx-auto">
        <motion.div variants={stagger} {...reveal} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <motion.div variants={fadeUp} className="lg:col-span-7 pt-6">
            <div className="flex items-center gap-2 mb-6">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1F4D3A]" />
              <span className="text-xs font-medium text-[#6B7468]">Dynamic QR Code Architecture</span>
            </div>
            <h1 className="font-display text-[clamp(2.75rem,5.5vw,4.75rem)] font-normal text-[#16211B] tracking-[-0.02em] leading-[1.05] mb-6 text-balance">
              Custom QR codes you can <span className="italic text-[#1F4D3A]">edit after printing.</span>
            </h1>
            <p className="text-base sm:text-lg text-[#555E53] leading-relaxed mb-8 max-w-[58ch] text-pretty">
              Create branded QR codes with your colors and logo in seconds. Update destination links anytime without reprinting packaging, table tents, or business cards, and see live scan analytics from your dashboard.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button type="button" onClick={handlePrimaryAction} className="group px-7 py-3.5 rounded-xl bg-[#1F4D3A] hover:bg-[#183F2F] text-white font-bold text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer">
                <span>{isAuthenticated ? 'Open Control Dashboard' : 'Create a Free Account'}</span>
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </button>
              <button type="button" onClick={() => onNavigate('studio')} className="px-6 py-3.5 rounded-xl bg-white hover:bg-[#F5F4EF] border border-[#E4E2D9] text-[#16211B] font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer">
                <Sliders size={15} className="text-[#6B7468]" /> <span>Advanced Design Studio</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-10 pt-6 border-t border-[#E4E2D9] text-xs text-[#6B7468]">
              {['No credit card required', 'Instant PNG download', 'Editable dynamic links'].map((t) => (
                <div key={t} className="flex items-center gap-1.5"><Check size={14} className="text-[#1F4D3A]" /><span>{t}</span></div>
              ))}
            </div>
          </motion.div>
          <motion.div variants={fadeUp} className="lg:col-span-5">
            <div className="bg-white border border-[#E4E2D9] rounded-2xl overflow-hidden shadow-card">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E2D9] bg-[#FAF9F5]">
                <span className="font-mono text-[11px] tracking-wider uppercase text-[#6B7468]">Live Specimen</span>
                <span className="text-[11px] font-semibold text-[#10B981] bg-[#E6EFE8] px-2 py-0.5 rounded">Scan-Ready</span>
              </div>
              <div className="p-6">
                <div className="flex flex-col items-center justify-center p-6 rounded-xl bg-[#FAF9F5] border border-[#E4E2D9]">
                  {frameText !== 'NONE' && (
                    <div className="mb-3 px-3 py-1 rounded text-[11px] font-bold tracking-wider" style={{ backgroundColor: selectedColor.fg, color: '#FFFFFF' }}>{frameText}</div>
                  )}
                  <div className="relative w-44 h-44 sm:w-48 sm:h-48 bg-white p-2 rounded-lg shadow-xs flex items-center justify-center">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt="Generated live QR Code" className="w-full h-full object-contain" />
                    ) : (
                      <div className="flex items-center justify-center text-xs text-[#6B7468]">Generating QR...</div>
                    )}
                    {hasLogo && (
                      <div className="absolute w-10 h-10 rounded-full border-2 border-white shadow-xs flex items-center justify-center text-white font-bold text-xs" style={{ backgroundColor: selectedColor.fg }}>QR</div>
                    )}
                  </div>
                  <p className="mt-3 text-[11px] text-[#6B7468] truncate max-w-[240px]">{url || 'https://qrstudio.cloud'}</p>
                </div>
                <div className="mt-5 space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-[#16211B] mb-1">Destination URL</label>
                    <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourwebsite.com" className="w-full px-3 py-2 rounded-lg border border-[#E4E2D9] bg-white text-[#16211B] focus:outline-none focus:border-[#1F4D3A] transition-all" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-[#16211B] mb-1">Color</label>
                      <div className="flex gap-1.5">
                        {COLOR_OPTIONS.map((c) => (
                          <button key={c.id} type="button" onClick={() => setSelectedColor(c)} title={c.name} className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${selectedColor.id === c.id ? 'scale-110 border-[#1F4D3A]' : 'border-transparent'}`} style={{ backgroundColor: c.fg }} />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[#16211B] mb-1">Center Logo</label>
                      <button type="button" onClick={() => setHasLogo(!hasLogo)} className={`w-full py-1.5 px-2.5 rounded-lg border font-semibold text-xs transition-all cursor-pointer ${hasLogo ? 'bg-[#E6EFE8] text-[#1F4D3A] border-[#1F4D3A]/30' : 'bg-white border-[#E4E2D9] text-[#6B7468]'}`}>
                        {hasLogo ? 'Logo Enabled' : 'No Logo'}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#16211B] mb-1">Callout Frame</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['NONE', 'SCAN ME', 'VISIT LINK'] as const).map((text) => (
                        <button key={text} type="button" onClick={() => setFrameText(text)} className={`py-1.5 px-2 rounded-lg border font-semibold text-[11px] transition-all cursor-pointer ${frameText === text ? 'bg-[#1F4D3A] text-white border-[#1F4D3A]' : 'bg-white border-[#E4E2D9] text-[#6B7468] hover:text-[#16211B]'}`}>
                          {text === 'NONE' ? 'None' : text}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2 flex gap-2">
                    <button type="button" onClick={handleDownload} className="flex-1 py-2.5 px-4 rounded-xl bg-[#1F4D3A] hover:bg-[#183F2F] text-white font-bold transition-all flex items-center justify-center gap-2 cursor-pointer">
                      <Download size={14} /> <span>Download PNG</span>
                    </button>
                    <button type="button" onClick={handleCopyLink} className="py-2.5 px-3 rounded-xl border border-[#E4E2D9] bg-white hover:bg-[#F5F4EF] text-[#16211B] font-semibold transition-all cursor-pointer">
                      {copied ? 'Copied!' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </section>
      <section className="relative overflow-hidden w-full bg-[#1F4D3A] text-[#F5F4EF] py-20 px-4 sm:px-8">
        <motion.div variants={stagger} {...reveal} className="relative z-10 max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <motion.div variants={fadeUp} className="lg:col-span-7">
            <span className="text-xs font-semibold tracking-wider text-[#A7F3D0] uppercase block mb-4">Core Philosophy</span>
            <h2 className="font-display text-[clamp(2rem,4vw,3.5rem)] font-normal tracking-[-0.02em] leading-[1.08] text-balance">
              A printed code should never die. <span className="italic">Decouple the design from the destination.</span>
            </h2>
          </motion.div>
          <motion.div variants={fadeUp} className="lg:col-span-5 pb-2">
            <p className="text-sm sm:text-base text-[#E6EFE8]/90 leading-relaxed text-pretty font-light">
              Traditional QR codes hardcode URLs permanently into ink. QRStudio routes each scan through a managed endpoint — letting you update destination links, correct destinations, or redirect seasonal campaigns without discarding inventory.
            </p>
            <div className="mt-6 flex items-center gap-3 text-xs text-[#A7F3D0]">
              <span className="h-px w-8 bg-[#A7F3D0]/40" />
              <span className="font-medium tracking-normal">Engineered for long-term physical deployment</span>
            </div>
          </motion.div>
        </motion.div>
      </section>

      <section className="w-full py-20 px-4 sm:px-8 max-w-[1280px] mx-auto border-b border-[#E4E2D9]">
        <motion.div variants={stagger} {...reveal} className="grid grid-cols-1 lg:grid-cols-12 gap-10 mb-12">
          <motion.div variants={fadeUp} className="lg:col-span-5">
            <span className="text-xs font-semibold tracking-wider text-[#6B7468] uppercase block mb-3">Workflow</span>
            <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#16211B] tracking-tight leading-[1.1] text-balance">How dynamic QR codes work</h2>
          </motion.div>
          <motion.p variants={fadeUp} className="lg:col-span-7 text-sm text-[#555E53] leading-relaxed self-end max-w-[60ch]">
            Three steps from a blank canvas to a live, trackable, editable code. No reprinting required when the destination changes.
          </motion.p>
        </motion.div>
        <motion.div variants={stagger} {...reveal} className="border-t border-[#E4E2D9]">
          {[
            { n: '01', title: 'Create your branded code', body: 'Enter your link, select your brand colors, and add your company logo. Our editor automatically adjusts error correction so the code stays easy to scan.' },
            { n: '02', title: 'Print with confidence', body: 'Download print-ready vector SVG or high-resolution PNG files for menus, packaging, banners, or business cards with sharp edges at any scale.' },
            { n: '03', title: 'Update destination anytime', body: 'Need to change your link, fix a typo, or point to next week\u2019s promotion? Update the destination URL in your dashboard without reprinting a single flyer.' },
          ].map((step) => (
            <motion.div key={step.n} variants={fadeUp} className="grid grid-cols-12 gap-4 sm:gap-6 py-8 border-b border-[#E4E2D9] items-start">
              <div className="col-span-2 sm:col-span-1 font-mono text-xl sm:text-2xl font-medium text-[#1F4D3A] tabular-nums">{step.n}</div>
              <div className="col-span-10 sm:col-span-4">
                <h3 className="text-lg sm:text-xl font-bold text-[#16211B] tracking-tight">{step.title}</h3>
              </div>
              <div className="col-span-12 sm:col-span-7 text-sm text-[#555E53] leading-relaxed">{step.body}</div>
            </motion.div>
          ))}
        </motion.div>
      </section>
      <section className="w-full py-20 px-4 sm:px-8 max-w-[1280px] mx-auto border-b border-[#E4E2D9]">
        <motion.div variants={stagger} {...reveal} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <motion.div variants={fadeUp} className="lg:col-span-5">
            <span className="text-xs font-semibold tracking-wider text-[#6B7468] uppercase block mb-3">Capabilities</span>
            <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#16211B] tracking-tight leading-[1.1] mb-4 text-balance">Built for teams managing physical campaigns</h2>
            <p className="text-sm text-[#555E53] leading-relaxed mb-6 max-w-[48ch]">Whether managing restaurant menus across multiple locations or deploying retail packaging, QRStudio gives your team granular controls.</p>
            <div className="space-y-4">
              {[
                { title: 'Per-User QR Limits', body: 'Set exact creation limits for each team member to manage your organization\u2019s quota responsibly.' },
                { title: 'Direct Joining Codes', body: 'Invite designers, agencies, and marketing colleagues with a single code without manual registration headaches.' },
                { title: 'Live Scan Analytics', body: 'Track total scans, device types (iOS vs. Android), top cities, and peak scanning days for every campaign.' },
                { title: 'Visiting Card Studio', body: 'Design professional double-sided business cards with dynamic vCard contact sync that saves straight to your client\u2019s address book.' },
              ].map((f) => (
                <div key={f.title} className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-[#E6EFE8] flex items-center justify-center text-[#1F4D3A] shrink-0 mt-0.5"><Check size={12} strokeWidth={3} /></div>
                  <div><p className="text-xs font-bold text-[#16211B]">{f.title}</p><p className="text-xs text-[#555E53]">{f.body}</p></div>
                </div>
              ))}
            </div>
            <div className="pt-6">
              <button type="button" onClick={() => onNavigate('register')} className="px-6 py-3 rounded-xl bg-[#1F4D3A] hover:bg-[#183F2F] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer">
                <Building2 size={14} /> <span>Create an Enterprise Team Account</span>
              </button>
            </div>
          </motion.div>
          <motion.div variants={fadeUp} className="lg:col-span-7">
            <div className="bg-white border border-[#E4E2D9] rounded-2xl p-6 shadow-card">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E2D9] text-xs">
                <span className="font-bold text-[#16211B]">Organization Dashboard</span>
                <span className="text-[#10B981] font-semibold text-[11px]">Active Plan</span>
              </div>
              <div className="grid grid-cols-3 gap-3 my-4">
                {[
                  { label: 'Total Scans', value: '24,810', color: 'text-[#16211B]' },
                  { label: 'Active QRs', value: '18', color: 'text-[#1F4D3A]' },
                  { label: 'Team Members', value: '6 / 20', color: 'text-[#16211B]' },
                ].map((m) => (
                  <div key={m.label} className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E4E2D9]">
                    <p className="text-[11px] text-[#6B7468]">{m.label}</p>
                    <p className={`text-xl font-bold mt-0.5 tabular-nums ${m.color}`}>{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-2 mt-4 text-xs">
                {[
                  { name: 'Summer Promotion Campaign', meta: 'Updated 2 hours ago \u2022 4,120 scans' },
                  { name: 'Table Menu (Westside Location)', meta: 'Updated yesterday \u2022 8,940 scans' },
                ].map((c) => (
                  <div key={c.name} className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E4E2D9] flex items-center justify-between">
                    <div><p className="font-semibold text-[#16211B]">{c.name}</p><p className="text-[11px] text-[#6B7468]">{c.meta}</p></div>
                    <span className="px-2 py-0.5 rounded bg-[#E6EFE8] text-[#1F4D3A] text-[10px] font-bold">Live</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      </section>
      <section className="w-full py-20 px-4 sm:px-8 max-w-[1280px] mx-auto border-b border-[#E4E2D9]">
        <motion.div variants={stagger} {...reveal} className="text-center max-w-xl mx-auto mb-10">
          <span className="text-xs font-semibold tracking-wider text-[#6B7468] uppercase block mb-3">Comparison</span>
          <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#16211B] tracking-tight mb-2 text-balance">Static QR codes vs. QRStudio</h2>
          <p className="text-xs sm:text-sm text-[#555E53]">What changes when you switch to dynamic QR management.</p>
        </motion.div>
        <motion.div variants={fadeUp} {...reveal} className="md:hidden bg-white border border-[#E4E2D9] rounded-2xl shadow-2xs divide-y divide-[#E4E2D9]">
          {COMPARISON.map(([feature, standard, dynamic]) => (
            <div key={feature} className="p-5">
              <p className="text-xs font-bold text-[#16211B]">{feature}</p>
              <div className="mt-3 grid gap-2">
                <div className="rounded-lg bg-[#FAF9F5] border border-[#E4E2D9] px-3 py-2">
                  <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#6B7468] mb-1">Static QR</p>
                  <p className="text-xs text-[#6B7468] leading-relaxed">{standard}</p>
                </div>
                <div className="rounded-lg bg-[#E6EFE8]/40 border border-[#1F4D3A]/15 px-3 py-2">
                  <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#1F4D3A] mb-1">QRStudio</p>
                  <p className="text-xs text-[#16211B] leading-relaxed">{dynamic}</p>
                </div>
              </div>
            </div>
          ))}
        </motion.div>
        <motion.div variants={fadeUp} {...reveal} className="hidden md:block overflow-hidden bg-white border border-[#E4E2D9] rounded-2xl shadow-2xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E2D9] bg-[#FAF9F5] text-xs text-[#6B7468]">
                <th className="py-3.5 px-6 font-bold text-[#16211B]">Feature</th>
                <th className="py-3.5 px-6 font-semibold">Standard Static QR</th>
                <th className="py-3.5 px-6 font-bold text-[#1F4D3A] bg-[#E6EFE8]/30">QRStudio Dynamic</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E2D9] text-xs">
              {COMPARISON.map((row) => (
                <tr key={row[0]}>
                  <td className="py-3.5 px-6 font-semibold text-[#16211B]">{row[0]}</td>
                  <td className="py-3.5 px-6 text-[#6B7468]">{row[1]}</td>
                  <td className="py-3.5 px-6 font-semibold text-[#1F4D3A] bg-[#E6EFE8]/15">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      </section>

      <section className="w-full py-20 px-4 sm:px-8 max-w-[1280px] mx-auto border-b border-[#E4E2D9]">
        <motion.div variants={stagger} {...reveal} className="text-center max-w-xl mx-auto mb-12">
          <span className="text-xs font-semibold tracking-wider text-[#6B7468] uppercase block mb-3">Plans</span>
          <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#16211B] tracking-tight mb-2 text-balance">Simple, transparent plans</h2>
          <p className="text-xs sm:text-sm text-[#555E53]">Start free. Upgrade only when your team needs direct redirects or higher quotas.</p>
        </motion.div>
        <motion.div variants={stagger} {...reveal} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          <motion.div variants={fadeUp} className="p-6 lg:p-7 rounded-2xl bg-white border border-[#E4E2D9] flex flex-col justify-between shadow-xs">
            <div>
              <span className="text-xs font-semibold text-[#6B7468] uppercase tracking-wider">Free Starter</span>
              <div className="my-4"><span className="text-3xl font-extrabold text-[#16211B]">$0</span><span className="text-xs text-[#6B7468] ml-1">forever</span></div>
              <p className="text-xs text-[#555E53] leading-relaxed mb-6">Great for testing dynamic QR codes and personal projects.</p>
              <ul className="space-y-2.5 text-xs text-[#16211B] mb-6">
                {['3 Dynamic QR codes', 'Standard redirect page', 'PNG downloads'].map((t) => (
                  <li key={t} className="flex items-start gap-2"><Check size={14} className="text-[#1F4D3A] shrink-0 mt-0.5" /><span>{t}</span></li>
                ))}
              </ul>
            </div>
            <button type="button" onClick={handlePrimaryAction} className="w-full py-2.5 rounded-xl border border-[#E4E2D9] hover:border-[#1F4D3A] text-xs font-semibold text-[#16211B] transition-all cursor-pointer">Start Free</button>
          </motion.div>
          <motion.div variants={fadeUp} className="relative p-6 lg:p-7 rounded-2xl bg-[#1F4D3A] text-white flex flex-col justify-between shadow-card border border-[#1F4D3A]">
            <div className="absolute -top-3 right-5 px-2.5 py-0.5 rounded-full bg-[#E6EFE8] text-[#1F4D3A] text-[10px] font-bold uppercase tracking-wider border border-[#1F4D3A]/20">Recommended</div>
            <div>
              <span className="text-xs font-semibold text-[#A7F3D0] uppercase tracking-wider">Pro Studio</span>
              <div className="my-4"><span className="text-3xl font-extrabold text-white">$12</span><span className="text-xs text-[#A7F3D0] ml-1">/ month</span></div>
              <p className="text-xs text-[#E6EFE8]/90 leading-relaxed mb-6 font-light">For businesses and creators who need fast, direct redirects and detailed analytics.</p>
              <ul className="space-y-2.5 text-xs text-white mb-6">
                {['Unlimited dynamic QRs', 'Instant 302 direct redirect (no ads)', 'Full scan analytics & device charts', 'Visiting card studio & vCard sync'].map((t) => (
                  <li key={t} className="flex items-start gap-2"><Check size={14} className="text-[#A7F3D0] shrink-0 mt-0.5" /><span>{t}</span></li>
                ))}
              </ul>
            </div>
            <button type="button" onClick={handlePrimaryAction} className="w-full py-2.5 rounded-xl bg-white text-[#1F4D3A] font-bold text-xs hover:bg-[#FAF9F5] transition-all cursor-pointer shadow-xs">Get Pro Studio</button>
          </motion.div>
          <motion.div variants={fadeUp} className="p-6 lg:p-7 rounded-2xl bg-white border border-[#E4E2D9] flex flex-col justify-between shadow-xs">
            <div>
              <span className="text-xs font-semibold text-[#6B7468] uppercase tracking-wider">Enterprise</span>
              <div className="my-4"><span className="text-3xl font-extrabold text-[#16211B]">$49</span><span className="text-xs text-[#6B7468] ml-1">/ month</span></div>
              <p className="text-xs text-[#555E53] leading-relaxed mb-6">For organizations managing campaigns with multiple team members.</p>
              <ul className="space-y-2.5 text-xs text-[#16211B] mb-6">
                {['Unlimited team members', 'Per-member QR allocation limits', 'One-click team joining codes', 'Developer REST API access'].map((t) => (
                  <li key={t} className="flex items-start gap-2"><Check size={14} className="text-[#1F4D3A] shrink-0 mt-0.5" /><span>{t}</span></li>
                ))}
              </ul>
            </div>
            <button type="button" onClick={() => onNavigate('register')} className="w-full py-2.5 rounded-xl border border-[#E4E2D9] hover:border-[#1F4D3A] text-xs font-semibold text-[#16211B] transition-all cursor-pointer">Create Team Account</button>
          </motion.div>
        </motion.div>
      </section>
      <section className="w-full py-20 px-4 sm:px-8 max-w-[800px] mx-auto border-b border-[#E4E2D9]">
        <motion.div variants={stagger} {...reveal} className="text-center mb-10">
          <span className="text-xs font-semibold tracking-wider text-[#6B7468] uppercase block mb-3">FAQ</span>
          <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#16211B] tracking-tight text-balance">Frequently asked questions</h2>
        </motion.div>
        <motion.div variants={stagger} {...reveal} className="space-y-3">
          {[
            { q: 'Can I change where the QR code points after printing?', a: 'Yes. With dynamic QR codes, the printed code points to a short URL on our servers, which forwards visitors to your target link. You can update this target link anytime in your dashboard without reprinting your packaging, signs, or menus.' },
            { q: 'Does adding a logo in the center break scanning on phones?', a: 'No. QRStudio uses high error correction (Level H), which duplicates up to 30% of the code data. Our generator automatically reserves a clean center area so camera scanners read the code instantly without error.' },
            { q: 'How do team limits work in the enterprise plan?', a: 'Organization administrators can set a specific QR creation limit for each team member (for example, 10 codes for interns and unlimited for campaign leads). Admins can view all codes created across the company in one place.' },
            { q: 'Can I download vector files for print shops?', a: 'Yes. You can download scalable SVG files or high-resolution 300 DPI PNG files that maintain sharp lines on business cards, large vinyl banners, or product packaging.' },
            { q: 'Do visitors need an app to scan these QR codes?', a: 'No. Any modern smartphone camera (iPhone or Android) reads standard QR codes natively without requiring an app.' },
          ].map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <motion.div key={index} variants={fadeUp} className="rounded-xl border border-[#E4E2D9] bg-white overflow-hidden">
                <button type="button" onClick={() => setOpenFaq(isOpen ? null : index)} className="w-full py-4 px-5 text-left flex items-center justify-between gap-4 font-semibold text-xs sm:text-sm text-[#16211B] hover:text-[#1F4D3A] transition-colors cursor-pointer">
                  <span>{faq.q}</span>
                  {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 pt-1 text-xs text-[#555E53] leading-relaxed border-t border-[#E4E2D9]/60">{faq.a}</div>
                )}
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      <section className="relative overflow-hidden w-full bg-[#1F4D3A] text-white py-20 px-4 sm:px-8">
        <motion.div variants={stagger} {...reveal} className="relative z-10 max-w-[1280px] mx-auto flex flex-col items-center text-center">
          <span className="text-xs font-semibold tracking-wider text-[#A7F3D0] uppercase mb-4">Get Started</span>
          <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight mb-4 max-w-2xl text-balance">Start creating dynamic QR codes for your team</h2>
          <p className="text-xs sm:text-sm text-[#E6EFE8]/90 max-w-lg mb-8 leading-relaxed font-light">Create your first dynamic QR code in under 30 seconds. No credit card required.</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
            <button type="button" onClick={handlePrimaryAction} className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-white hover:bg-[#FAF9F5] text-[#1F4D3A] font-bold text-xs sm:text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer">
              <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}</span>
              <ArrowRight size={15} />
            </button>
            <button type="button" onClick={() => onNavigate('studio')} className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer">
              <span>Open Design Studio</span>
            </button>
          </div>
          <p className="mt-10 text-[11px] text-[#A7F3D0]/80">&copy; QRStudio &bull; Dynamic QR Codes &bull; Safe Error Correction</p>
        </motion.div>
      </section>
    </div>
  );
};
