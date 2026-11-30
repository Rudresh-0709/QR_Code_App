# SaaS Specification Document: QRStudio Platform

**Version:** 1.0.0  
**Branch:** `Planned-Version-1`  
**Status:** In Active Phased Implementation  

---

## 1. Executive Summary & SaaS Vision

The objective of **QRStudio** is to scale the current single-page QR generator into a commercial-grade Software-as-a-Service (SaaS) platform for branded QR code creation, marketing analytics, interstitial ad monetization, and visiting card generation.

### Target Audiences:
1. **Businesses & Marketers**: Create high-conversion branded QR codes with their company logo in the center, custom branded frames ("SCAN ME"), and trackable dynamic short links with real-time scan analytics.
2. **Creatives & Premium Brands**: Generate artistic silhouette-shaped QR codes where the QR pattern flows inside their logo silhouette.
3. **Professionals & Sales Teams**: Generate digital visiting cards (mobile responsive link-in-bio profiles with 1-click vCard download) and physical print-ready business cards.
4. **Free Tier Users**: Generate free dynamic QR codes monetized via a sleek 5-second interstitial ad splash screen before redirecting to their destination.

---

## 2. Multi-Mode QR Generation Engines

QRStudio unifies three distinct QR generation modes under a single modern studio:

```
┌────────────────────────────────────────────────────────────────────────┐
│                          QRStudio Web Platform                         │
├────────────────────┬─────────────────────────────┬─────────────────────┤
│  Mode 1:           │  Mode 2:                    │  Mode 3:            │
│  Center-Logo QR    │  Silhouette Mosaic QR       │  Classic Styled QR  │
│  (Brand in Center) │  (QR inside User's Logo)    │  (Clean Custom QR)  │
├────────────────────┴─────────────────────────────┴─────────────────────┤
│               Unified Styling Engine (Modules, Eyes, Colors)           │
├────────────────────────────────────────────────────────────────────────┤
│                CTA Frame Engine ("SCAN ME", Badges, Borders)           │
├────────────────────────────────────────────────────────────────────────┤
│             13 Content Type Adapters (URL, vCard, WiFi, etc.)          │
└────────────────────────────────────────────────────────────────────────┘
```

### 2.1. Mode 1: Center-Logo QR Generation (Primary Focus)
- **Concept**: The classic, high-demand branded QR code where the user's logo is cleanly positioned in the center.
- **Error Correction**: Automatically forced to `H` (High, ~30% recovery) or `Q` (Quartile, ~25% recovery) to ensure 100% optical scannability.
- **Logo Area Constraint**: The center logo is restricted to **20% to 25%** of the total QR matrix width and height.
- **Quiet Margin & Shaping**:
  - Logo container shapes: `rounded_rect`, `circle`, `square`, or `raw`.
  - Configurable padding (quiet zone) around the logo (solid white or matching background) so adjacent QR modules do not bleed into the logo artwork.
  - Optional accent border and stroke color around the logo container.
- **Automated Optical Verification**: Every generated code is tested server-side using `verify_qr_image` (`pyzbar`, `opencv`, `zxing-cpp`).

### 2.2. Mode 2: Silhouette Mosaic QR (Existing Engine)
- **Concept**: Repeating QR symbols clipped to a refined logo silhouette (from `app/multi_qr_shape`).
- **Features**: Sub-pixel antialiasing, edge contour smoothing, multi-tile layout, gradient palettes, and scan-optimized functional region reservation.

### 2.3. Mode 3: Classic Custom Styled QR
- **Concept**: A pure, high-precision QR code without a logo, maximizing module density and scan distance, with custom module styles and gradients.

---

## 3. QR Styling & CTA Frame Engine

### 3.1. Module Body Styles
- `square`: Classic industrial QR modules.
- `rounded`: Smooth radius on each module.
- `dots`: Circular modules for sleek aesthetic.
- `soft_dots`: Squircle modules.
- `diamond`: Rhombus modules.
- `classy`: Diagonal leaf-cut modules.
- `connected`: Fluid organic links between adjacent modules.
- `vertical_bars` / `horizontal_bars`: Modern barcode-inspired linear look.
- `mosaic`: Sub-pixel checkerboard modules.

### 3.2. Finder Eye Patterns (Position Markers)
- **Eye Frames (7x7 outer)**: `square`, `rounded`, `circle`, `thick_circle`, `soft_square`, `octagon`, `dotted_square`, `smooth_organic`, `decorative_geometric`.
- **Eye Balls (3x3 inner)**: `square`, `rounded`, `circle`, `soft_circle`, `diamond`, `hexagon`, `organic`.
- **Independent Color Separation**: Independent hex colors for (1) Eye Frame, (2) Eye Ball, and (3) Body Modules.

### 3.3. Call-To-Action (CTA) Frames & Borders
- **Frame Styles**:
  - `bottom_badge`: Solid or outlined pill banner below the QR code.
  - `top_ribbon`: Header banner crowning the QR code.
  - `minimal_box`: Clean bordered card with bottom caption.
  - `phone_frame`: Smartphone outline housing the QR code.
- **Customization**:
  - Custom CTA text (e.g., "SCAN ME", "VISIT WEBSITE", "CONNECT TO WI-FI", "SAVE CONTACT").
  - Font styling, font size, banner background color, text color, and corner rounding.

---

## 4. Multi-Content Type Encoders (13 Payload Types)

The studio provides dedicated form fields and payload formatting for:

1. **Website / URL**: `https://example.com` with optional UTM query builder (`utm_source`, `utm_medium`, `utm_campaign`).
2. **vCard 3.0 / Contact**: Name, Company, Job Title, Mobile, Work Phone, Email, Website, Physical Address.
3. **Wi-Fi Network**: `WIFI:T:{WPA|WEP|nopass};S:{ssid};P:{password};H:{true|false};;`
4. **WhatsApp**: `https://wa.me/{country_code}{phone}?text={urlencoded_message}`
5. **Email**: `mailto:{recipient}?subject={encoded_subject}&body={encoded_body}`
6. **Phone**: `tel:{phone_number}`
7. **SMS**: `smsto:{phone_number}:{message}`
8. **Plain Text**: Raw arbitrary text up to 1,000 characters.
9. **Social Profile / Link-in-Bio**: Aggregated social media links (Instagram, LinkedIn, X, YouTube, TikTok).
10. **PDF / Document / Menu**: Uploaded document URL with mobile document viewer.
11. **Google Maps / Location**: `https://maps.google.com/?q={latitude},{longitude}` or address query.
12. **Calendar Event (iCal)**: `BEGIN:VEVENT ... END:VEVENT` with summary, start time, end time, and location.
13. **Crypto / UPI**: UPI ID payment strings (`upi://pay?pa=...`) or Bitcoin/Ethereum wallet addresses.

---

## 5. Dynamic QR Tracking & Interstitial Ad Gateway

```mermaid
sequenceDiagram
    autonumber
    actor Scanner as Phone Scanner
    participant Gateway as Redirect Gateway (/q/{slug})
    participant Cache as Redis Cache
    participant DB as PostgreSQL DB
    participant Analytics as Async Analytics Queue
    actor Destination as Final Target URL

    Scanner->>Gateway: Scan QR -> GET /q/{slug}
    Gateway->>Cache: Lookup slug data (<1ms)
    alt Cache Miss
        Gateway->>DB: Query QR details
        Gateway->>Cache: Store in Redis (TTL: 1h)
    end
    Gateway-)Analytics: Enqueue scan event (IP hash, Geo, Device, Time)

    alt Paid / Pro User QR
        Gateway-->>Scanner: HTTP 302 Found (Direct Instant Redirect)
        Scanner->>Destination: Load target website
    else Free Tier User QR
        Gateway-->>Scanner: HTTP 200 OK (Interstitial Ad HTML Page)
        Note over Scanner: Displays 5s countdown timer,<br/>sponsor banner, & "Skip Ad" button
        Scanner->>Scanner: Timer reaches 0 or user clicks "Skip"
        Scanner->>Destination: window.location.replace(destinationUrl)
    end
```

### 5.1. Dynamic Tracking Features:
- **Editable Destination**: Change target URL at any time without reprinting physical QR materials.
- **Scan Metrics**:
  - Total Scans and Unique Scans (daily salted IP + User-Agent hash).
  - Geolocation (Country, State/Region, City via GeoIP2 or Cloudflare headers).
  - Device Classification (Mobile, Tablet, Desktop).
  - Operating System & Browser (iOS, Android, macOS, Windows, Safari, Chrome, Camera App).
  - Real-time time series charts (Hourly, Daily, Monthly).

### 5.2. Free Tier Interstitial Ad Gateway:
- **Display Duration**: 5-second countdown timer with circular progress bar.
- **Skip Action**: "Skip Ad" button enabled after 3 seconds.
- **Ad Slot**: High-visibility responsive banner container (Google AdSense, sponsor image, or SaaS promo).
- **Viral Growth Badge**: "Created with QRStudio — Create your free branded QR code".
- **Graceful Fallback**: `<meta http-equiv="refresh" content="5;url=...">` for no-JS environments.

---

## 6. Visiting Card Studio Specification (Roadmap)

### 6.1. Digital Business Card (`/c/{slug}`)
- Mobile-first web profile featuring profile photo, contact details, click-to-dial, WhatsApp chat, and a prominent "Add to Contacts (.vcf)" button.

### 6.2. Physical Business Card Designer (Print-Ready)
- Standard Formats:
  - US Standard: `3.5" x 2"` (1050 x 600 px @ 300 DPI)
  - European Standard: `85mm x 55mm` (1004 x 650 px @ 300 DPI)
  - Square: `2.5" x 2.5"` (750 x 750 px @ 300 DPI)
- Layouts: Front and Back dual-canvas editor.
- Export Pipeline: High-resolution 300 DPI PDF with CMYK color conversion and 3mm (0.125") bleed & crop marks.

---

## 7. SaaS Architecture, Database Schema & Infrastructure

```mermaid
erDiagram
    USERS ||--o{ WORKSPACES : owns
    WORKSPACES ||--o{ QR_CODES : contains
    WORKSPACES ||--o{ VISITING_CARDS : contains
    QR_CODES ||--o{ SCAN_EVENTS : logs
    QR_CODES ||--o| QR_CUSTOMIZATIONS : configures
    WORKSPACES ||--o| SUBSCRIPTIONS : billed_via

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        timestamp created_at
    }

    WORKSPACES {
        uuid id PK
        uuid owner_id FK
        string name
        string custom_domain
        string plan_tier
    }

    QR_CODES {
        uuid id PK
        uuid workspace_id FK
        string title
        string qr_engine_type
        string payload_type
        text static_payload
        boolean is_dynamic
        string dynamic_slug UK
        text destination_url
        boolean is_active
        integer total_scans
    }

    QR_CUSTOMIZATIONS {
        uuid id PK
        uuid qr_code_id FK
        string body_style
        string eye_frame_style
        string eye_ball_style
        string foreground_color
        string background_color
        string eye_frame_color
        string eye_ball_color
        string logo_url
        string logo_shape
        float logo_scale
        jsonb cta_frame_config
    }

    SCAN_EVENTS {
        uuid id PK
        uuid qr_code_id FK
        timestamp scanned_at
        string ip_hash
        string country_code
        string city
        string device_type
        string os_name
        string browser_name
    }

    VISITING_CARDS {
        uuid id PK
        uuid workspace_id FK
        uuid qr_code_id FK
        string template_id
        string card_format
        jsonb front_layout
        jsonb back_layout
    }

    SUBSCRIPTIONS {
        uuid id PK
        uuid workspace_id FK
        string stripe_customer_id
        string status
        string tier
        timestamp current_period_end
    }
```

---

## 8. Phased Implementation Roadmap

### Phase 1: Core QR Upgrades (Current Sprint)
1. **Center-Logo QR Generation Engine**: High error correction (H/Q), safe margin buffer, shape clipping (circle/rounded/square), multi-decoder verification.
2. **Multi-Content Encoders**: Form adapters for URL, vCard 3.0, Wi-Fi, WhatsApp, Email, Phone/SMS, and Text.
3. **Advanced QR Styling & CTA Frames**: Module shapes, eye frame & eye ball customization, independent eye colors, and CTA frames ("SCAN ME").
4. **Studio UI Mode Switcher**: Seamless switching between Center-Logo QR, Silhouette Mosaic QR, and Classic Styled QR.

### Phase 2: Dynamic QR Codes, Tracking & Interstitial Ad Gateway
1. Dynamic short link routing (`/q/{slug}`) with caching.
2. Free-tier interstitial ad page with 5-second countdown timer and auto-redirect.
3. Real-time scan analytics logging and user dashboard.

### Phase 3: Visiting Card Generation
**Implementation complete (software verified, 2026-11-16).** Physical phone scans and commercial print proofs remain unverified.
1. Digital visiting card micro-site (`/c/{slug}`) with 1-click vCard download.
2. Dual-side visiting card designer with template gallery.
3. 300 DPI print-ready PDF export with bleed and crop marks.

### Phase 4: Full SaaS Platform & Monetization
1. Multi-tenant auth, teams, and workspace quotas.
2. Stripe subscription checkout (Free with Ads vs. Pro with direct redirects and custom domains).
