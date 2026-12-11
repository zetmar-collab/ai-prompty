from PIL import Image, ImageDraw
from pathlib import Path
root = Path(__file__).resolve().parent.parent / 'public'
for size in [192, 512]:
    im = Image.new('RGB',(size,size),'#0f766e');d=ImageDraw.Draw(im)
    def line(points): d.line([(int(x*size/64),int(y*size/64)) for x,y in points],fill='white',width=round(size/16),joint='curve')
    line([(25,19),(13,32),(25,45)]);line([(39,19),(51,32),(39,45)]);line([(36,16),(28,48)])
    im.save(root/f'icon-{size}.png')
