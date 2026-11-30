import {
  CardElementId,
  CardSide,
  ContactFieldKey,
  CustomHtmlTemplate,
  ElementStyleOverride,
  VisitingCardData,
  VisitingCardDocumentV2,
} from '../types/visitingCard';
import { CARD_DIMENSIONS } from './cardPresets';

export const CUSTOM_HTML_TEMPLATES_STORAGE_KEY = 'qrstudio_custom_html_templates_v1';

const MM_TO_PX = 3.7795;
const PT_TO_PX = 96 / 72;
const DEFAULT_LOGO_SIZE_MM = 14;
const DEFAULT_QR_SIZE_MM = 24;

export interface HtmlTemplateToken {
  token: string;
  label: string;
  description: string;
}

export const HTML_TEMPLATE_TOKENS: HtmlTemplateToken[] = [
  { token: '{{fullName}}', label: 'Full Name', description: 'Cardholder full name' },
  { token: '{{jobTitle}}', label: 'Job Title', description: 'Role or position title' },
  { token: '{{department}}', label: 'Department', description: 'Team or department name' },
  { token: '{{companyName}}', label: 'Company Name', description: 'Organization or brand name' },
  { token: '{{tagline}}', label: 'Tagline', description: 'Brand slogan or subtitle' },
  { token: '{{phone}}', label: 'Phone', description: 'Primary phone number' },
  { token: '{{email}}', label: 'Email', description: 'Primary email address' },
  { token: '{{website}}', label: 'Website', description: 'Company or personal website URL' },
  { token: '{{address}}', label: 'Address', description: 'Office or mailing address' },
  { token: '{{linkedin}}', label: 'LinkedIn', description: 'LinkedIn profile handle or URL' },
  { token: '{{github}}', label: 'GitHub', description: 'GitHub profile handle or URL' },
  { token: '{{twitter}}', label: 'Twitter / X', description: 'Twitter or X handle' },
  { token: '{{qrCtaText}}', label: 'QR Call to Action', description: 'Short prompt near the QR code' },
  { token: '{{logo}}', label: 'Logo / Monogram', description: 'Brand logo image or fallback initials monogram' },
  { token: '{{qr}}', label: 'QR Code', description: 'Rendered scannable QR code image' },
  { token: '{{contacts}}', label: 'Contact List', description: 'Formatted list of visible contact fields' },
];

const STARTER_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const HTML_STARTER_PRESETS: CustomHtmlTemplate[] = [
  {
    id: 'classic-minimal',
    name: 'Classic Minimal',
    description: 'Swiss minimalist grid with generous 5mm margins, 0.5px hairline divider, and crisp typography.',
    category: 'Minimal',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Plus Jakarta Sans', sans-serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#FFFFFF',
    defaultTextPrimary: '#0F172A',
    defaultTextSecondary: '#64748B',
    defaultAccent: '#1F4D3A',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP,
    frontHtml: `<div class="vc-preset vc-classic-minimal vc-front">
  <div class="vc-top-row">
    <div data-element-id="logo" class="vc-logo-slot">{{logo}}</div>
    <div data-element-id="company" class="vc-company">{{companyName}}</div>
  </div>
  <div class="vc-swiss-lower">
    <div class="vc-hairline"></div>
    <div class="vc-identity">
      <h1 data-element-id="fullName" class="vc-full-name">{{fullName}}</h1>
      <p data-element-id="jobTitle" class="vc-job-title">{{jobTitle}}</p>
      <p data-element-id="department" class="vc-department">{{department}}</p>
    </div>
  </div>
</div>`,
    backHtml: `<div class="vc-preset vc-classic-minimal vc-back">
  <div class="vc-back-info">
    <div class="vc-back-brand-wrap">
      <div data-element-id="backBrand" class="vc-back-brand">{{companyName}}</div>
      <div data-element-id="backTagline" class="vc-back-tagline">{{tagline}}</div>
    </div>
    <div data-element-id="contacts" class="vc-contacts">{{contacts}}</div>
  </div>
  <div data-element-id="qr" class="vc-back-qr-col">
    <div class="vc-qr-frame">{{qr}}</div>
    <div class="vc-qr-cta">{{qrCtaText}}</div>
  </div>
</div>`,
    customCss: `.vc-classic-minimal {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 5mm;
  background: var(--vc-bg);
  color: var(--vc-text-primary);
  font-family: var(--vc-font-body);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: stretch;
  text-align: left;
}
.vc-classic-minimal .vc-top-row {
  display: flex;
  align-items: center;
  gap: 2.6mm;
}
.vc-classic-minimal .vc-logo-slot {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}
.vc-classic-minimal .vc-logo-slot img {
  width: auto !important;
  height: auto !important;
  max-width: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 10mm);
  max-height: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 10mm);
  object-fit: contain;
  display: block;
}
.vc-classic-minimal .vc-logo-slot .vc-logo-monogram {
  width: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 9.5mm) !important;
  height: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 9.5mm) !important;
  font-size: calc(8.5pt * var(--vc-font-scale, 1)) !important;
  border-radius: 3px !important;
}
.vc-classic-minimal .vc-company {
  font-family: var(--vc-font-heading);
  font-size: calc(9pt * var(--vc-font-scale, 1));
  font-weight: 700;
  color: var(--vc-text-primary);
  letter-spacing: var(--vc-letter-spacing, 0.06em);
  text-transform: var(--vc-text-transform, uppercase);
  line-height: 1.2;
}
.vc-classic-minimal .vc-swiss-lower {
  display: flex;
  flex-direction: column;
}
.vc-classic-minimal .vc-hairline {
  width: 100%;
  height: 0.5px;
  background: var(--vc-accent);
  opacity: 0.45;
  margin-bottom: 3.2mm;
}
.vc-classic-minimal .vc-full-name {
  margin: 0;
  font-family: var(--vc-font-heading);
  font-size: calc(12pt * var(--vc-font-scale, 1));
  font-weight: 700;
  line-height: 1.15;
  color: var(--vc-text-primary);
  letter-spacing: var(--vc-letter-spacing, -0.01em);
  text-transform: var(--vc-text-transform, none);
}
.vc-classic-minimal .vc-job-title {
  margin: 1mm 0 0;
  font-size: calc(8pt * var(--vc-font-scale, 1));
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--vc-accent);
  line-height: 1.25;
}
.vc-classic-minimal .vc-department {
  margin: 0.6mm 0 0;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.25;
}
.vc-classic-minimal .vc-department:empty,
.vc-classic-minimal .vc-back-tagline:empty,
.vc-classic-minimal .vc-qr-frame:empty,
.vc-classic-minimal .vc-qr-cta:empty,
.vc-classic-minimal .vc-contacts:empty {
  display: none;
}
.vc-classic-minimal.vc-back {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: stretch;
  justify-content: space-between;
  gap: 3.5mm;
}
.vc-classic-minimal .vc-back-info {
  flex: 1 1 36mm;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 2mm;
}
.vc-classic-minimal .vc-back-brand {
  font-family: var(--vc-font-heading);
  font-size: calc(9pt * var(--vc-font-scale, 1));
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--vc-text-primary);
}
.vc-classic-minimal .vc-back-tagline {
  margin-top: 0.6mm;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.3;
}
.vc-classic-minimal .vc-contacts {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.32;
}
.vc-classic-minimal .vc-contacts-list {
  display: flex;
  flex-direction: column;
  gap: 0.5mm;
}
.vc-classic-minimal .vc-contact-item {
  display: flex;
  align-items: baseline;
  gap: 1.2mm;
  min-width: 0;
}
.vc-classic-minimal .vc-contact-label {
  font-weight: 600;
  color: var(--vc-text-primary);
  opacity: 0.65;
  flex-shrink: 0;
}
.vc-classic-minimal .vc-contact-value {
  color: var(--vc-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vc-classic-minimal .vc-back-qr-col {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.2mm;
}
.vc-classic-minimal .vc-qr-frame {
  padding: 1.4mm;
  border-radius: 4px;
  background: #FFFFFF;
  border: 0.5px solid rgba(15, 23, 42, 0.14);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.vc-classic-minimal .vc-qr-frame [data-card-qr="true"] {
  width: clamp(54px, calc(var(--vc-qr-size-px, 80px) * 0.82), 84px) !important;
  height: clamp(54px, calc(var(--vc-qr-size-px, 80px) * 0.82), 84px) !important;
  display: block;
}
.vc-classic-minimal .vc-qr-cta {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  text-align: right;
  line-height: 1.2;
}`,
  },
  {
    id: 'modern-split',
    name: 'Modern Split',
    description: 'Asymmetrical 36/64 color-block split pairing bold accent branding with clean contact structure.',
    category: 'Creative',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Space Grotesk', sans-serif",
    defaultFontBody: "'Plus Jakarta Sans', sans-serif",
    defaultBgColor: '#0F172A',
    defaultTextPrimary: '#FFFFFF',
    defaultTextSecondary: '#94A3B8',
    defaultAccent: '#F43F5E',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP,
    frontHtml: `<div class="vc-preset vc-modern-split vc-front">
  <div class="vc-split-sidebar">
    <div data-element-id="logo" class="vc-logo-slot">{{logo}}</div>
    <div class="vc-sidebar-brand">
      <div data-element-id="company" class="vc-company">{{companyName}}</div>
      <div data-element-id="tagline" class="vc-tagline">{{tagline}}</div>
    </div>
  </div>
  <div class="vc-split-main">
    <div class="vc-identity">
      <h1 data-element-id="fullName" class="vc-full-name">{{fullName}}</h1>
      <p data-element-id="jobTitle" class="vc-job-title">{{jobTitle}}</p>
      <p data-element-id="department" class="vc-department">{{department}}</p>
    </div>
    <div data-element-id="contacts" class="vc-contacts">{{contacts}}</div>
  </div>
</div>`,
    backHtml: `<div class="vc-preset vc-modern-split vc-back">
  <div class="vc-back-statement">
    <div data-element-id="backBrand" class="vc-back-brand">{{companyName}}</div>
    <div data-element-id="backTagline" class="vc-back-tagline">{{tagline}}</div>
  </div>
  <div data-element-id="qr" class="vc-qr-panel">
    <div class="vc-qr-frame">{{qr}}</div>
    <div class="vc-qr-cta">{{qrCtaText}}</div>
  </div>
  <div data-element-id="backContact" class="vc-back-contact">{{website}}</div>
</div>`,
    customCss: `.vc-modern-split {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  display: flex;
  background: var(--vc-bg);
  color: var(--vc-text-primary);
  font-family: var(--vc-font-body);
}
.vc-modern-split .vc-split-sidebar {
  width: 36%;
  flex-shrink: 0;
  padding: 4.5mm 4mm;
  box-sizing: border-box;
  background: var(--vc-accent);
  color: #FFFFFF;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.vc-modern-split .vc-split-sidebar .vc-logo-slot img {
  width: auto !important;
  height: auto !important;
  max-width: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 10.5mm);
  max-height: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 10.5mm);
  object-fit: contain;
  display: block;
}
.vc-modern-split .vc-split-sidebar .vc-logo-monogram {
  width: clamp(7mm, calc(var(--vc-logo-size-px, 32px) * 0.65), 10mm) !important;
  height: clamp(7mm, calc(var(--vc-logo-size-px, 32px) * 0.65), 10mm) !important;
  font-size: calc(9pt * var(--vc-font-scale, 1)) !important;
  border-radius: 6px !important;
  background: rgba(255, 255, 255, 0.18) !important;
  color: #FFFFFF !important;
  border: 0.75px solid rgba(255, 255, 255, 0.42);
}
.vc-modern-split .vc-split-sidebar .vc-company {
  font-family: var(--vc-font-heading);
  font-size: calc(9.5pt * var(--vc-font-scale, 1));
  font-weight: 700;
  color: #FFFFFF;
  line-height: 1.2;
  letter-spacing: var(--vc-letter-spacing, 0.01em);
  text-transform: var(--vc-text-transform, none);
}
.vc-modern-split .vc-split-sidebar .vc-tagline {
  margin-top: 1.2mm;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: rgba(255, 255, 255, 0.88);
  line-height: 1.3;
}
.vc-modern-split .vc-split-main {
  width: 64%;
  flex: 1;
  min-width: 0;
  padding: 4.5mm 5mm;
  box-sizing: border-box;
  background: var(--vc-bg);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.vc-modern-split .vc-full-name {
  margin: 0;
  font-family: var(--vc-font-heading);
  font-size: calc(12pt * var(--vc-font-scale, 1));
  font-weight: 700;
  line-height: 1.15;
  color: var(--vc-text-primary);
  letter-spacing: var(--vc-letter-spacing, -0.01em);
  text-transform: var(--vc-text-transform, none);
}
.vc-modern-split .vc-job-title {
  margin: 0.8mm 0 0;
  font-size: calc(8pt * var(--vc-font-scale, 1));
  color: var(--vc-accent);
  font-weight: 600;
  letter-spacing: 0.03em;
  line-height: 1.25;
}
.vc-modern-split .vc-department {
  margin: 0.5mm 0 0;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.25;
}
.vc-modern-split .vc-contacts {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.3;
}
.vc-modern-split .vc-contacts-list {
  display: flex;
  flex-direction: column;
  gap: 0.45mm;
}
.vc-modern-split .vc-contact-item {
  display: flex;
  align-items: baseline;
  gap: 1.1mm;
  min-width: 0;
}
.vc-modern-split .vc-contact-label {
  font-weight: 600;
  color: var(--vc-text-primary);
  opacity: 0.6;
  flex-shrink: 0;
}
.vc-modern-split .vc-contact-value {
  color: var(--vc-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vc-modern-split .vc-tagline:empty,
.vc-modern-split .vc-department:empty,
.vc-modern-split .vc-back-tagline:empty,
.vc-modern-split .vc-qr-frame:empty,
.vc-modern-split .vc-qr-cta:empty,
.vc-modern-split .vc-back-contact:empty {
  display: none;
}
.vc-modern-split.vc-back {
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 4mm 6mm;
  gap: 2.2mm;
  border-top: 1.5mm solid var(--vc-accent);
}
.vc-modern-split .vc-back-statement {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6mm;
}
.vc-modern-split .vc-back-brand {
  font-family: var(--vc-font-heading);
  font-size: calc(10.5pt * var(--vc-font-scale, 1));
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--vc-text-primary);
}
.vc-modern-split .vc-back-tagline {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.3;
}
.vc-modern-split .vc-qr-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1mm;
}
.vc-modern-split .vc-qr-frame {
  padding: 1.4mm;
  border-radius: 6px;
  background: #FFFFFF;
  border: 1.5px solid var(--vc-accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.14);
}
.vc-modern-split .vc-qr-frame [data-card-qr="true"] {
  width: clamp(50px, calc(var(--vc-qr-size-px, 76px) * 0.78), 76px) !important;
  height: clamp(50px, calc(var(--vc-qr-size-px, 76px) * 0.78), 76px) !important;
  display: block;
}
.vc-modern-split .vc-qr-cta {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  font-weight: 500;
}
.vc-modern-split .vc-back-contact {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-accent);
  font-weight: 600;
  letter-spacing: 0.02em;
}`,
  },
  {
    id: 'qr-hero',
    name: 'QR Hero',
    description: 'Scan-first networking card pairing bold front identity with a framed QR showcase and contact list on back.',
    category: 'Popular',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Outfit', sans-serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#0F172A',
    defaultTextPrimary: '#FFFFFF',
    defaultTextSecondary: '#94A3B8',
    defaultAccent: '#38BDF8',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP,
    frontHtml: `<div class="vc-preset vc-qr-hero vc-front">
  <div class="vc-header">
    <div data-element-id="logo" class="vc-logo-slot">{{logo}}</div>
    <div class="vc-brand">
      <div data-element-id="company" class="vc-company">{{companyName}}</div>
      <div data-element-id="tagline" class="vc-tagline">{{tagline}}</div>
    </div>
  </div>
  <div class="vc-center">
    <h1 data-element-id="fullName" class="vc-full-name">{{fullName}}</h1>
    <p data-element-id="jobTitle" class="vc-job-title">{{jobTitle}}</p>
    <p data-element-id="department" class="vc-department">{{department}}</p>
  </div>
  <div data-element-id="backContact" class="vc-primary-contact">
    <span class="vc-primary-item">{{email}}</span>
    <span class="vc-primary-item">{{phone}}</span>
    <span class="vc-primary-item">{{website}}</span>
  </div>
</div>`,
    backHtml: `<div class="vc-preset vc-qr-hero vc-back">
  <div data-element-id="qr" class="vc-qr-card">
    <div class="vc-qr-frame">{{qr}}</div>
    <div class="vc-qr-cta">{{qrCtaText}}</div>
  </div>
  <div class="vc-back-details">
    <div data-element-id="backBrand" class="vc-back-brand">{{companyName}}</div>
    <div data-element-id="contacts" class="vc-contacts">{{contacts}}</div>
  </div>
</div>`,
    customCss: `.vc-qr-hero {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 5mm;
  background: var(--vc-bg);
  color: var(--vc-text-primary);
  font-family: var(--vc-font-body);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.vc-qr-hero .vc-header {
  display: flex;
  align-items: center;
  gap: 2.6mm;
}
.vc-qr-hero .vc-logo-slot {
  flex-shrink: 0;
}
.vc-qr-hero .vc-logo-slot img {
  width: auto !important;
  height: auto !important;
  max-width: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 10mm);
  max-height: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 10mm);
  object-fit: contain;
  display: block;
}
.vc-qr-hero .vc-logo-slot .vc-logo-monogram {
  width: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 9.5mm) !important;
  height: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.62), 9.5mm) !important;
  font-size: calc(8.5pt * var(--vc-font-scale, 1)) !important;
  border-radius: 5px !important;
}
.vc-qr-hero .vc-company {
  font-family: var(--vc-font-heading);
  font-size: calc(9pt * var(--vc-font-scale, 1));
  font-weight: 700;
  color: var(--vc-accent);
  letter-spacing: var(--vc-letter-spacing, 0.05em);
  text-transform: var(--vc-text-transform, uppercase);
  line-height: 1.2;
}
.vc-qr-hero .vc-tagline {
  margin-top: 0.4mm;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.25;
}
.vc-qr-hero .vc-full-name {
  margin: 0;
  font-family: var(--vc-font-heading);
  font-size: calc(13pt * var(--vc-font-scale, 1));
  font-weight: 800;
  line-height: 1.12;
  color: var(--vc-text-primary);
  letter-spacing: var(--vc-letter-spacing, -0.015em);
  text-transform: var(--vc-text-transform, none);
}
.vc-qr-hero .vc-job-title {
  margin: 1mm 0 0;
  font-size: calc(8.5pt * var(--vc-font-scale, 1));
  font-weight: 500;
  color: var(--vc-text-primary);
  opacity: 0.9;
  line-height: 1.25;
}
.vc-qr-hero .vc-department {
  margin: 0.6mm 0 0;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.25;
}
.vc-qr-hero .vc-primary-contact {
  border-top: 0.5px solid rgba(148, 163, 184, 0.25);
  padding-top: 2mm;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: 1mm 3.5mm;
  line-height: 1.3;
}
.vc-qr-hero .vc-tagline:empty,
.vc-qr-hero .vc-department:empty,
.vc-qr-hero .vc-primary-item:empty,
.vc-qr-hero .vc-qr-frame:empty,
.vc-qr-hero .vc-qr-cta:empty,
.vc-qr-hero .vc-contacts:empty {
  display: none;
}
.vc-qr-hero.vc-back {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4mm;
  padding: 4.5mm 5mm;
}
.vc-qr-hero .vc-qr-card {
  flex-shrink: 0;
  background: #FFFFFF;
  color: #0F172A;
  padding: 2mm;
  border-radius: 7px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.2mm;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.22);
}
.vc-qr-hero .vc-qr-frame {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.vc-qr-hero .vc-qr-frame [data-card-qr="true"] {
  width: clamp(54px, calc(var(--vc-qr-size-px, 80px) * 0.84), 84px) !important;
  height: clamp(54px, calc(var(--vc-qr-size-px, 80px) * 0.84), 84px) !important;
  display: block;
}
.vc-qr-hero .vc-qr-cta {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  font-weight: 700;
  color: #0F172A;
  text-align: center;
  line-height: 1.2;
  max-width: 24mm;
}
.vc-qr-hero .vc-back-details {
  flex: 1 1 36mm;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2mm;
  text-align: left;
}
.vc-qr-hero .vc-back-brand {
  font-family: var(--vc-font-heading);
  font-size: calc(9.5pt * var(--vc-font-scale, 1));
  font-weight: 700;
  color: var(--vc-accent);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.vc-qr-hero .vc-contacts {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.32;
}
.vc-qr-hero .vc-contacts-list {
  display: flex;
  flex-direction: column;
  gap: 0.5mm;
}
.vc-qr-hero .vc-contact-item {
  display: flex;
  align-items: baseline;
  gap: 1.1mm;
  min-width: 0;
}
.vc-qr-hero .vc-contact-label {
  font-weight: 600;
  color: var(--vc-text-primary);
  opacity: 0.68;
  flex-shrink: 0;
}
.vc-qr-hero .vc-contact-value {
  color: var(--vc-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}`,
  },
  {
    id: 'executive-badge',
    name: 'Executive Badge',
    description: 'Editorial inset frame with 0.5px hairline border, serif/sans typographic contrast, and 1px accent rule.',
    category: 'Corporate',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Playfair Display', Georgia, serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#0F1E36',
    defaultTextPrimary: '#FFFFFF',
    defaultTextSecondary: '#94A3B8',
    defaultAccent: '#D4AF37',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP,
    frontHtml: `<div class="vc-preset vc-executive-badge vc-front">
  <div class="vc-inset-frame">
    <div class="vc-exec-top">
      <div class="vc-exec-brand">
        <div data-element-id="company" class="vc-company">{{companyName}}</div>
        <div data-element-id="tagline" class="vc-tagline">{{tagline}}</div>
      </div>
      <div data-element-id="logo" class="vc-logo-slot">{{logo}}</div>
    </div>
    <div class="vc-exec-mid">
      <h1 data-element-id="fullName" class="vc-full-name">{{fullName}}</h1>
      <div class="vc-accent-rule"></div>
      <p data-element-id="jobTitle" class="vc-job-title">{{jobTitle}}</p>
      <p data-element-id="department" class="vc-department">{{department}}</p>
    </div>
    <div data-element-id="contacts" class="vc-contacts">{{contacts}}</div>
  </div>
</div>`,
    backHtml: `<div class="vc-preset vc-executive-badge vc-back">
  <div class="vc-inset-frame vc-exec-back-frame">
    <div class="vc-exec-back-header">
      <div data-element-id="backBrand" class="vc-back-brand">{{companyName}}</div>
      <div class="vc-accent-rule vc-accent-rule-center"></div>
      <div data-element-id="backTagline" class="vc-back-tagline">{{tagline}}</div>
    </div>
    <div data-element-id="qr" class="vc-qr-box">
      <div class="vc-qr-frame">{{qr}}</div>
    </div>
    <div data-element-id="backContact" class="vc-back-contact">{{email}} · {{phone}}</div>
  </div>
</div>`,
    customCss: `.vc-executive-badge {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 3.5mm;
  background: linear-gradient(135deg, var(--vc-bg) 0%, var(--vc-bg-end, var(--vc-bg)) 100%);
  color: var(--vc-text-primary);
  font-family: var(--vc-font-body);
}
.vc-executive-badge .vc-inset-frame {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  border: 0.5px solid var(--vc-border-color, var(--vc-accent));
  padding: 3.2mm 4mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.vc-executive-badge .vc-exec-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 2.5mm;
}
.vc-executive-badge .vc-logo-slot {
  flex-shrink: 0;
}
.vc-executive-badge .vc-logo-slot img {
  width: auto !important;
  height: auto !important;
  max-width: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.58), 9mm);
  max-height: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.58), 9mm);
  object-fit: contain;
  display: block;
}
.vc-executive-badge .vc-logo-slot .vc-logo-monogram {
  width: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.58), 8.5mm) !important;
  height: clamp(6.5mm, calc(var(--vc-logo-size-px, 32px) * 0.58), 8.5mm) !important;
  font-size: calc(8pt * var(--vc-font-scale, 1)) !important;
  border-radius: 2px !important;
}
.vc-executive-badge .vc-company {
  font-family: var(--vc-font-body);
  font-size: calc(8pt * var(--vc-font-scale, 1));
  font-weight: 600;
  color: var(--vc-accent);
  letter-spacing: var(--vc-letter-spacing, 0.14em);
  text-transform: var(--vc-text-transform, uppercase);
  line-height: 1.2;
}
.vc-executive-badge .vc-tagline {
  margin-top: 0.5mm;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.25;
}
.vc-executive-badge .vc-full-name {
  margin: 0;
  font-family: var(--vc-font-heading);
  font-size: calc(13pt * var(--vc-font-scale, 1));
  font-weight: 700;
  line-height: 1.15;
  color: var(--vc-text-primary);
  letter-spacing: var(--vc-letter-spacing, 0.01em);
  text-transform: var(--vc-text-transform, none);
}
.vc-executive-badge .vc-accent-rule {
  width: 10mm;
  height: 1px;
  background: var(--vc-accent);
  margin: 1.3mm 0;
}
.vc-executive-badge .vc-accent-rule-center {
  width: 8mm;
  margin: 1.2mm auto;
}
.vc-executive-badge .vc-job-title {
  margin: 0;
  font-size: calc(7.8pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  line-height: 1.25;
}
.vc-executive-badge .vc-department {
  margin: 0.4mm 0 0;
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  opacity: 0.85;
  line-height: 1.25;
}
.vc-executive-badge .vc-contacts {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  line-height: 1.3;
  border-top: 0.5px solid rgba(255, 255, 255, 0.14);
  padding-top: 1.5mm;
}
.vc-executive-badge .vc-contacts-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4mm 3mm;
}
.vc-executive-badge .vc-contact-item {
  display: flex;
  align-items: baseline;
  gap: 1mm;
  min-width: 0;
}
.vc-executive-badge .vc-contact-label {
  font-weight: 600;
  color: var(--vc-accent);
  opacity: 0.85;
  flex-shrink: 0;
}
.vc-executive-badge .vc-contact-value {
  color: var(--vc-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vc-executive-badge .vc-tagline:empty,
.vc-executive-badge .vc-department:empty,
.vc-executive-badge .vc-back-tagline:empty,
.vc-executive-badge .vc-qr-frame:empty,
.vc-executive-badge .vc-contacts:empty {
  display: none;
}
.vc-executive-badge .vc-exec-back-frame {
  align-items: center;
  justify-content: space-between;
  text-align: center;
  gap: 1.5mm;
}
.vc-executive-badge .vc-exec-back-header {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.vc-executive-badge .vc-back-brand {
  font-family: var(--vc-font-heading);
  font-size: calc(11pt * var(--vc-font-scale, 1));
  font-weight: 700;
  color: var(--vc-accent);
  letter-spacing: 0.03em;
}
.vc-executive-badge .vc-back-tagline {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  font-style: italic;
}
.vc-executive-badge .vc-qr-box {
  display: flex;
  align-items: center;
  justify-content: center;
}
.vc-executive-badge .vc-qr-frame {
  padding: 1.3mm;
  background: #FFFFFF;
  border-radius: 4px;
  border: 0.5px solid var(--vc-accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.vc-executive-badge .vc-qr-frame [data-card-qr="true"] {
  width: clamp(48px, calc(var(--vc-qr-size-px, 72px) * 0.72), 68px) !important;
  height: clamp(48px, calc(var(--vc-qr-size-px, 72px) * 0.72), 68px) !important;
  display: block;
}
.vc-executive-badge .vc-back-contact {
  font-size: calc(7.5pt * var(--vc-font-scale, 1));
  color: var(--vc-text-secondary);
  letter-spacing: 0.02em;
}`,
  },
];

const VOID_HTML_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const ALL_CONTACT_FIELDS: ContactFieldKey[] = [
  'phone',
  'email',
  'website',
  'address',
  'linkedin',
  'github',
  'twitter',
];

const CONTACT_LABELS: Record<ContactFieldKey, string> = {
  phone: 'Phone',
  email: 'Email',
  website: 'Web',
  address: 'Address',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  twitter: 'X',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n');
}

function isDangerousUrl(rawUrl: string): boolean {
  const decoded = decodeHtmlEntities(rawUrl);
  // Strip whitespace and ASCII control characters to defeat obfuscated protocols.
  const normalized = decoded.replace(/[\s\u0000-\u001f\u007f]+/g, '').toLowerCase();
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/html')
  );
}

/**
 * Sanitize CSS for custom card templates, stripping dangerous directives and escape tags.
 */
export function sanitizeCardCss(css: string): string {
  if (!css || typeof css !== 'string') {
    return '';
  }

  return css
    .replace(/<\/?style\b[^>]*>/gi, '')
    .replace(/@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*'|[^;\r\n])*;?/gi, '')
    .replace(/@import/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/j\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t\s*:/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/behavior\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '');
}

/**
 * Sanitize HTML for custom card templates without requiring DOMParser or window.
 */
export function sanitizeCardHtml(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  // Strip dangerous paired tags and their content first.
  let cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, '')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object\s*>/gi, '');

  // Strip unclosed/self-closing/orphan dangerous tags.
  cleaned = cleaned.replace(/<\/?(?:script|iframe|object|embed|link|meta)\b[^>]*>/gi, '');

  // Sanitize contents of any inline <style> blocks.
  cleaned = cleaned.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi,
    (_full, openTag: string, cssBody: string, closeTag: string) =>
      `${openTag}${sanitizeCardCss(cssBody)}${closeTag}`
  );

  // Sanitize attributes on remaining tags.
  cleaned = cleaned.replace(
    /<([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?)\s*(\/?)>/g,
    (fullMatch: string, tagName: string, rawAttrs: string, selfClose: string) => {
      if (!rawAttrs) {
        return fullMatch;
      }

      const sanitizedAttrs: string[] = [];
      const attrRegex =
        /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

      let match: RegExpExecArray | null;
      while ((match = attrRegex.exec(rawAttrs)) !== null) {
        const attrName = match[1];
        const lowerName = attrName.toLowerCase();

        // Strip inline event handlers (onclick=, onload=, onerror=, etc.).
        if (/^on[a-z0-9_-]+$/i.test(lowerName)) {
          continue;
        }

        const hasValue =
          match[2] !== undefined || match[3] !== undefined || match[4] !== undefined;
        if (!hasValue) {
          sanitizedAttrs.push(attrName);
          continue;
        }

        let attrVal = match[2] ?? match[3] ?? match[4] ?? '';

        if (lowerName === 'style') {
          attrVal = sanitizeCardCss(attrVal);
        } else if (isDangerousUrl(attrVal)) {
          if (lowerName === 'href' || lowerName === 'xlink:href') {
            attrVal = '#';
          } else {
            continue;
          }
        }

        const quote = match[3] !== undefined && match[2] === undefined ? "'" : '"';
        const escapedVal =
          quote === '"' ? attrVal.replace(/"/g, '&quot;') : attrVal.replace(/'/g, '&#39;');
        sanitizedAttrs.push(`${attrName}=${quote}${escapedVal}${quote}`);
      }

      const attrStr = sanitizedAttrs.length > 0 ? ` ${sanitizedAttrs.join(' ')}` : '';
      const closeSlash = selfClose ? ' /' : '';
      return `<${tagName}${attrStr}${closeSlash}>`;
    }
  );

  // Neutralize any stray protocol patterns outside standard attribute quoting.
  cleaned = cleaned
    .replace(/javascript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '');

  return cleaned;
}

/**
 * Build CSS custom properties for an HTML card container.
 */
export function buildCardCssVariables(
  card: VisitingCardData | VisitingCardDocumentV2,
  scale = 1
): Record<string, string> {
  const safeScale = typeof scale === 'number' && Number.isFinite(scale) && scale > 0 ? scale : 1;
  const qrSizeMm =
    typeof card.qrSizeMm === 'number' && Number.isFinite(card.qrSizeMm) && card.qrSizeMm > 0
      ? card.qrSizeMm
      : DEFAULT_QR_SIZE_MM;
  const rawLogoSizeMm = (card as Partial<VisitingCardDocumentV2>).logoSizeMm;
  const logoSizeMm =
    typeof rawLogoSizeMm === 'number' && Number.isFinite(rawLogoSizeMm) && rawLogoSizeMm > 0
      ? rawLogoSizeMm
      : DEFAULT_LOGO_SIZE_MM;
  const fontScale =
    typeof card.fontScale === 'number' && Number.isFinite(card.fontScale) && card.fontScale > 0
      ? card.fontScale
      : 1;

  const letterSpacingValue =
    card.letterSpacing === 'expanded'
      ? '0.08em'
      : card.letterSpacing === 'wide'
      ? '0.04em'
      : 'normal';

  return {
    '--vc-bg': card.backgroundColor || '#FFFFFF',
    '--vc-bg-end': card.gradientEndColor || card.backgroundColor || '#FFFFFF',
    '--vc-text-primary': card.textColorPrimary || '#0F172A',
    '--vc-text-secondary': card.textColorSecondary || '#64748B',
    '--vc-accent': card.accentColor || '#0F172A',
    '--vc-font-heading': card.fontFamilyHeading || "'Inter', sans-serif",
    '--vc-font-body': card.fontFamilyBody || "'Inter', sans-serif",
    '--vc-font-scale': String(fontScale),
    '--vc-letter-spacing': letterSpacingValue,
    '--vc-text-transform': card.textTransform || 'none',
    '--vc-qr-size-px': `${Math.round(qrSizeMm * MM_TO_PX * safeScale)}px`,
    '--vc-logo-size-px': `${Math.round(logoSizeMm * MM_TO_PX * safeScale)}px`,
    '--vc-border-color': card.cardBorderColor || card.accentColor || '#E2E8F0',
  };
}

function getInitials(card: VisitingCardData): string {
  const source = (card.companyName || card.fullName || '').trim();
  if (!source) return 'VC';
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function buildLogoMarkup(card: VisitingCardData | VisitingCardDocumentV2, scale: number): string {
  const rawLogoSizeMm = (card as Partial<VisitingCardDocumentV2>).logoSizeMm;
  const logoSizeMm =
    typeof rawLogoSizeMm === 'number' && Number.isFinite(rawLogoSizeMm) && rawLogoSizeMm > 0
      ? rawLogoSizeMm
      : DEFAULT_LOGO_SIZE_MM;
  const logoPx = Math.round(logoSizeMm * MM_TO_PX * scale);
  const logoUrl = typeof card.logoUrl === 'string' ? card.logoUrl.trim() : '';

  if (logoUrl && !isDangerousUrl(logoUrl)) {
    return `<img src="${escapeHtml(logoUrl)}" alt="Logo" style="width: ${logoPx}px; height: ${logoPx}px; object-fit: contain;" />`;
  }

  const initials = escapeHtml(getInitials(card));
  const fontPx = Math.max(10, Math.round(logoPx * 0.4));
  return `<div class="vc-logo-monogram" style="width: ${logoPx}px; height: ${logoPx}px; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; background: var(--vc-accent); color: var(--vc-bg); font-family: var(--vc-font-heading); font-weight: 700; font-size: ${fontPx}px; line-height: 1;">${initials}</div>`;
}

function buildQrMarkup(
  card: VisitingCardData | VisitingCardDocumentV2,
  qrDataUrl: string | undefined,
  scale: number
): string {
  if (card.qrPlacement === 'none' || !qrDataUrl || !qrDataUrl.trim() || isDangerousUrl(qrDataUrl)) {
    return '';
  }

  const qrSizeMm =
    typeof card.qrSizeMm === 'number' && Number.isFinite(card.qrSizeMm) && card.qrSizeMm > 0
      ? card.qrSizeMm
      : DEFAULT_QR_SIZE_MM;
  const qrPx = Math.round(qrSizeMm * MM_TO_PX * scale);

  return `<img src="${escapeHtml(qrDataUrl.trim())}" alt="QR Code" data-card-qr="true" style="width: ${qrPx}px; height: ${qrPx}px;" />`;
}

function buildContactsMarkup(card: VisitingCardData | VisitingCardDocumentV2): string {
  const v2Fields = (card as Partial<VisitingCardDocumentV2>).visibleContactFields;
  const fieldsToRender = Array.isArray(v2Fields)
    ? v2Fields.filter((f): f is ContactFieldKey => ALL_CONTACT_FIELDS.includes(f))
    : ALL_CONTACT_FIELDS;

  const items: string[] = [];
  for (const field of fieldsToRender) {
    const rawValue = card[field];
    if (typeof rawValue === 'string' && rawValue.trim().length > 0) {
      items.push(
        `<div class="vc-contact-item" data-contact-field="${field}"><span class="vc-contact-label">${CONTACT_LABELS[field]}: </span><span class="vc-contact-value">${escapeHtml(rawValue.trim())}</span></div>`
      );
    }
  }

  if (items.length === 0) {
    return '';
  }

  return `<div class="vc-contacts-list">${items.join('')}</div>`;
}

function buildOverrideCss(override: ElementStyleOverride, scale: number): string {
  const declarations: string[] = [];

  if (typeof override.fontSizePt === 'number' && Number.isFinite(override.fontSizePt)) {
    const px = Number((override.fontSizePt * PT_TO_PX * scale).toFixed(2));
    declarations.push(`font-size: ${px}px`);
  }
  if (typeof override.color === 'string' && override.color.trim().length > 0) {
    const safeColor = sanitizeCardCss(override.color.trim()).replace(/[;"'<>]/g, '');
    if (safeColor) {
      declarations.push(`color: ${safeColor}`);
    }
  }
  if (override.align) {
    declarations.push(`text-align: ${override.align}`);
  }
  if (override.letterSpacing) {
    const ls =
      override.letterSpacing === 'expanded'
        ? '0.08em'
        : override.letterSpacing === 'wide'
        ? '0.04em'
        : 'normal';
    declarations.push(`letter-spacing: ${ls}`);
  }
  if (override.textTransform) {
    declarations.push(`text-transform: ${override.textTransform}`);
  }

  return declarations.join('; ');
}

function findMatchingClosingTagEnd(
  html: string,
  tagName: string,
  searchFrom: number
): number {
  const lowerTag = tagName.toLowerCase();
  const tagScan = new RegExp(
    `<(\\/?)${tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|>|\\/)((?:[^>"']|"[^"]*"|'[^']*')*)(\\/?)>`,
    'gi'
  );
  tagScan.lastIndex = searchFrom;

  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = tagScan.exec(html)) !== null) {
    const isClosing = m[1] === '/';
    const isSelfClosing = m[3] === '/' || VOID_HTML_TAGS.has(lowerTag);
    if (isClosing) {
      depth -= 1;
      if (depth === 0) {
        return tagScan.lastIndex;
      }
    } else if (!isSelfClosing) {
      depth += 1;
    }
  }

  return html.length;
}

function applyElementOverrides(
  html: string,
  elements: Partial<Record<CardElementId, ElementStyleOverride>> | undefined,
  scale: number
): string {
  if (!elements || typeof elements !== 'object') {
    return html;
  }

  const openTagRegex =
    /<([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?)\s*(\/?)>/g;

  let result = '';
  let cursor = 0;

  let match: RegExpExecArray | null;
  while ((match = openTagRegex.exec(html)) !== null) {
    const tagStart = match.index;
    const tagEnd = openTagRegex.lastIndex;
    const tagName = match[1];
    const attrs = match[2] || '';
    const selfClose = match[3] || '';

    const idMatch = /\bdata-element-id\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(attrs);
    if (!idMatch) {
      continue;
    }

    const elementId = (idMatch[1] ?? idMatch[2] ?? idMatch[3] ?? '') as CardElementId;
    const override = elements[elementId];
    if (!override) {
      continue;
    }

    if (override.visible === false) {
      result += html.slice(cursor, tagStart);
      const isVoidOrSelfClosing = selfClose === '/' || VOID_HTML_TAGS.has(tagName.toLowerCase());
      const skipEnd = isVoidOrSelfClosing
        ? tagEnd
        : findMatchingClosingTagEnd(html, tagName, tagEnd);
      cursor = skipEnd;
      openTagRegex.lastIndex = skipEnd;
      continue;
    }

    const overrideCss = buildOverrideCss(override, scale);
    if (!overrideCss) {
      continue;
    }

    result += html.slice(cursor, tagStart);

    const styleAttrRegex = /(\bstyle\s*=\s*)(?:"([^"]*)"|'([^']*)')/i;
    let updatedAttrs = attrs;
    if (styleAttrRegex.test(attrs)) {
      updatedAttrs = attrs.replace(
        styleAttrRegex,
        (_m, prefix: string, dqVal: string | undefined, sqVal: string | undefined) => {
          const existing = (dqVal ?? sqVal ?? '').trim();
          const separator = existing && !existing.endsWith(';') ? '; ' : existing ? ' ' : '';
          const merged = `${existing}${separator}${overrideCss};`;
          return `${prefix}"${merged.replace(/"/g, '&quot;')}"`;
        }
      );
    } else {
      updatedAttrs = `${attrs} style="${overrideCss};"`;
    }

    const closeSlash = selfClose ? ' /' : '';
    result += `<${tagName}${updatedAttrs}${closeSlash}>`;
    cursor = tagEnd;
  }

  result += html.slice(cursor);
  return result;
}

/**
 * Render one side ('front' or 'back') of an HTML card template with sanitized markup,
 * escaped card data tokens, QR/logo/contact expansion, and V2 element style overrides.
 */
export function renderHtmlCardSide(
  template: CustomHtmlTemplate,
  card: VisitingCardData | VisitingCardDocumentV2,
  side: CardSide,
  qrDataUrl?: string,
  scale = 1
): string {
  const safeScale = typeof scale === 'number' && Number.isFinite(scale) && scale > 0 ? scale : 1;
  const rawHtml = side === 'front' ? template?.frontHtml ?? '' : template?.backHtml ?? '';
  const sanitized = sanitizeCardHtml(rawHtml);
  const elements = (card as Partial<VisitingCardDocumentV2>).elements;
  const withOverrides = applyElementOverrides(sanitized, elements, safeScale);

  const tokenValues: Record<string, string> = {
    fullName: escapeHtml(card.fullName || ''),
    jobTitle: escapeHtml(card.jobTitle || ''),
    department: escapeHtml(card.department || ''),
    companyName: escapeHtml(card.companyName || ''),
    tagline: escapeHtml(card.tagline || ''),
    phone: escapeHtml(card.phone || ''),
    email: escapeHtml(card.email || ''),
    website: escapeHtml(card.website || ''),
    address: escapeHtml(card.address || ''),
    linkedin: escapeHtml(card.linkedin || ''),
    github: escapeHtml(card.github || ''),
    twitter: escapeHtml(card.twitter || ''),
    qrCtaText: escapeHtml(card.qrCtaText || ''),
    logo: buildLogoMarkup(card, safeScale),
    qr: buildQrMarkup(card, qrDataUrl, safeScale),
    contacts: buildContactsMarkup(card),
  };

  return withOverrides.replace(
    /\{\{(fullName|jobTitle|department|companyName|tagline|phone|email|website|address|linkedin|github|twitter|qrCtaText|logo|qr|contacts)\}\}/g,
    (_full, key: string) => tokenValues[key] ?? ''
  );
}

function collectDocumentStyles(): string {
  if (typeof document === 'undefined' || !document.styleSheets) {
    return '';
  }

  const rules: string[] = [];
  for (let i = 0; i < document.styleSheets.length; i += 1) {
    const sheet = document.styleSheets[i];
    try {
      const cssRules = sheet.cssRules;
      if (!cssRules) continue;
      for (let j = 0; j < cssRules.length; j += 1) {
        rules.push(cssRules[j].cssText);
      }
    } catch {
      // Cross-origin stylesheets cannot be read via cssRules; ignore safely.
    }
  }
  return sanitizeCardCss(rules.join('\n'));
}

function serializeCardElement(
  element: HTMLElement | null,
  card: VisitingCardData | VisitingCardDocumentV2,
  side: CardSide
): string {
  const htmlCandidate =
    element && typeof (element as { outerHTML?: unknown }).outerHTML === 'string'
      ? (element as { outerHTML: string }).outerHTML
      : '';

  if (htmlCandidate.trim().length > 0) {
    return sanitizeCardHtml(htmlCandidate);
  }

  const preset =
    HTML_STARTER_PRESETS.find((p) => p.id === card.templateId) ?? HTML_STARTER_PRESETS[0];
  return renderHtmlCardSide(preset, card, side, card.qrCustomDataUrl, 1);
}

/**
 * Generate a self-contained, print-ready standalone HTML document for Front + Back cards.
 */
export function exportCardAsStandaloneHtml(
  frontElement: HTMLElement | null,
  backElement: HTMLElement | null,
  card: VisitingCardData | VisitingCardDocumentV2
): string {
  const dim = CARD_DIMENSIONS[card.dimensionStandard] ?? CARD_DIMENSIONS.us_standard;
  const isPortrait = card.orientation === 'portrait';
  const widthMm = isPortrait ? dim.heightMm : dim.widthMm;
  const heightMm = isPortrait ? dim.widthMm : dim.heightMm;

  const cssVars = buildCardCssVariables(card, 1);
  const rootVarLines = Object.entries(cssVars)
    .map(([key, value]) => `      ${key}: ${sanitizeCardCss(value)};`)
    .join('\n');

  const preset = HTML_STARTER_PRESETS.find((p) => p.id === card.templateId);
  const presetCss = preset?.customCss ? sanitizeCardCss(preset.customCss) : '';
  const pageCss = collectDocumentStyles();

  const frontMarkup = serializeCardElement(frontElement, card, 'front');
  const backMarkup = serializeCardElement(backElement, card, 'back');
  const title = escapeHtml(card.title || card.fullName || 'Visiting Card');

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Montserrat:wght@500;600;700;800&family=Outfit:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Roboto:wght@400;500;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <style>
      :root {
${rootVarLines}
      }
      @page {
        size: ${widthMm}mm ${heightMm}mm;
        margin: 0;
      }
      * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      html, body {
        margin: 0;
        padding: 0;
        background: #f1f5f9;
        color: #0f172a;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .vc-sheet {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 24px;
        padding: 32px 16px;
      }
      .vc-side-block {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      .vc-side-label {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #475569;
      }
      .vc-card-wrapper {
        width: ${widthMm}mm;
        height: ${heightMm}mm;
        overflow: hidden;
        position: relative;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
      }
      .vc-card-wrapper > * {
        width: 100%;
        height: 100%;
      }
      @media print {
        html, body {
          background: none;
        }
        .vc-sheet {
          display: block;
          padding: 0;
          gap: 0;
        }
        .vc-side-label {
          display: none !important;
        }
        .vc-side-block {
          display: block;
          page-break-after: always;
          break-after: page;
        }
        .vc-side-block:last-child {
          page-break-after: auto;
          break-after: auto;
        }
        .vc-card-wrapper {
          width: ${widthMm}mm;
          height: ${heightMm}mm;
          box-shadow: none !important;
          margin: 0;
        }
      }
${pageCss ? `      ${pageCss}` : ''}
${presetCss ? `      ${presetCss}` : ''}
    </style>
  </head>
  <body>
    <main class="vc-sheet">
      <section class="vc-side-block" data-card-side="front">
        <div class="vc-side-label">Front (${widthMm}mm × ${heightMm}mm)</div>
        <div class="vc-card-wrapper">${frontMarkup}</div>
      </section>
      <section class="vc-side-block" data-card-side="back">
        <div class="vc-side-label">Back (${widthMm}mm × ${heightMm}mm)</div>
        <div class="vc-card-wrapper">${backMarkup}</div>
      </section>
    </main>
  </body>
</html>`;
}

function getDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidCustomHtmlTemplate(value: unknown): value is CustomHtmlTemplate {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<CustomHtmlTemplate>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === 'string' &&
    typeof candidate.frontHtml === 'string' &&
    typeof candidate.backHtml === 'string'
  );
}

/**
 * Load saved custom HTML templates from storage safely.
 */
export function loadCustomHtmlTemplates(
  storage?: Pick<Storage, 'getItem'> | null
): CustomHtmlTemplate[] {
  const targetStorage = storage === undefined ? getDefaultStorage() : storage;
  if (!targetStorage) {
    return [];
  }

  try {
    const raw = targetStorage.getItem(CUSTOM_HTML_TEMPLATES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidCustomHtmlTemplate);
  } catch {
    return [];
  }
}

/**
 * Persist custom HTML templates to storage safely.
 */
export function saveCustomHtmlTemplates(
  templates: CustomHtmlTemplate[],
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const targetStorage = storage === undefined ? getDefaultStorage() : storage;
  if (!targetStorage) {
    return;
  }

  try {
    targetStorage.setItem(CUSTOM_HTML_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // Ignore storage quota or security errors cleanly.
  }
}

/**
 * Insert or replace a custom HTML template by ID without mutating the input array.
 */
export function upsertCustomHtmlTemplate(
  templates: CustomHtmlTemplate[],
  template: CustomHtmlTemplate
): CustomHtmlTemplate[] {
  const index = templates.findIndex((item) => item.id === template.id);
  if (index === -1) {
    return [...templates, template];
  }
  return templates.map((item, idx) => (idx === index ? template : item));
}

/**
 * Remove a custom HTML template by ID without mutating the input array.
 */
export function deleteCustomHtmlTemplate(
  templates: CustomHtmlTemplate[],
  templateId: string
): CustomHtmlTemplate[] {
  return templates.filter((item) => item.id !== templateId);
}
