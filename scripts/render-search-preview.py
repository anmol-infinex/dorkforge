"""Render the local DorkForge search illustration (Pillow + FFmpeg)."""

import math
import os
import random
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WIDTH, HEIGHT = 960, 800
PANEL_WIDTH, PANEL_HEIGHT = 640, 422
FPS, SECONDS = 24, 8
ASSETS = Path(__file__).resolve().parents[1] / "public" / "assets"
FONT_DIR = Path(os.environ.get("WINDIR", "/usr/share/fonts/truetype/dejavu")) / "Fonts"
SEED = random.Random(24)


def font(size, bold=False):
    name = "consolab.ttf" if bold else "consola.ttf"
    path = FONT_DIR / name
    if path.is_file():
        return ImageFont.truetype(path, size)
    face = "DejaVuSansMono-Bold.ttf" if bold else "DejaVuSansMono.ttf"
    return ImageFont.truetype(face, size)


MONO = {size: font(size) for size in (13, 15, 16, 22)}
TITLE = font(24, True)
ROWS = font(19, True)
PARTICLES = [(SEED.randrange(WIDTH), SEED.randrange(HEIGHT), SEED.random())
             for _ in range(260)]


def glow_sprite(size, colour):
    mask = Image.radial_gradient("L").resize(size).point(lambda value: max(0, 230 - value))
    glow = Image.new("RGBA", size, colour)
    glow.putalpha(mask)
    return glow


MINT_GLOW = glow_sprite((990, 490), (14, 100, 65))
BLUE_GLOW = glow_sprite((780, 460), (10, 53, 76))


def background(time):
    image = Image.new("RGBA", (WIDTH, HEIGHT), "#040b09")
    image.alpha_composite(BLUE_GLOW, (-125, 24))
    image.alpha_composite(MINT_GLOW, (140, 258))
    draw = ImageDraw.Draw(image, "RGBA")
    sway = math.sin(time) * 28
    for x in range(-1000, 1850, 100):
        draw.line([(470 + sway, 365), (x, HEIGHT)], fill="#102f28", width=1)
    for index in range(1, 19):
        y = 366 + index ** 2 * 1.46
        draw.line([(0, y), (WIDTH, y)], fill="#12382d", width=1)
    for x, y, phase in PARTICLES:
        brightness = int(30 + (0.5 + 0.5 * math.sin(time + phase * math.tau)) * 46)
        draw.rectangle((x, y, x + 1, y + 1), fill=(18, brightness, 46))
    for y in (74, 728):
        draw.line([(35, y), (144, y), (157, y + 11), (286, y + 11)], fill="#235447", width=2)
        draw.line([(665, y), (786, y), (799, y - 11), (925, y - 11)], fill="#235447", width=2)
    return image


def panel(time):
    image = Image.new("RGBA", (PANEL_WIDTH, PANEL_HEIGHT))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((2, 2, 637, 419), radius=26, fill="#091914", outline="#529d7f", width=2)
    draw.rounded_rectangle((15, 15, 625, 406), radius=18, outline="#23483b")
    draw.ellipse((39, 34, 49, 44), fill="#77ffc0")
    draw.text((61, 29), "PUBLIC SEARCH", font=TITLE, fill="#d7fcec")
    draw.text((601, 36), "DEMO", anchor="ra", font=MONO[13], fill="#91baa8")
    draw.rounded_rectangle((36, 73, 604, 129), radius=11, fill="#10281e", outline="#397158", width=2)
    draw.ellipse((51, 90, 69, 108), outline="#8bf6b0", width=2)
    draw.line((66, 105, 75, 114), fill="#8bf6b0", width=2)
    draw.text((90, 90), "site:example.com accessibility", font=MONO[22], fill="#bcffcf")
    for index, (label, kind) in enumerate([
        ("Accessibility statement", "PAGE"),
        ("Accessibility policy", "PDF"),
        ("Student support guide", "GUIDE"),
    ]):
        y = 151 + index * 83
        strength = (1 + math.cos(time - index * 2.1)) / 2
        edge = (44 + int(38 * strength), 75 + int(64 * strength), 62 + int(42 * strength))
        draw.rounded_rectangle((36, y, 604, y + 67), radius=10, fill="#0d211a", outline=edge, width=2)
        draw.rounded_rectangle((51, y + 14, 86, y + 52), radius=5, fill="#173f31")
        draw.line([(60, y+26), (77, y+26)], fill="#82e3b6", width=2)
        draw.line([(60, y+33), (73, y+33)], fill="#82e3b6", width=2)
        draw.line([(60, y+40), (69, y+40)], fill="#82e3b6", width=2)
        draw.text((102, y + 13), label, font=ROWS, fill="#d1f5e3")
        draw.line([(102, y+46), (220+index*36, y+46)], fill="#407458", width=3)
        draw.text((584, y + 23), kind, anchor="ra", font=MONO[15], fill="#91d2b0")
    return image


def project(point, depth, time):
    x, y = point[0] - PANEL_WIDTH / 2, point[1] - PANEL_HEIGHT / 2
    tilt_x = -0.16 + 0.08 * math.sin(time)
    tilt_y = -0.37 + 0.12 * math.cos(time)
    x, z = math.cos(tilt_y) * x, -math.sin(tilt_y) * x + depth
    y, z = math.cos(tilt_x) * y - math.sin(tilt_x) * z, math.sin(tilt_x) * y + math.cos(tilt_x) * z
    factor = 950 / (950 - z)
    return WIDTH / 2 + x * factor + 14 * math.sin(time), HEIGHT / 2 + y * factor + 13 * math.cos(time)


CORNERS = [(0, 0), (PANEL_WIDTH, 0), (PANEL_WIDTH, PANEL_HEIGHT), (0, PANEL_HEIGHT)]


def coefficients(destination):
    # Inverse projective transform for Pillow, solved from four stereo corners.
    matrix = []
    for (x, y), (u, v) in zip(destination, CORNERS):
        matrix.append([x, y, 1, 0, 0, 0, -x * u, -y * u, u])
        matrix.append([0, 0, 0, x, y, 1, -x * v, -y * v, v])
    for col in range(8):
        pivot = max(range(col, 8), key=lambda row: abs(matrix[row][col]))
        matrix[pivot], matrix[col] = matrix[col], matrix[pivot]
        divisor = matrix[col][col]
        matrix[col] = [value / divisor for value in matrix[col]]
        for row in range(8):
            if row == col:
                continue
            factor = matrix[row][col]
            matrix[row] = [value - factor * other for value, other in zip(matrix[row], matrix[col])]
    return [row[-1] for row in matrix]


def frame(step):
    time = (step / (FPS * SECONDS)) * math.tau
    image = background(time)
    draw = ImageDraw.Draw(image)
    for distance, color in ((-180, "#144438"), (-116, "#1d5e49"), (-64, "#2e8464")):
        points = [project(point, distance, time) for point in CORNERS]
        draw.polygon(points, fill="#0b1c16", outline=color, width=2)
    face = [project(point, 28, time) for point in CORNERS]
    fluor = Image.new("RGBA", image.size)
    halo = ImageDraw.Draw(fluor)
    halo.line(face + [face[0]], fill=(77, 238, 155, 145), width=13, joint="curve")
    image.alpha_composite(fluor.filter(ImageFilter.GaussianBlur(16)))
    overlay = panel(time).transform(image.size, Image.Transform.PERSPECTIVE,
                                    coefficients(face), Image.Resampling.BICUBIC)
    image.alpha_composite(overlay)

    # The scanner sweeps over the sample results. Fade it at either end of the loop.
    position = (step % (FPS * SECONDS)) / (FPS * SECONDS)
    row = 136 + position * 270
    opacity = math.sin(position * math.pi) ** 1.25
    left, right = (project(point, 29, time) for point in [(41, row), (599, row)])
    beam = Image.new("RGBA", image.size)
    draw = ImageDraw.Draw(beam)
    draw.line((left, right), fill=(108, 255, 161, int(opacity * 240)), width=3)
    image.alpha_composite(beam.filter(ImageFilter.GaussianBlur(7)))
    image.alpha_composite(beam)
    return image.convert("RGB")


def main():
    ASSETS.mkdir(parents=True, exist_ok=True)
    frame(FPS * 3).save(ASSETS / "cyber-search-poster.webp", quality=86)
    command = [
        "ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-", "-an",
        "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(ASSETS / "cyber-search.mp4"),
    ]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for step in range(FPS * SECONDS):
            encoder.stdin.write(frame(step).tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise SystemExit("FFmpeg could not encode the preview.")


if __name__ == "__main__":
    main()
