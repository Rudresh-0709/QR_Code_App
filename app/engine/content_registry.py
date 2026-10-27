"""Authoritative serializable content registry. Python is the only payload encoder."""
from __future__ import annotations
from dataclasses import dataclass, asdict, replace
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
import hashlib
import re
from typing import Any
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
from app.engine.vcard import escape_vcard_text

@dataclass(frozen=True)
class Field:
    id: str
    label: str
    required: bool = False
    kind: str = 'text'
    default: Any = ''
    example: str = ''
    help: str = ''
    pattern: str | None = None
    options: tuple[str, ...] = ()

@dataclass(frozen=True)
class Content:
    id: str
    category: str
    label: str
    aliases: tuple[str, ...]
    fields: tuple[Field, ...]
    builder: str
    dynamic: bool = False
    infrastructure: tuple[str, ...] = ()
    help: str = ''
    handle_base: str | None = None
    handle_pattern: str | None = None
    static: bool = True
    dynamic_infrastructure: tuple[str, ...] = ()

class ContentValidationError(ValueError):

    def __init__(self, errors):
        self.errors = errors
        super().__init__('; '.join((f'{k}: {v}' for k, v in errors.items())))
PHONE = '\\+?[0-9][0-9 ()-]{2,24}'
EMAIL = '[^\\s@,;:]+@[^\\s@,;:]+\\.[^\\s@,;:]+'
F = Field
REGISTRY: dict[str, Content] = {}

def register(entry):
    REGISTRY[entry.id] = entry
CONTACT_FIELDS = (F('first_name', 'First name', example='Jane'), F('last_name', 'Last name', example='Doe'), F('phone', 'Phone', kind='tel', pattern=PHONE, example='+919876543210'), F('email', 'Email', kind='email', pattern=EMAIL, example='jane@example.com'), F('company', 'Company'), F('job_title', 'Job title'), F('website', 'Website', kind='url'), F('address', 'Address', kind='textarea'))
register(Content('url', 'links', 'Website', ('website', 'link', 'URL'), (F('url', 'Website URL', True, 'url', example='https://example.com'), F('utm_source', 'Campaign source'), F('utm_medium', 'Campaign medium'), F('utm_campaign', 'Campaign name')), 'url', True, ('external_destination',)))
for id_, label in (('vcard', 'vCard'), ('mecard', 'MeCard')):
    register(Content(id_, 'contact', label, ('contact', 'business card'), CONTACT_FIELDS, id_, help='Enter a name and at least one phone or email address.'))
register(Content('wifi', 'connectivity', 'Wi-Fi', ('wifi', 'network', 'wireless'), (F('ssid', 'Network name', True, example='Office;Guest'), F('encryption', 'Security', True, 'select', 'WPA', options=('WPA', 'WPA2', 'WEP', 'nopass')), F('password', 'Password', kind='password'), F('hidden', 'Hidden network', kind='boolean', default=False)), 'wifi'))
register(Content('whatsapp', 'messaging', 'WhatsApp', ('chat', 'wa'), (F('phone', 'International phone number', True, 'tel', example='+919876543210', pattern=PHONE), F('message', 'Message', kind='textarea')), 'whatsapp', True, ('external_destination',)))
register(Content('email', 'messaging', 'Email', ('mailto', 'gmail'), (F('email', 'Email', True, 'email', example='hello@example.com', pattern=EMAIL), F('subject', 'Subject'), F('body', 'Body', kind='textarea')), 'email'))
register(Content('phone', 'messaging', 'Phone', ('call', 'tel'), (F('phone', 'Phone number', True, 'tel', pattern=PHONE, example='+919876543210'),), 'phone'))
register(Content('sms', 'messaging', 'SMS', ('message', 'text message'), (F('phone', 'Phone number', True, 'tel', pattern=PHONE, example='+919876543210'), F('message', 'Message', kind='textarea')), 'sms'))
register(Content('text', 'content', 'Text', ('note', 'plain text'), (F('text', 'Text', True, 'textarea', example='Hello, नमस्ते!'),), 'text'))
register(Content('event', 'content', 'Calendar / event', ('calendar', 'ical', 'meeting'), (F('title', 'Event title', True, example='Open day'), F('start', 'Start', True, 'datetime', example='2026-11-01T10:00:00+05:30', help='ISO 8601 with UTC offset, or YYYY-MM-DD for all-day events.'), F('end', 'End (exclusive)', True, 'datetime', example='2026-11-01T11:00:00+05:30'), F('all_day', 'All day', kind='boolean', default=False), F('location', 'Location'), F('description', 'Description', kind='textarea')), 'event', help='Times require an explicit UTC offset. All-day end dates are exclusive.'))
register(Content('geo', 'content', 'Geographic location', ('location', 'coordinates', 'latitude', 'longitude'), (F('latitude', 'Latitude', True, 'number', example='19.0760'), F('longitude', 'Longitude', True, 'number', example='72.8777'), F('altitude', 'Altitude (metres)', kind='number')), 'geo'))
LINKS = [('instagram', 'social', 'Instagram', 'https://www.instagram.com/', '[A-Za-z0-9_.]{1,30}'), ('facebook', 'social', 'Facebook', None, None), ('linkedin', 'social', 'LinkedIn', None, None), ('youtube', 'social', 'YouTube', None, None), ('tiktok', 'social', 'TikTok', None, None), ('x', 'social', 'X', 'https://x.com/', '[A-Za-z0-9_]{1,15}'), ('snapchat', 'social', 'Snapchat', None, None), ('pinterest', 'social', 'Pinterest', None, None), ('telegram', 'messaging', 'Telegram', 'https://t.me/', '[A-Za-z][A-Za-z0-9_]{4,31}'), ('line', 'messaging', 'LINE', None, None), ('discord', 'messaging', 'Discord', None, None), ('spotify', 'media', 'Spotify', None, None), ('soundcloud', 'media', 'SoundCloud', None, None), ('twitch', 'media', 'Twitch', None, None), ('google_reviews', 'google', 'Google Reviews', None, None), ('google_forms', 'google', 'Google Forms', None, None), ('google_maps', 'google', 'Google Maps', None, None), ('google_drive', 'google', 'Google Drive', None, None), ('google_docs', 'google', 'Google Docs', None, None), ('google_slides', 'google', 'Google Slides', None, None), ('calendly', 'business', 'Calendly', None, None), ('zoom', 'business', 'Zoom', None, None), ('canva', 'business', 'Canva', None, None), ('linktree', 'business', 'Linktree', None, None), ('github', 'business', 'GitHub', 'https://github.com/', '[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?'), ('amazon', 'commerce', 'Amazon', None, None), ('etsy', 'commerce', 'Etsy', None, None), ('paypal', 'commerce', 'PayPal', None, None), ('booking', 'travel', 'Booking.com', None, None), ('airbnb', 'travel', 'Airbnb', None, None), ('tripadvisor', 'travel', 'Tripadvisor', None, None), ('app_store', 'apps', 'App Store / Play Store', None, None), ('pdf', 'external_content', 'External PDF', None, None), ('audio', 'external_content', 'External audio', None, None), ('gallery', 'external_content', 'External gallery', None, None), ('menu', 'external_content', 'External menu', None, None), ('form', 'external_content', 'External form', None, None), ('wechat', 'social', 'WeChat share link', None, None), ('vk', 'social', 'VK', None, None), ('google_sheets', 'google', 'Google Sheets', None, None), ('video', 'external_content', 'External video', None, None), ('website_page', 'external_content', 'External landing page', None, None)]
for id_, category, label, base, pattern in LINKS:
    fields = [F('url', 'Share URL', not bool(base), 'url', example='https://example.com/shared', help='Paste an existing public share URL. Access permissions remain with the destination.')]
    if base:
        fields.append(F('handle', 'Handle (alternative to URL)', example='studio', pattern=pattern))
    register(Content(id_, category, label, (label.lower(), id_.replace('_', ' '), 'external link'), tuple(fields), 'url', True, ('external_destination',), 'External links only; no hosting or invented app routing.', base, pattern))
register(Content('upi', 'payment', 'UPI payment request', ('india', 'bhim', 'pay', 'gpay'), (F('pa', 'UPI ID', True, example='merchant@upi', pattern='[A-Za-z0-9.\\-_]{2,256}@[A-Za-z0-9.-]{2,64}'), F('pn', 'Payee name', True, example='Studio'), F('amount', 'Amount (INR)', kind='number', example='10.00'), F('note', 'Payment note')), 'upi', infrastructure=('compatible_payment_wallet',), help='Creates a request only. Does not process or confirm payment.'))
register(Content('bitcoin', 'payment', 'Bitcoin payment request', ('btc',), (F('address', 'Mainnet Base58Check address', True, example='1BoatSLRHtKNngkdXEeobR76b53LETtpyT', help='Checksum-valid P2PKH/P2SH only. SegWit/Lightning unsupported.'), F('amount', 'Amount (BTC)', kind='number'), F('label', 'Label'), F('message', 'Message')), 'bitcoin', infrastructure=('compatible_payment_wallet',)))
register(Content('ethereum', 'payment', 'Ethereum payment request', ('eth', 'ether'), (F('address', 'Address', True, example='0xde709f2102306220921060314715629080e2fb77', help='Lowercase/uppercase hex only. Mixed-case checksum and ENS unsupported.'), F('chain_id', 'Chain ID', True, 'number', '1'), F('amount', 'Amount (ETH)', kind='number')), 'ethereum', infrastructure=('compatible_payment_wallet',), help='Native ETH only. No tokens or contract calls.'))
register(Content('pix', 'payment', 'Pix static payment request', ('brazil', 'br code'), (F('key', 'Pix email, +phone or UUID key', True, example='pay@example.com', help='CPF/CNPJ keys and dynamic Pix unsupported.'), F('name', 'Merchant name (ASCII, up to 25)', True, example='STUDIO'), F('city', 'City (ASCII, up to 15)', True, example='SAO PAULO'), F('amount', 'Amount (BRL)', kind='number'), F('txid', 'Transaction ID', default='***', example='***')), 'pix', infrastructure=('compatible_payment_wallet',), help='Static BR Code request only; no processing or confirmation.'))
for _id in ('vcard', 'wifi', 'email', 'phone', 'sms', 'text'):
    REGISTRY[_id] = replace(REGISTRY[_id], dynamic=True, infrastructure=(), dynamic_infrastructure=('redirect_service', 'database', 'existing_content_landing') if _id in ('vcard', 'wifi', 'text') else ('redirect_service', 'database', 'compatible_uri_handler'))
for _id, _entry in list(REGISTRY.items()):
    REGISTRY[_id] = replace(_entry, dynamic_infrastructure=_entry.dynamic_infrastructure or (('redirect_service', 'database') if _entry.dynamic else ()), help=_entry.help or f'Create a {_entry.label} QR payload.', fields=tuple((replace(_field, help=_field.help or ('Required. ' if _field.required else 'Optional. ') + _field.label, example=_field.example or str(_field.default or '')) for _field in _entry.fields)))

def catalog():
    return [asdict(entry) for entry in REGISTRY.values()]

def normalize_data(data):
    aliases = {'firstName': 'first_name', 'lastName': 'last_name', 'jobTitle': 'job_title'}
    return {aliases.get(k, k): v for k, v in data.items() if v is not None}

def url_payload(value: str, data=None):
    value = value.strip()
    if not value:
        raise ValueError('Enter a URL.')
    if '://' not in value:
        if re.match('^[A-Za-z][A-Za-z0-9+.-]*:', value):
            raise ValueError('Only HTTP and HTTPS URLs are supported.')
        value = 'https://' + value
    u = urlsplit(value)
    try:
        valid = u.scheme.lower() in ('http', 'https') and u.hostname and (not u.username) and (not u.password)
        u.port
    except ValueError:
        valid = False
    if not valid or any((ch.isspace() or ord(ch) < 32 for ch in value)):
        raise ValueError('Enter a valid HTTP(S) URL without credentials or whitespace.')
    if data and any((data.get(k) for k in ('utm_source', 'utm_medium', 'utm_campaign'))):
        params = list(parse_qsl(u.query, keep_blank_values=True)) + [(k, str(data[k])) for k in ('utm_source', 'utm_medium', 'utm_campaign') if data.get(k)]
        value = urlunsplit((u.scheme, u.netloc, u.path, urlencode(params), u.fragment))
    return value

def fold_lines(lines):
    output = []
    for line in lines:
        chunk = ''
        for char in line:
            if len((chunk + char).encode('utf-8')) > 75:
                output.append(chunk)
                chunk = ' '
            chunk += char
        output.append(chunk)
    return '\r\n'.join(output)

def event_payload(d):
    values = []
    for key in ('start', 'end'):
        try:
            if d['all_day']:
                val = date.fromisoformat(d[key])
                text = val.strftime('%Y%m%d')
            else:
                val = datetime.fromisoformat(d[key].replace('Z', '+00:00'))
                if val.tzinfo is None or val.microsecond:
                    raise ValueError()
                val = val.astimezone(timezone.utc)
                text = val.strftime('%Y%m%dT%H%M%SZ')
        except (ValueError, TypeError):
            raise ContentValidationError({key: 'Use a real date, or date-time with explicit UTC offset and whole seconds.'})
        values.append((val, text))
    if values[1][0] <= values[0][0]:
        raise ContentValidationError({'end': 'End must be after start (exclusive).'})
    uid = hashlib.sha256(repr(sorted(d.items())).encode()).hexdigest()[:32]
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//QR Logo Studio//EN', 'BEGIN:VEVENT', f'UID:{uid}@qr-logo-studio', 'DTSTAMP:19700101T000000Z', 'SUMMARY:' + escape_vcard_text(d['title'])]
    suffix = ';VALUE=DATE' if d['all_day'] else ''
    lines += [f'DTSTART{suffix}:{values[0][1]}', f'DTEND{suffix}:{values[1][1]}']
    for key in ('location', 'description'):
        if d[key]:
            lines.append(key.upper() + ':' + escape_vcard_text(d[key]))
    return fold_lines(lines + ['END:VEVENT', 'END:VCALENDAR'])

def build_content_payload(content_type: str, data: dict, dynamic=False):
    if not isinstance(data, dict):
        raise ContentValidationError({'content': 'Expected an object of fields.'})
    entry = REGISTRY.get(content_type.lower().strip())
    if entry is None:
        raise ContentValidationError({'content_type': 'Unknown content type.'})
    if dynamic and (not entry.dynamic):
        raise ContentValidationError({'content_type': 'This type does not support HTTP dynamic redirects.'})
    d = {f.id: f.default for f in entry.fields}
    d.update(normalize_data(data))
    if d.get('handle'):
        d['handle'] = str(d['handle']).lstrip('@')
    errors = {}
    for f in entry.fields:
        value = d[f.id]
        if f.kind == 'boolean':
            if not isinstance(value, bool):
                errors[f.id] = 'Expected true or false.'
            continue
        if not isinstance(value, (str, int, float)) or isinstance(value, bool):
            errors[f.id] = 'Expected text or a number.'
            continue
        value = str(value)
        d[f.id] = value
        if f.required and (not value.strip()):
            errors[f.id] = 'This field is required.'
        elif value and f.pattern and (not re.fullmatch(f.pattern, value)):
            errors[f.id] = 'Invalid format.'
        elif value and f.options and (value not in f.options):
            errors[f.id] = 'Select a supported option.'
        if '\x00' in value or (f.kind != 'textarea' and ('\r' in value or '\n' in value)):
            errors[f.id] = 'Unexpected control character.'
    if errors:
        raise ContentValidationError(errors)
    t = entry.builder
    if t == 'url':
        raw = d.get('url', '').strip()
        if not raw and entry.handle_base and d.get('handle'):
            raw = entry.handle_base + d['handle']
        try:
            return url_payload(raw, d)
        except ValueError as exc:
            raise ContentValidationError({'url': str(exc)})
    if t in ('vcard', 'mecard'):
        if not (d['first_name'].strip() or d['last_name'].strip()):
            errors['first_name'] = 'Enter a first or last name.'
        if not (d['phone'] or d['email']):
            errors['phone'] = 'Enter a phone number or email.'
        if errors:
            raise ContentValidationError(errors)
        if d['website']:
            try:
                d['website'] = url_payload(d['website'])
            except ValueError as exc:
                raise ContentValidationError({'website': str(exc)})
        if t == 'vcard':
            from app.engine.payload_builders import ContactPayload, build_vcard_payload
            return build_vcard_payload(ContactPayload(**{k: d[k] for k in ContactPayload.__dataclass_fields__}))

        def esc(v):
            return re.sub('([\\\\;:,])', '\\\\\\1', v).replace('\r\n', '\\n').replace('\n', '\\n').replace('\r', '\\n')
        parts = ['MECARD:N:' + esc(d['last_name']) + ',' + esc(d['first_name'])]
        for k, tag in (('phone', 'TEL'), ('email', 'EMAIL'), ('company', 'ORG'), ('website', 'URL'), ('address', 'ADR')):
            if d[k]:
                parts.append(tag + ':' + esc(d[k]))
        return ';'.join(parts) + ';;'
    if t == 'wifi':
        from app.engine.payload_builders import build_wifi_payload
        if d['encryption'] != 'nopass' and (not d['password']):
            raise ContentValidationError({'password': 'Password required for a secured network.'})
        return build_wifi_payload(d['ssid'], d['encryption'], d['password'], d['hidden'])
    if t in ('whatsapp', 'email', 'phone', 'sms'):
        from app.engine import payload_builders as p
        return {'whatsapp': lambda: p.build_whatsapp_payload(d['phone'], d['message']), 'email': lambda: p.build_email_payload(d['email'], d['subject'], d['body']), 'phone': lambda: p.build_phone_payload(d['phone']), 'sms': lambda: p.build_sms_payload(d['phone'], d['message'])}[t]()
    if t == 'text':
        return d['text']
    if t == 'event':
        return event_payload(d)
    if t == 'geo':
        coords = []
        for k, bound in (('latitude', 90), ('longitude', 180), ('altitude', None)):
            if k == 'altitude' and (not d[k]):
                continue
            try:
                n = Decimal(d[k])
                if not n.is_finite() or (bound and abs(n) > bound):
                    raise ValueError()
            except (InvalidOperation, ValueError):
                raise ContentValidationError({k: 'Invalid coordinate or outside range.'})
            coords.append(format(n, 'f'))
        return 'geo:' + ','.join(coords)
    from app.engine.payment_payloads import payment_payload
    return payment_payload(t, d)
