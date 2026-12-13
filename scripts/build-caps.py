"""Gera src/data/caps.json a partir do CNES (dados abertos do Ministério da Saúde).

Uso:
  curl -O https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/CNES/cnes_estabelecimentos_csv.zip
  unzip cnes_estabelecimentos_csv.zip
  curl -O https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/csv/municipios.csv
  curl -O https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/csv/estados.csv
  python3 -I scripts/build-caps.py cnes_estabelecimentos.csv municipios.csv estados.csv src/data/caps.json

Inclui só CAPS (TP_UNIDADE 70) ativos, com coordenadas, e deixa de fora os CAPS infantis
(o PASSO é só para adultos).
"""
import csv
import datetime
import json
import re
import sys

CAPS_TYPE = '70'
CHILD = re.compile(r'INFANT|CAPSI\b|CAPS\s*I\s*J\b|CAPSIJ|\bCAPS\s*IJ\b|\bCAPS\s*I\s*INF', re.I)
AD = re.compile(r'\bAD\b|ALCOO?L|DROGA|\bAD\s*III?\b|CAPSAD|CAPS\s*-?\s*AD', re.I)
KEEP_UPPER = {'CAPS', 'AD', 'II', 'III', 'IV', 'CAPSAD', 'SUS', 'UBS', 'US', 'CPTRA', 'CER', 'NASF', 'ESF'}
LOWER = {'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o'}


def pretty(text: str) -> str:
    words = text.strip().split()
    out = []
    for i, w in enumerate(words):
        up = w.upper()
        if up in KEEP_UPPER:
            out.append(up)
        elif i > 0 and w.lower() in LOWER:
            out.append(w.lower())
        else:
            out.append(w[:1].upper() + w[1:].lower())
    return ' '.join(out)


def phone(raw: str, ddd: str) -> str:
    """A dialable number with area code (10 or 11 digits), or '' when it cannot be trusted."""
    digits = re.sub(r'\D', '', raw).lstrip('0')
    if len(digits) in (8, 9) and ddd:
        digits = ddd + digits
    return digits if len(digits) in (10, 11) else ''


def main(cnes_path, mun_path, uf_path, out_path):
    ufs = {}
    with open(uf_path, encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            ufs[row['codigo_uf']] = row['uf']
    cities, ddds = {}, {}
    with open(mun_path, encoding='utf-8', newline='') as f:
        for row in csv.DictReader(f):
            cities[row['codigo_ibge'][:6]] = row['nome']
            ddds[row['codigo_ibge'][:6]] = row['ddd']

    services = []
    with open(cnes_path, encoding='latin-1', newline='') as f:
        for row in csv.DictReader(f, delimiter=';'):
            if row['TP_UNIDADE'].strip() != CAPS_TYPE or row['CO_MOTIVO_DESAB'].strip():
                continue
            name = row['NO_FANTASIA'].strip()
            if CHILD.search(name):
                continue
            try:
                lat = round(float(row['NU_LATITUDE'].replace(',', '.')), 5)
                lon = round(float(row['NU_LONGITUDE'].replace(',', '.')), 5)
            except ValueError:
                continue
            # Brazil's bounding box; drops swapped or zeroed coordinates.
            if not (-34 <= lat <= 6 and -74 <= lon <= -28):
                continue
            number = row['NU_ENDERECO'].strip()
            street = pretty(row['NO_LOGRADOURO'])
            has_number = number and not re.fullmatch(r'0+|S/?N', number, re.I)
            address = f"{street}, {number}" if has_number else street
            services.append({
                'id': row['CO_CNES'].strip(),
                'name': pretty(name),
                'address': address,
                'district': pretty(row['NO_BAIRRO']),
                'city': cities.get(row['CO_IBGE'].strip(), ''),
                'uf': ufs.get(row['CO_UF'].strip(), ''),
                'phone': phone(row['NU_TELEFONE'], ddds.get(row['CO_IBGE'].strip(), '')),
                'lat': lat,
                'lon': lon,
                'ad': bool(AD.search(name)),
                'h24': '24 HORAS' in row['DS_TURNO_ATENDIMENTO'].upper(),
            })

    services.sort(key=lambda s: s['id'])
    data = {
        'source': 'CNES - Ministério da Saúde (dados abertos)',
        'generatedOn': datetime.date.today().isoformat(),
        'services': services,
    }
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(services)} CAPS ({sum(s["ad"] for s in services)} AD) -> {out_path}')


if __name__ == '__main__':
    main(*sys.argv[1:5])
