"""
Builds the launcher previews (res/layout/*_preview.xml) from the real widget
layouts, filling in sample text (res/values*/preview_strings.xml) and colours
(res/values*/colors.xml). Run after changing a widget layout:

    python modules/werd-widgets/scripts/make_previews.py

Then retake the preview pictures for Android 11 and earlier with
capture_previews.py.
"""
import os, xml.etree.ElementTree as ET
from xml.sax.saxutils import quoteattr
A = 'http://schemas.android.com/apk/res/android'
ET.register_namespace('android', A)
a = lambda k: f'{{{A}}}{k}'
RES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android', 'src', 'main', 'res')

PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
NEXT = 3  # Asr
STATUS = ['passed', 'passed', 'passed', 'until_asr', 'until_maghrib', 'until_isha']

def prayer_values(size):
    v = {
        'werd_w_name': ('@string/werd_p_asr', 'accent' if size != 'small' else 'on_accent'),
        'werd_w_place': ('@string/werd_p_place', 'muted' if size != 'small' else 'on_accent'),
        'werd_w_countdown': ('@string/werd_p_until_asr', 'ink' if size != 'small' else 'on_accent'),
        'werd_w_label': ('@string/werd_p_next', 'on_accent'),
        'werd_w_time': ('@string/werd_p_t_asr', 'on_accent'),
        'werd_w_date': {
            'small': ('@string/werd_p_date_small', 'on_accent'),
            'wide': ('@string/werd_p_date_wide', 'muted'),
            'large': ('@string/werd_p_date', 'ink'),
        }[size],
    }
    for i, p in enumerate(PRAYERS):
        hl = i == NEXT
        c = 'on_accent' if hl else ('muted' if i < NEXT else 'ink')
        v[f'werd_w_cell_name_{i}'] = (f'@string/werd_p_{p}', c)
        v[f'werd_w_cell_time_{i}'] = (f'@string/werd_p_t_{p}', c)
        v[f'werd_w_cell_status_{i}'] = (f'@string/werd_p_{STATUS[i]}', 'on_accent' if hl else 'muted')
    return v, {f'werd_w_cell_{NEXT}'}, 'werd_w_progress', 560

LISTS = [('waking', 'werd_p_all_done', 'accent'), ('morning', 'werd_p_count_morning', None),
         ('after', 'werd_p_count_after', 'muted'), ('sleep', 'werd_p_count_sleep', 'muted')]

def azkar_values(size):
    small = size == 'small'
    v = {
        'werd_a_title': ('@string/werd_p_azkar_title', 'on_accent' if small else 'accent'),
        'werd_a_count': ('@string/werd_p_count_morning', 'on_accent'),
        'werd_a_detail': ('@string/werd_p_azkar_detail', 'muted'),
    }
    for i, (name, count, color) in enumerate(LISTS):
        hl = i == 1
        v[f'werd_a_cell_name_{i}'] = (f'@string/werd_p_list_{name}', 'on_accent' if hl else 'ink')
        v[f'werd_a_cell_count_{i}'] = (f'@string/{count}', 'on_accent' if hl else color)
    return v, {'werd_a_cell_1'}, 'werd_a_progress', 375

def name(k):
    return k.replace(f'{{{A}}}', 'android:')

def write(el, depth, root=False):
    pad = '  ' * depth
    attrs = ([('xmlns:android', A)] if root else []) + [(name(k), v) for k, v in el.attrib.items()]
    lines = [f'{pad}<{el.tag}']
    lines += [f'{pad}  {k}={quoteattr(v)}' for k, v in attrs]
    if len(el):
        lines[-1] += '>'
        out = '\n'.join(lines) + '\n'
        out += ''.join(write(c, depth + 1) for c in el)
        return out + f'{pad}</{el.tag}>\n'
    lines[-1] += ' />'
    return '\n'.join(lines) + '\n'

def build(src, dst, values):
    texts, highlighted, progress, amount = values
    tree = ET.parse(f'{RES}/layout/{src}.xml')
    for el in tree.iter():
        id_ = (el.get(a('id')) or '').replace('@+id/', '')
        if id_ in texts:
            text, color = texts[id_]
            el.set(a('text'), text)
            el.set(a('textColor'), f'@color/werd_{color}')
        if id_ in highlighted:
            el.set(a('background'), '@drawable/werd_widget_pill')
        if id_ == progress:
            el.set(a('progress'), str(amount))
        # Previews have no ids of their own: they are never updated.
        if el.get(a('id')):
            del el.attrib[a('id')]
    def drop_hidden(parent):
        for child in list(parent):
            if child.get(a('visibility')) == 'gone':
                parent.remove(child)
            else:
                drop_hidden(child)
    drop_hidden(tree.getroot())
    body = write(tree.getroot(), 0, True)
    head = f'<!-- The launcher\'s preview of {src}.xml, with sample content. Built from it: keep the two in step. -->\n'
    open(f'{RES}/layout/{dst}.xml', 'w', encoding='utf-8', newline='\n').write(head + body)

for size in ['small', 'wide', 'large']:
    build(f'werd_widget_{size}', f'werd_widget_{size}_preview', prayer_values(size))
for size in ['small', 'wide']:
    v = azkar_values(size)
    if size == 'wide':
        del v[0]['werd_a_count']
    else:
        del v[0]['werd_a_detail']
    build(f'werd_azkar_{size}', f'werd_azkar_{size}_preview', v)
