"""
Builds the launcher previews (res/layout/*_preview.xml) from the real widget
layouts, filling in sample text (res/values*/preview_strings.xml), colours
(res/values*/colors.xml) and still pictures of the progress drawings
(res/drawable/werd_preview_*.xml, also written here). Run after changing a
widget layout:

    python modules/werd-widgets/scripts/make_previews.py

Then retake the preview pictures for Android 11 and earlier with
capture_previews.py.
"""
import os, math, xml.etree.ElementTree as ET
from xml.sax.saxutils import quoteattr
A = 'http://schemas.android.com/apk/res/android'
ET.register_namespace('android', A)
a = lambda k: f'{{{A}}}{k}'
RES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android', 'src', 'main', 'res')

PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
NEXT = 3  # Asr
# How far the time from Dhuhr to Asr has gone, and through the morning azkar (12 of 32).
PROGRESS = 0.56
LISTS = [('waking', 'werd_p_all_done', 1.0), ('morning', 'werd_p_count_morning', 0.375),
         ('after', 'werd_p_count_after', 0.25), ('sleep', 'werd_p_count_sleep', 0.0)]
SUGGESTED = 1
# As Masks.kt draws it.
TRACK = '0.24'

def text(string, color, **more):
    return {'text': f'@string/werd_p_{string}', 'textColor': f'@color/werd_{color}', **more}

def picture(name, color):
    return {'src': f'@drawable/werd_preview_{name}', 'tint': f'@color/werd_{color}'}

SHOWN = {'visibility': None}

def prayer_values(size):
    v = {} if size == 'row' else {
        'werd_w_label': text('next', {'small': 'on_accent_muted', 'wide': 'muted', 'large': 'on_accent_muted'}[size]),
        'werd_w_name': text('asr', 'accent' if size == 'wide' else 'on_accent'),
        'werd_w_time': text('t_asr', 'ink' if size == 'wide' else 'on_accent'),
        'werd_w_countdown': text('until_asr', 'accent' if size == 'wide' else 'on_accent'),
        # On the card in the wide widget, on the accent in the other two.
        'werd_w_bar': picture(f'bar_{size}', 'progress' if size == 'wide' else 'on_accent_progress'),
        'werd_w_place': text('place', 'muted'),
        'werd_w_date': {
            'small': text('date_place', 'on_accent_muted'),
            'wide': text('date_wide', 'muted'),
            'large': text('gregorian', 'ink'),
        }[size],
    }
    v[f'werd_w_cell_bg_{NEXT}'] = SHOWN
    for i, p in enumerate(PRAYERS):
        hl = i == NEXT
        passed = i < NEXT
        if size in ('wide', 'row'):
            c = 'on_accent' if hl else ('muted' if passed else 'ink')
            v[f'werd_w_cell_name_{i}'] = text(p, c)
            v[f'werd_w_cell_time_{i}'] = text(f's_{p}', c)
        else:
            c = 'accent' if hl else ('muted' if passed else 'ink')
            bold = {'textStyle': 'bold'} if hl else {}
            v[f'werd_w_cell_name_{i}'] = text(p, c, **bold)
            v[f'werd_w_cell_time_{i}'] = text(f't_{p}', c, **bold)
            glyph = 'check' if passed else ('dot' if hl else 'ring')
            v[f'werd_w_cell_glyph_{i}'] = {'src': f'@drawable/werd_ic_{glyph}', 'tint': f'@color/werd_{"accent" if hl else "muted"}'}
    return v

def azkar_values(size):
    small = size == 'small'
    v = {
        'werd_a_title': text('azkar_title', 'on_accent' if small else 'accent'),
        'werd_a_detail': text('azkar_detail', 'on_accent_muted' if small else 'muted'),
        'werd_a_count': text('ring_done', 'on_accent'),
        'werd_a_total': text('ring_total', 'on_accent_muted'),
        'werd_a_ring': picture('ring', 'on_accent_progress'),
    }
    for i, (name, count, fraction) in enumerate(LISTS):
        hl = i == SUGGESTED
        done = fraction >= 1
        v[f'werd_a_cell_name_{i}'] = text(f'list_{name}', 'on_accent' if hl else 'ink')
        v[f'werd_a_cell_count_{i}'] = {'text': f'@string/{count}', 'textColor': f'@color/werd_{"on_accent" if hl else ("accent" if done else "ink")}'}
        v[f'werd_a_cell_bar_{i}'] = picture(f'tile_{i}', 'on_accent_progress' if hl else 'progress')
        if hl: v[f'werd_a_cell_bg_{i}'] = {'tint': '@color/werd_accent'}
        if done: v[f'werd_a_cell_check_{i}'] = SHOWN
    return v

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

def build(src, dst, values, leave_out=()):
    tree = ET.parse(f'{RES}/layout/{src}.xml')
    for el in tree.iter():
        # Nothing makes a preview's texts fit, as the renderer does for the
        # widget: they keep their size whatever the phone's text size is.
        if el.get(a('textSize')):
            el.set(a('textSize'), el.get(a('textSize')).replace('sp', 'dp'))
        if (el.get(a('id')) or '').replace('@+id/', '') in leave_out:
            el.set(a('visibility'), 'gone')
        id_ = (el.get(a('id')) or '').replace('@+id/', '')
        for key, value in values.get(id_, {}).items():
            if value is None:
                el.attrib.pop(a(key), None)
            else:
                el.set(a(key), value)
    def drop_hidden(parent):
        for child in list(parent):
            if child.get(a('visibility')) in ('gone', 'invisible'):
                parent.remove(child)
            else:
                drop_hidden(child)
    drop_hidden(tree.getroot())
    # Previews are never updated, so they keep only the ids their own layout
    # refers to (a shape set behind a box by its edges).
    used = {v for el in tree.iter() for k, v in el.attrib.items() if k != a('id') and v.startswith('@+id/')}
    for el in tree.iter():
        if el.get(a('id')) and el.get(a('id')) not in used:
            del el.attrib[a('id')]
    body = write(tree.getroot(), 0, True)
    head = f'<!-- The launcher\'s preview of {src}.xml, with sample content. Built from it: keep the two in step. -->\n'
    open(f'{RES}/layout/{dst}.xml', 'w', encoding='utf-8', newline='\n').write(head + body)

def n(x):
    return f'{x:.2f}'.rstrip('0').rstrip('.')

def pill(x0, x1, h):
    r = h / 2
    return f'M{n(x0 + r)},0H{n(x1 - r)}A{n(r)},{n(r)} 0,0 1,{n(x1 - r)},{n(h)}H{n(x0 + r)}A{n(r)},{n(r)} 0,0 1,{n(x0 + r)},0Z'

def vector(file, width, height, paths, mirrored=True):
    out = ['<!-- A still picture of a progress drawing for the launcher previews. Built by make_previews.py. -->',
           '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
           f'  android:width="{n(width)}dp"', f'  android:height="{n(height)}dp"',
           f'  android:viewportWidth="{n(width)}"', f'  android:viewportHeight="{n(height)}"',
           f'  android:autoMirrored="{"true" if mirrored else "false"}">']
    for attrs in paths:
        out.append('  <path')
        out += [f'    android:{k}="{v}"' for k, v in attrs.items()]
        out[-1] += ' />'
    out.append('</vector>')
    open(f'{RES}/drawable/werd_preview_{file}.xml', 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')

def bar(width, h, fraction):
    paths = []
    if fraction < 1:
        paths.append({'pathData': pill(0, width, h), 'fillColor': '#FFFFFF', 'fillAlpha': TRACK})
    if fraction > 0:
        paths.append({'pathData': pill(0, max(width * fraction, h), h), 'fillColor': '#FFFFFF', 'fillAlpha': '1'})
    return paths

def drawings():
    # The same line in every size, as wide as each layout leaves it.
    for size, width in [('small', 142), ('wide', 298), ('large', 300)]:
        vector(f'bar_{size}', width, 4, bar(width, 4, PROGRESS))
    for i, (_, _, fraction) in enumerate(LISTS):
        vector(f'tile_{i}', 58, 3, bar(58, 3, fraction))
    # The ring: clockwise from the top, as far as the morning azkar have gone.
    size, stroke = 64, 6
    r, c = (size - stroke) / 2, size / 2
    angle = 2 * math.pi * LISTS[SUGGESTED][2]
    end = f'{n(c + r * math.sin(angle))},{n(c - r * math.cos(angle))}'
    line = {'strokeColor': '#FFFFFF', 'strokeWidth': str(stroke)}
    vector('ring', size, size, [
        {'pathData': f'M{n(c)},{n(c - r)}A{n(r)},{n(r)} 0,1 1,{n(c)},{n(c + r)}A{n(r)},{n(r)} 0,1 1,{n(c)},{n(c - r)}', **line, 'strokeAlpha': TRACK},
        {'pathData': f'M{n(c)},{n(c - r)}A{n(r)},{n(r)} 0,{1 if angle > math.pi else 0} 1,{end}', **line, 'strokeLineCap': 'round'},
    ], mirrored=False)  # clockwise in both directions, as the widget draws it

drawings()
for size in ['small', 'wide', 'row', 'large']:
    # The list may draw the large preview three rows high. With one date line
    # its rows are whole there in Arabic too, whose lines are taller.
    leave_out = ['werd_w_date2'] if size == 'large' else []
    build(f'werd_widget_{size}', f'werd_widget_{size}_preview', prayer_values(size), leave_out)
for size in ['small', 'wide']:
    build(f'werd_azkar_{size}', f'werd_azkar_{size}_preview', azkar_values(size))
