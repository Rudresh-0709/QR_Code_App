"""Payment request subsets; never payment processing. See docs/PHASE1_CONTRACT.md."""
from decimal import Decimal
from urllib.parse import urlencode, quote
from uuid import UUID
import hashlib
import re
from app.engine.content_registry import ContentValidationError, EMAIL

def amount(value, precision=2, maximum=None):
    if value in (None, ''):
        return None
    raw = str(value)
    if not re.fullmatch('[0-9]+(?:\\.[0-9]{1,' + str(precision) + '})?', raw):
        raise ValueError(f'Use a positive decimal with at most {precision} decimal places.')
    n = Decimal(raw)
    if n <= 0 or (maximum is not None and n > maximum):
        raise ValueError('Amount is outside the supported range.')
    return format(n, 'f')

def payment_payload(t, d):
    try:
        a = amount(d.get('amount'), 8 if t == 'bitcoin' else 18 if t == 'ethereum' else 2, Decimal('21000000') if t == 'bitcoin' else None)
    except ValueError as exc:
        raise ContentValidationError({'amount': str(exc)})
    if t == 'upi':
        params = {'pa': d['pa'], 'pn': d['pn'], 'cu': 'INR'}
        if a:
            params['am'] = a
        if d.get('note'):
            params['tn'] = d['note']
        return 'upi://pay?' + urlencode(params, quote_via=quote)
    if t == 'bitcoin':
        address = d['address']
        try:
            if not 26 <= len(address) <= 35:
                raise ValueError()
            alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
            n = 0
            for c in address:
                n = n * 58 + alphabet.index(c)
            raw = b'\x00' * (len(address) - len(address.lstrip('1'))) + n.to_bytes((n.bit_length() + 7) // 8, 'big')
            if len(raw) != 25 or raw[0] not in (0, 5):
                raise ValueError()
            if hashlib.sha256(hashlib.sha256(raw[:-4]).digest()).digest()[:4] != raw[-4:]:
                raise ValueError()
        except ValueError:
            raise ContentValidationError({'address': 'Enter a checksum-valid mainnet P2PKH/P2SH address. SegWit/Lightning unsupported.'})
        params = {k: d[k] for k in ('label', 'message') if d.get(k)}
        if a:
            params = {'amount': a, **params}
        return 'bitcoin:' + address + ('?' + urlencode(params, quote_via=quote) if params else '')
    if t == 'ethereum':
        address = d['address']
        if not re.fullmatch('0x[0-9a-fA-F]{40}', address) or not (address[2:].islower() or address[2:].isupper() or address[2:].isdigit()):
            raise ContentValidationError({'address': 'Use a lowercase or uppercase 40-digit hex address; mixed-case checksum/ENS unsupported.'})
        chain = str(d['chain_id'])
        if not re.fullmatch('[1-9][0-9]{0,14}', chain):
            raise ContentValidationError({'chain_id': 'Enter a positive integer chain ID.'})
        whole, _, frac = (a or '0').partition('.')
        wei = str(int(whole + frac.ljust(18, '0'))) if a else None
        return f'ethereum:{address}@{chain}' + (f'?value={wei}' if wei else '')
    key = d['key']
    if not (re.fullmatch(EMAIL, key) or re.fullmatch('\\+[1-9][0-9]{7,14}', key)):
        try:
            if str(UUID(key)) != key.lower():
                raise ValueError()
        except ValueError:
            raise ContentValidationError({'key': 'Use an email, E.164 phone or UUID Pix key; CPF/CNPJ unsupported.'})
    for k, limit in (('name', 25), ('city', 15)):
        if not re.fullmatch('[A-Za-z0-9 $%*+./:\\-]{1,' + str(limit) + '}', d[k]):
            raise ContentValidationError({k: f'Use 1-{limit} ASCII merchant characters; no automatic truncation.'})
    txid = d.get('txid') or '***'
    if txid != '***' and (not re.fullmatch('[A-Za-z0-9]{1,25}', txid)):
        raise ContentValidationError({'txid': 'Use *** or 1-25 ASCII alphanumeric characters.'})

    def tlv(id_, val):
        size = len(val.encode('utf-8'))
        if size > 99:
            raise ContentValidationError({'key': 'Pix field exceeds TLV capacity.'})
        return f'{id_}{size:02d}{val}'
    payload = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', key)) + tlv('52', '0000') + tlv('53', '986')
    if a:
        if len(a) > 13:
            raise ContentValidationError({'amount': 'Pix amount exceeds 13 characters.'})
        payload += tlv('54', a)
    payload += tlv('58', 'BR') + tlv('59', d['name']) + tlv('60', d['city']) + tlv('62', tlv('05', txid)) + '6304'
    crc = 65535
    for byte in payload.encode('utf-8'):
        crc ^= byte << 8
        for _ in range(8):
            crc = (crc << 1 ^ 4129) & 65535 if crc & 32768 else crc << 1 & 65535
    return payload + f'{crc:04X}'
