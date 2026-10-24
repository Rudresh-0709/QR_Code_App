"""Call-to-Action (CTA) frame generator for QR codes.

Renders stylish banner frames around or beneath QR codes:
- bottom_badge: Rounded solid or outlined badge with "SCAN ME" or custom copy
- top_ribbon: Header banner crowning the QR code
- minimal_box: Clean hairline bordered card with bottom caption
- phone_frame: Smartphone enclosure holding the QR code
"""

from __future__ import annotations

from typing import Optional, Tuple
from PIL import Image, ImageColor, ImageDraw, ImageFont


def _get_default_font(size: int) -> ImageFont.ImageFont:
    """Attempt to load a clean sans-serif system font, falling back to default."""
    font_candidates = [
        "arial.ttf",
        "Arial.ttf",
        "calibri.ttf",
        "Calibri.ttf",
        "segoeui.ttf",
        "SegoeUI.ttf",
        "DejaVuSans.ttf",
        "Helvetica.ttf",
    ]
    for name in font_candidates:
        try:
            return ImageFont.truetype(name, size)
        except Exception:
            continue
    try:
        return ImageFont.load_default()
    except Exception:
        return None


def render_cta_frame(
    qr_image: Image.Image,
    cta_text: str = "SCAN ME",
    frame_style: str = "bottom_badge",
    text_color: str = "#FFFFFF",
    frame_bg_color: str = "#000000",
    card_bg_color: str = "#FFFFFF",
    padding_px: int = 40,
    corner_radius: int = 24,
) -> Image.Image:
    """Wrap a QR code inside a stylish CTA frame banner."""
    if not frame_style or frame_style == "none" or not cta_text.strip():
        return qr_image

    qr_rgb = qr_image.convert("RGBA")
    qw, qh = qr_rgb.size
    clean_text = cta_text.strip().upper()

    # Determine frame geometry based on style
    banner_height = max(50, int(qh * 0.14))
    font_size = max(18, int(banner_height * 0.46))
    font = _get_default_font(font_size)

    try:
        t_color = ImageColor.getrgb(text_color)
    except Exception:
        t_color = (255, 255, 255)
    try:
        f_color = ImageColor.getrgb(frame_bg_color)
    except Exception:
        f_color = (0, 0, 0)
    try:
        c_color = ImageColor.getrgb(card_bg_color)
    except Exception:
        c_color = (255, 255, 255)

    if frame_style == "bottom_badge":
        # Card with QR on top and pill badge underneath
        total_w = qw + padding_px * 2
        total_h = qh + padding_px * 2 + banner_height + 20

        canvas = Image.new("RGBA", (total_w, total_h), (*c_color, 255))
        draw = ImageDraw.Draw(canvas)

        # Paste QR code
        canvas.paste(qr_rgb, (padding_px, padding_px), qr_rgb)

        # Draw rounded bottom badge
        badge_y0 = padding_px + qh + 15
        badge_y1 = badge_y0 + banner_height
        badge_w = min(total_w - padding_px * 2, max(int(total_w * 0.65), 240))
        badge_x0 = (total_w - badge_w) // 2
        badge_x1 = badge_x0 + badge_w

        badge_radius = banner_height // 2
        draw.rounded_rectangle(
            (badge_x0, badge_y0, badge_x1, badge_y1),
            radius=badge_radius,
            fill=f_color,
        )

        # Draw text centered in badge
        bbox = draw.textbbox((0, 0), clean_text, font=font)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]
        text_x = badge_x0 + (badge_w - text_w) // 2
        text_y = badge_y0 + (banner_height - text_h) // 2 - 2
        draw.text((text_x, text_y), clean_text, fill=t_color, font=font)

        return canvas

    elif frame_style == "top_ribbon":
        # Ribbon banner on top, QR below
        total_w = qw + padding_px * 2
        total_h = qh + padding_px * 2 + banner_height + 20

        canvas = Image.new("RGBA", (total_w, total_h), (*c_color, 255))
        draw = ImageDraw.Draw(canvas)

        # Draw top banner
        badge_x0 = padding_px
        badge_x1 = total_w - padding_px
        badge_y0 = padding_px
        badge_y1 = badge_y0 + banner_height

        draw.rounded_rectangle(
            (badge_x0, badge_y0, badge_x1, badge_y1),
            radius=corner_radius,
            fill=f_color,
        )

        bbox = draw.textbbox((0, 0), clean_text, font=font)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]
        text_x = (total_w - text_w) // 2
        text_y = badge_y0 + (banner_height - text_h) // 2 - 2
        draw.text((text_x, text_y), clean_text, fill=t_color, font=font)

        # Paste QR code below ribbon
        canvas.paste(qr_rgb, (padding_px, badge_y1 + 15), qr_rgb)
        return canvas

    elif frame_style == "minimal_box":
        # Clean hairline card border with bottom text
        margin = max(24, int(padding_px * 0.8))
        total_w = qw + margin * 2
        text_bar_height = max(40, int(qh * 0.10))
        total_h = qh + margin * 2 + text_bar_height

        canvas = Image.new("RGBA", (total_w, total_h), (*c_color, 255))
        draw = ImageDraw.Draw(canvas)

        # Draw outer thin frame border
        border_inset = margin // 2
        draw.rounded_rectangle(
            (border_inset, border_inset, total_w - border_inset, total_h - border_inset),
            radius=corner_radius,
            outline=f_color,
            width=3,
        )

        # Paste QR code
        canvas.paste(qr_rgb, (margin, margin), qr_rgb)

        # Text at bottom
        bbox = draw.textbbox((0, 0), clean_text, font=font)
        text_w = bbox[2] - bbox[0]
        text_x = (total_w - text_w) // 2
        text_y = margin + qh + (text_bar_height - (bbox[3] - bbox[1])) // 2
        draw.text((text_x, text_y), clean_text, fill=f_color, font=font)

        return canvas

    elif frame_style == "phone_frame":
        # Stylized smartphone enclosure mockup
        bezel = max(36, padding_px)
        speaker_h = max(24, int(bezel * 0.6))
        total_w = qw + bezel * 2
        total_h = qh + bezel * 2 + speaker_h + banner_height + 20

        canvas = Image.new("RGBA", (total_w, total_h), (0, 0, 0, 0))
        draw = ImageDraw.Draw(canvas)

        # Phone body
        phone_radius = corner_radius * 2
        draw.rounded_rectangle(
            (0, 0, total_w - 1, total_h - 1),
            radius=phone_radius,
            fill=f_color,
        )

        # Screen area
        screen_x0 = bezel // 2
        screen_y0 = bezel // 2 + speaker_h
        screen_x1 = total_w - bezel // 2
        screen_y1 = total_h - bezel // 2
        draw.rounded_rectangle(
            (screen_x0, screen_y0, screen_x1, screen_y1),
            radius=phone_radius // 2,
            fill=c_color,
        )

        # Speaker slot on top
        speaker_w = max(60, int(total_w * 0.22))
        speaker_x0 = (total_w - speaker_w) // 2
        speaker_y0 = (screen_y0 - 8) // 2
        draw.rounded_rectangle(
            (speaker_x0, speaker_y0, speaker_x0 + speaker_w, speaker_y0 + 6),
            radius=3,
            fill=(*c_color, 180),
        )

        # Paste QR
        qr_x = (total_w - qw) // 2
        qr_y = screen_y0 + 20
        canvas.paste(qr_rgb, (qr_x, qr_y), qr_rgb)

        # Bottom CTA pill
        badge_y0 = qr_y + qh + 15
        badge_y1 = badge_y0 + banner_height
        badge_w = total_w - bezel * 2
        badge_x0 = bezel

        draw.rounded_rectangle(
            (badge_x0, badge_y0, badge_x0 + badge_w, badge_y1),
            radius=banner_height // 2,
            fill=f_color,
        )
        bbox = draw.textbbox((0, 0), clean_text, font=font)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]
        text_x = badge_x0 + (badge_w - text_w) // 2
        text_y = badge_y0 + (banner_height - text_h) // 2 - 2
        draw.text((text_x, text_y), clean_text, fill=t_color, font=font)

        return canvas

    return qr_image
