"""T001 (004): íconos de la app desde el logo oficial. Uso: python scripts/iconos-app.py (necesita Pillow)."""
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
LOGO = Image.open(RAIZ / "docs/marca/logo-titan-gym-fitness.jpg").convert("RGB")
SALIDA = RAIZ / "public/img/app"
SALIDA.mkdir(parents=True, exist_ok=True)


def icono(nombre: str, lado: int, parte: float) -> None:
    """Logo centrado sobre negro (su propio fondo), ocupando `parte` del ancho."""
    ancho = round(lado * parte)
    alto = round(ancho * LOGO.height / LOGO.width)
    lienzo = Image.new("RGB", (lado, lado), "#000000")
    lienzo.paste(LOGO.resize((ancho, alto), Image.LANCZOS), ((lado - ancho) // 2, (lado - alto) // 2))
    lienzo.quantize(192, dither=Image.Dither.FLOYDSTEINBERG).save(SALIDA / nombre, optimize=True)


icono("icono-192.png", 192, 1)
icono("icono-512.png", 512, 1)
# Android recorta los "maskable" en círculo: el logo va dentro del 80 % central.
icono("icono-maskable-512.png", 512, 0.76)
icono("icono-iphone-180.png", 180, 0.96)
