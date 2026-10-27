"""Record the same geometry used by Pillow, without a separate QR shape implementation."""
from __future__ import annotations
import base64
import io
from xml.sax.saxutils import quoteattr
from PIL import ImageDraw


def raster_element(image, x=0, y=0):
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    data = base64.b64encode(buf.getvalue()).decode("ascii")
    return f'<image x="{x}" y="{y}" width="{image.width}" height="{image.height}" href="data:image/png;base64,{data}"/>'


class VectorDraw:
    def __init__(self, image):
        self.draw = ImageDraw.Draw(image)
        self.parts = []

    @staticmethod
    def _color(color):
        if color is None:
            return "none"
        if isinstance(color, str):
            return color
        if isinstance(color, int):
            return "#%02x%02x%02x" % (color, color, color)
        return "#%02x%02x%02x" % tuple(color[:3])

    def _shape(self, kind, xy, fill, outline=None, width=1, radius=0):
        style = f'fill={quoteattr(self._color(fill))}'
        if outline is not None:
            style += f' stroke={quoteattr(self._color(outline))} stroke-width="{width}"'
        if kind == "polygon":
            points = " ".join(f"{x},{y}" for x, y in xy)
            self.parts.append(f'<polygon points="{points}" {style}/>')
            return
        x0, y0, x1, y1 = xy
        w, h = max(0, x1 - x0 + 1), max(0, y1 - y0 + 1)
        if kind == "ellipse":
            self.parts.append(f'<ellipse cx="{x0+w/2}" cy="{y0+h/2}" rx="{w/2}" ry="{h/2}" {style}/>')
        else:
            self.parts.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="{radius}" {style}/>')

    def rectangle(self, xy, fill=None, outline=None, width=1):
        self.draw.rectangle(xy, fill=fill, outline=outline, width=width)
        self._shape("rect", xy, fill, outline, width)

    def rounded_rectangle(self, xy, radius=0, fill=None, outline=None, width=1):
        self.draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)
        self._shape("rect", xy, fill, outline, width, radius)

    def ellipse(self, xy, fill=None, outline=None, width=1):
        self.draw.ellipse(xy, fill=fill, outline=outline, width=width)
        self._shape("ellipse", xy, fill, outline, width)

    def polygon(self, xy, fill=None):
        self.draw.polygon(xy, fill=fill)
        self._shape("polygon", xy, fill)


def compose_svg(parts, width, height, frame=None, offset=(0, 0)):
    prefix = raster_element(frame) if frame is not None else ""
    x, y = offset
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}">{prefix}<g transform="translate({x} {y})">'
            + "".join(parts) + "</g></svg>")
