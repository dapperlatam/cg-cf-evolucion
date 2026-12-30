#!/usr/bin/env python3
"""Construye data/data.json a partir de los CSV exportados del Google Sheet.

Uso:  python3 scripts/build_data.py
Entradas (data/source/): Fuentes.csv, Medios.csv, Paises.csv  (Archivo > Descargar > CSV de cada hoja)
"""
import csv, json, os, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'data', 'source')

# nombre -> (iso2, id numérico del mapa)
GEO = {'Colombia':('co',170),'Perú':('pe',604),'República Dominicana':('do',214),'México':('mx',484),
 'Chile':('cl',152),'Argentina':('ar',32),'Brasil':('br',76),'Ecuador':('ec',218),'Costa Rica':('cr',188),
 'Uruguay':('uy',858),'Panamá':('pa',591),'Guatemala':('gt',320),'Paraguay':('py',600),'El Salvador':('sv',222),
 'Bolivia':('bo',68),'Guyana':('gy',328),'Venezuela':('ve',862),'Honduras':('hn',340),'Nicaragua':('ni',558),
 'Belice':('bz',84),'Malasia':('my',458)}
EN = {'Perú':'Peru','República Dominicana':'Dominican Republic','México':'Mexico','Brasil':'Brazil','Panamá':'Panama',
 'Belice':'Belize','Malasia':'Malaysia'}
REGION_EN = {'Latinoamérica':'Latin America','Sudeste Asiático':'Southeast Asia'}

def rows(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as f:
        r = list(csv.DictReader(f))
    return r

def iso(d):
    d = (d or '').strip()
    if not d: return ''
    try: return datetime.datetime.strptime(d, '%d/%m/%Y').date().isoformat()
    except ValueError: return ''

paises = rows('Paises.csv'); fuentes = rows('Fuentes.csv'); medios = rows('Medios.csv')
medios_n = {}
for m in medios: medios_n[m['País']] = medios_n.get(m['País'], 0) + 1

countries = []
for p in paises:
    n = p['País'].strip()
    if not n: continue
    iso2, num = GEO.get(n, ('', 0))
    countries.append({'name': n, 'name_en': EN.get(n, n), 'region': p['Región'], 'region_en': REGION_EN.get(p['Región'], p['Región']),
        'status': p['Estado de despliegue'], 'launch': iso(p['Fecha de lanzamiento']), 'iso2': iso2, 'num': num,
        'media': medios_n.get(n, 0)})

sources = []
for r in fuentes:
    if r['Línea de negocio'] != 'Public Affairs' or r['Estado de la fuente'] == 'Sin fuente': continue
    links = [r['Enlace']] if r['Enlace'] else []
    links += [x for x in r['Enlaces adicionales'].split('\n') if x]
    sources.append({'id': r['ID'], 'country': r['País'], 'level': r['Nivel'], 'sub': r['Subnacional'],
        'component': r['Componente'], 'type': r['Tipo de contenido'], 'body': r['Cuerpo'], 'name': r['Nombre de la fuente'],
        'entity': r['Entidad'], 'gran': r['Granularidad'], 'links': links, 'status': r['Estado de la fuente'],
        'notes': r['Notas'], 'from_avail': iso(r['Información disponible desde']), 'from_dapper': iso(r['Información en Dapper desde']),
        'reason': r['Motivo de la cobertura reducida']})

out = {'generated': datetime.date.today().isoformat(), 'countries': countries, 'sources': sources}
with open(os.path.join(ROOT, 'data', 'data.json'), 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print(len(countries), 'países,', len(sources), 'filas de fuentes')
