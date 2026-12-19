import sys
from PIL import Image, ImageFilter

src, out_dir = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')

# 1) Recorta o símbolo (sem o nome), com folga para a aura azulada. Sobe 2x para suavizar.
SS = 2
mark = im.crop((320, 235, 720, 660))
mark = mark.resize((mark.width * SS, mark.height * SS), Image.BICUBIC).filter(ImageFilter.GaussianBlur(0.5))
w, h = mark.size
px = mark.load()

# 2) O fundo é cinza-quente (r >= b); o símbolo é azul/verde (b ou g bem acima de r).
#    A transparência é suave: preserva os vãos finos entre as correntes.
#    A cor NÃO vem do pixel (na borda ele é uma mistura com o fundo): vem da cor dominante.
EMERALD, CYAN, NAVY = (24, 181, 127), (22, 163, 205), (24, 58, 92)

def classify(r, g, b):
    if g - b > 12:          # verde domina
        return EMERALD
    if b - r > 125:         # azul vivo
        return CYAN
    return NAVY             # azul escuro (e bordas com o fundo)

out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
op = out.load()
for y in range(h):
    for x in range(w):
        r, g, b = px[x, y]
        s = max(b - r, g - r)
        a = max(0.0, min(1.0, (s - 34) / 30))
        if a > 0:
            c = classify(r, g, b)
            op[x, y] = (*c, int(a * 255))

# 3) Apara, deixa quadrado com margem pequena e reduz.
out = out.crop(out.getbbox())
side = max(out.size)
pad = int(side * 0.03)
sq = Image.new('RGBA', (side + 2 * pad, side + 2 * pad), (0, 0, 0, 0))
sq.paste(out, ((sq.width - out.width) // 2, (sq.height - out.height) // 2))
sq.resize((512, 512), Image.LANCZOS).save(f'{out_dir}/logo-mark.png', optimize=True)
sq.resize((64, 64), Image.LANCZOS).save(f'{out_dir}/favicon.png', optimize=True)

prev = Image.new('RGB', (1100, 520), (15, 23, 42))
prev.paste(Image.new('RGB', (550, 520), (248, 250, 252)), (0, 0))
m = sq.resize((400, 400), Image.LANCZOS)
prev.paste(m, (75, 60), m)
prev.paste(m, (625, 60), m)
prev.save(f'{out_dir}/preview.png')
print('ok', sq.size)
