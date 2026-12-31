"""Build the GitHub Pages directory. Python 3, no dependencies."""
from pathlib import Path
from html import escape as esc
import json, os, re

root = Path(__file__).resolve().parent
docs = root / 'docs'
data = json.loads((root / 'catalog.json').read_text(encoding='utf8'))
items, categories = data['items'], data['categories']
slides = ['far-farah', 'london', 'de-paris']
by_id = {item['id']: item for item in items}
assert len(items) == len(by_id)
assert len(categories) == len({c['id'] for c in categories})
assert {i['category'] for i in items} == {c['id'] for c in categories}
assert categories[-1]['id'] == 'sharing'
for entry in items + categories:
    assert re.fullmatch('[a-z0-9-]+', entry['id'])

def text(t):
    assert all(t[lang].strip() for lang in ('ar','he'))
    return ''.join(f'<span lang="{lang}">{esc(t[lang])}</span>' for lang in ('ar','he'))

def bi(ar, he):
    return text(dict(ar=ar, he=he))

def amount(n, plus=False):
    assert type(n) in (int,float) and n>0
    return f'<bdi dir="ltr">{"+" if plus else ""}{n} <small>₪</small></bdi>'

def prices(item, extra=False):
    assert sum(k in item for k in ('variants','priceListILS','priceILS')) == 1
    if 'variants' in item:
        assert item['variants']
        return '<span class="variants">'+''.join(f'<span>{text(v["label"])}{prices(v)}</span>' for v in item['variants'])+'</span>'
    values = item.get('priceListILS',[item.get('priceILS')])
    assert values
    return '<span class="prices" dir="ltr">'+'<i> / </i>'.join(amount(x,extra) for x in values)+'</span>'

def info(item):
    content = ''
    if 'description' in item:
        content += '<p>'+text(item['description'])+'</p>'
    if 'choices' in item:
        content += '<h4>'+bi('حسب اختيارك','לבחירה')+'</h4><ul>'+''.join('<li>'+text(c)+'</li>' for c in item['choices'])+'</ul>'
    for e in item.get('extras',[]):
        content += f'<div class="extra">{text(e["label"])}{prices(e,True)}</div>'
    return content

def image(item, large=False):
    src = item['image']
    assert re.fullmatch('img/[a-z0-9-]+[.]webp',src) and (docs/src).is_file()
    thumb = src.replace('.webp','-sm.webp')
    big = src.replace('.webp','-large.webp')
    attrs = 'loading="lazy" decoding="async"'
    if large:
        assert (docs/big).is_file()
        src = big
        attrs = 'fetchpriority="high"'
    elif (docs/thumb).is_file():
        attrs += f' srcset="{thumb} 1x, {src} 2x"'
        src = thumb
    return f'<img {attrs} src="{src}" width="500" height="360" alt="{esc(item["name"]["ar"])}" data-he="{esc(item["name"]["he"])}">'

def card(item):
    star = '<span class="star"><svg aria-hidden="true"><use href="#star"/></svg><span class="sr">'+bi('موصى به','מומלץ')+'</span></span>' if item.get('recommended') else ''
    aliases = ' '.join(item.get('searchAliases',[]))
    return f"""<details class="product" data-id="{item['id']}" data-alias="{esc(aliases)}" data-image="{item['image']}">
<summary><span class="photo">{image(item)}{star}</span><strong>{text(item['name'])}</strong>{prices(item)}</summary>
<div class="information">{info(item)}</div></details>"""

def section(c):
    group = [i for i in items if i['category']==c['id']]
    return f"""<section id="{c['id']}" class="group"><div class="wrap"><h2>{text(c['name'])}<svg aria-hidden="true"><use href="#splash"/></svg></h2>
<div class="grid">{''.join(card(i) for i in group)}</div></div></section>"""

def hero(key):
    i = by_id[key]
    return f'<button class="featured" data-key="{key}">{image(i,True)}</button><button class="caption" data-key="{key}">{text(i["name"])}{prices(i)}</button>'

base = os.getenv('PAGES_URL','https://adel145.github.io/qashtota-menu/').rstrip('/')
assert not base or re.fullmatch('https://[a-zA-Z0-9.-]+/[a-zA-Z0-9_-]+',base)
parts = dict(share=(f'<meta property="og:url" content="{base}/"><meta property="og:image" content="{base}/preview.jpg">' if base else ''),
             first=hero(slides[0]), others=''.join('<template>'+hero(key)+'</template>' for key in slides[1:]),
             rail=''.join(f'<a href="#{c["id"]}">{text(c["name"])}</a>' for c in categories),
             note=text(data['availabilityNote']), groups='\n'.join(map(section,categories)))
html = (root/'template.html').read_text(encoding='utf8')
for key, value in parts.items():
    html = html.replace('{{'+key+'}}', value)
assert '{{' not in html
(docs/'index.html').write_text(html, encoding='utf8')
print(f"Built {len(items)} products in {len(categories)} sections.")
