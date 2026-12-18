#!/usr/bin/env python3
"""Convertit un GPX de gpx-a-integrer/ en data/parcours-<cle>.json (format de parcours-sevre.json).

Points rééchantillonnés tous les 5 m par interpolation linéaire, [lat, lon, altitude entière, null].
Les points d'intérêt (<wpt>) du GPX sont ignorés.
Usage : python3 outils/gpx-vers-parcours.py <gpx> <cle> <id> <titre> <lieu> <source> <note-source>
Affiche le nombre de points et l'empreinte SHA-256 à reporter dans CIRCUITS (navigation.js).
"""
import hashlib, json, math, sys
import xml.etree.ElementTree as ET

R = 6371008.8
PAS = 5.0


def metres(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def main():
    gpx, cle, ident, titre, lieu, source, note_source = sys.argv[1:8]
    ns = {'g': 'http://www.topografix.com/GPX/1/1'}
    src = []
    for p in ET.parse(gpx).getroot().iterfind('.//g:trkpt', ns):
        e = p.find('g:ele', ns)
        src.append((float(p.get('lat')), float(p.get('lon')), float(e.text) if e is not None else None))
    # Points consécutifs identiques retirés (segments de longueur nulle).
    pts = [src[0]] + [q for p, q in zip(src, src[1:]) if metres(p, q) > 0]
    cumul = [0.0]
    for a, b in zip(pts, pts[1:]):
        cumul.append(cumul[-1] + metres(a, b))
    total = cumul[-1]
    out, i, d = [], 0, 0.0
    while d < total:
        while cumul[i + 1] < d:
            i += 1
        a, b = pts[i], pts[i + 1]
        f = (d - cumul[i]) / (cumul[i + 1] - cumul[i])
        ele = None if a[2] is None or b[2] is None else round(a[2] + f * (b[2] - a[2]))
        out.append([round(a[0] + f * (b[0] - a[0]), 6), round(a[1] + f * (b[1] - a[1]), 6), ele, None])
        d += PAS
    last = pts[-1]
    out.append([round(last[0], 6), round(last[1], 6), None if last[2] is None else round(last[2]), None])
    data = {
        'schema_version': 1,
        'parcours': {
            'id': ident, 'titre': titre, 'lieu': lieu, 'source': source,
            'distance_m_indicative': round(total),
            'note': note_source + ' Points rééchantillonnés tous les 5 m (interpolation linéaire entre les points du fichier). Points d’intérêt du GPX non repris.',
            'point_count_source_gpx': len(src), 'point_count_affiche': len(out),
        },
        'points': out,
        'updated_at': '2026-12-18',
    }
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    path = f'data/parcours-{cle}.json'
    open(path, 'wb').write(raw)
    print(json.dumps({'cle': cle, 'file': path, 'id': ident, 'count': len(out), 'hash': hashlib.sha256(raw).hexdigest(),
                      'distance_m': round(total), 'ecart_depart_arrivee_m': round(metres(pts[0], pts[-1]))}, ensure_ascii=False))


if __name__ == '__main__':
    main()
