import type { ReactNode } from 'react';
import {
  CardElementId,
  ContactFieldKey,
  VisitingCardData,
  VisitingCardDocumentV2,
} from '../../../types/visitingCard';

export interface TemplateRenderContext {
  card: VisitingCardData | VisitingCardDocumentV2;
  isPortrait: boolean;
  accentColor: string;
  qrSizePx: number;
  wrapElement: (id: CardElementId, jsx: ReactNode, baseClassName?: string) => ReactNode;
  showContact: (key: ContactFieldKey) => boolean;
  renderLogo: (className: string, fallbackIcon: ReactNode) => ReactNode;
  renderQRCode: (sizePx: number) => ReactNode;
}

const CONTACTS: ReadonlyArray<{ key: ContactFieldKey; label: string }> = [
  { key: 'phone', label: 'P' },
  { key: 'email', label: 'E' },
  { key: 'website', label: 'W' },
  { key: 'address', label: 'A' },
  { key: 'linkedin', label: 'IN' },
  { key: 'github', label: 'GH' },
  { key: 'twitter', label: 'X' },
];

const WRAP = 'min-w-0 break-words [overflow-wrap:anywhere]';

function Monogram({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="h-full w-full"
      style={{ color }}
    >
      <path d="M16 2 30 16 16 30 2 16Z" stroke="currentColor" strokeWidth="1.25" />
      <path
        d="M10 22V10l6 9 6-9v12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function renderModernLuxuryFront({
  card,
  isPortrait,
  accentColor,
  wrapElement,
  showContact,
  renderLogo,
}: TemplateRenderContext): ReactNode {
  const foreground = card.textColorPrimary || '#202722';
  const headingFont = card.fontFamilyHeading || "'Playfair Display', Georgia, serif";
  const bodyFont = card.fontFamilyBody || "'Inter', sans-serif";

  const visibleContacts = CONTACTS.filter(
    ({ key }) => showContact(key) && Boolean(card[key]?.trim())
  );

  return (
    <div
      className="relative h-full w-full p-4 z-10"
      style={{
        color: foreground,
        fontFamily: bodyFont,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-9 w-9"
        style={{
          borderTop: `2px solid ${accentColor}`,
          borderRight: `2px solid ${accentColor}`,
          opacity: 0.5,
        }}
      />

      <div
        className={
          isPortrait
            ? 'relative flex h-full min-w-0 flex-col gap-3'
            : 'relative grid h-full min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-3'
        }
      >
        <div className="flex min-w-0 flex-col gap-2">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              {wrapElement(
                'logo',
                <div className="h-6 w-6 shrink-0">
                  {renderLogo('h-full w-full object-contain', <Monogram color={accentColor} />)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                {wrapElement(
                  'company',
                  <div
                    className={`${WRAP} text-[11px] font-semibold leading-[13px]`}
                    style={{ color: foreground, fontFamily: headingFont }}
                  >
                    {card.companyName}
                  </div>
                )}
              </div>
            </div>

            {card.tagline && (
              <div className="mt-1 min-w-0">
                {wrapElement(
                  'tagline',
                  <div
                    className={`${WRAP} text-[11px] leading-[13px]`}
                    style={{ color: accentColor }}
                  >
                    {card.tagline}
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            aria-hidden="true"
            className="h-px w-8 shrink-0"
            style={{ backgroundColor: accentColor }}
          />

          <div className="grid min-w-0 gap-1">
            {wrapElement(
              'fullName',
              <div
                className={`${WRAP} text-[16px] font-medium leading-[18px]`}
                style={{ color: foreground, fontFamily: headingFont }}
              >
                {card.fullName}
              </div>
            )}

            {wrapElement(
              'jobTitle',
              <div
                className={`${WRAP} text-[11px] font-semibold leading-[13px]`}
                style={{ color: foreground }}
              >
                {card.jobTitle}
              </div>
            )}

            {card.department &&
              wrapElement(
                'department',
                <div
                  className={`${WRAP} text-[11px] leading-[13px]`}
                  style={{ color: accentColor }}
                >
                  {card.department}
                </div>
              )}
          </div>
        </div>

        <div
          className={
            isPortrait ? 'min-w-0 border-t pt-2' : 'min-w-0 border-l pl-2'
          }
          style={{ borderColor: accentColor }}
        >
          {wrapElement(
            'contacts',
            <div
              className="grid min-w-0 content-start gap-1"
              style={{ color: foreground, fontFamily: bodyFont }}
            >
              {visibleContacts.map(({ key }) => (
                <div
                  key={key}
                  aria-label={key}
                  className={`${WRAP} text-[11px] leading-[13px]`}
                >
                  {card[key]}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function renderModernLuxuryBack({
  card,
  isPortrait,
  accentColor,
  qrSizePx,
  wrapElement,
  showContact,
  renderQRCode,
}: TemplateRenderContext): ReactNode {
  const foreground = '#F7F5EF';
  const backAccent = card.backAccentColor || accentColor || '#D7B87C';
  const headingFont = card.fontFamilyHeading || "'Playfair Display', Georgia, serif";
  const bodyFont = card.fontFamilyBody || "'Inter', sans-serif";
  const effectiveQrSize = isPortrait ? Math.min(qrSizePx, 88) : Math.min(qrSizePx, 64);

  const backContacts = (['website', 'email'] as const).filter(
    (key) => showContact(key) && Boolean(card[key]?.trim())
  );

  return (
    <div
      className="relative h-full w-full p-4 z-10"
      style={{
        color: foreground,
        fontFamily: bodyFont,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 top-0 w-1"
        style={{ backgroundColor: backAccent }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-4 h-10 w-10"
        style={{
          borderTop: `1px solid ${backAccent}`,
          borderRight: `1px solid ${backAccent}`,
          opacity: 0.45,
        }}
      />

      <div className="relative flex h-full min-w-0 flex-col gap-3">
        {wrapElement(
          'backBrand',
          <div
            className={`${WRAP} pr-3 text-[14px] font-semibold leading-[17px]`}
            style={{ color: foreground, fontFamily: headingFont }}
          >
            {card.companyName}
          </div>
        )}

        {card.tagline &&
          wrapElement(
            'backTagline',
            <div
              className={`${WRAP} max-w-full text-[18px] leading-[21px]`}
              style={{ color: backAccent, fontFamily: headingFont }}
            >
              {card.tagline}
            </div>
          )}

        <div
          className={`mt-auto flex min-w-0 gap-3 ${
            isPortrait ? 'flex-col items-stretch' : 'items-end justify-between'
          }`}
        >
          <div className="min-w-0 flex-1">
            {wrapElement(
              'backContact',
              <div
                className="grid min-w-0 gap-1 text-[11px] leading-[14px]"
                style={{ color: foreground, fontFamily: bodyFont }}
              >
                {backContacts.map((key) => (
                  <div key={key} className={WRAP}>
                    {card[key]}
                  </div>
                ))}
              </div>
            )}
          </div>

          {card.qrPlacement !== 'none' && (
            <div className="shrink-0 self-end">
              {wrapElement('qr', renderQRCode(effectiveQrSize))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
