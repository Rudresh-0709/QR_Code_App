"""Convert card artwork for CMYK PDF export."""
from io import BytesIO

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image, UnidentifiedImageError

router = APIRouter(prefix='/api/card-print', tags=['Visiting cards'])
MAX_UPLOAD_BYTES = 12 * 1024 * 1024
MAX_PIXELS = 16_000_000


@router.post('/cmyk')
async def convert_card_to_cmyk(file: UploadFile = File(...)):
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, detail='Card image is too large.')
    try:
        with Image.open(BytesIO(data)) as source:
            if source.format != 'PNG' or source.width * source.height > MAX_PIXELS:
                raise HTTPException(400, detail='Expected a PNG within the image size limit.')
            rgba = source.convert('RGBA')
            background = Image.new('RGB', rgba.size, 'white')
            background.paste(rgba, mask=rgba.getchannel('A'))
            output = BytesIO()
            background.convert('CMYK').save(output, format='JPEG', quality=100, subsampling=0)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(400, detail='Invalid card image.')
    return Response(content=output.getvalue(), media_type='image/jpeg', headers={'Cache-Control': 'no-store'})
