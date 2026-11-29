"""Genera las guías HTML a partir de los Word publicados. Solo requiere Python 3.
Ejecutar desde cualquier carpeta: python scripts/generar_guias_web.py
"""
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET
import html
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'guias'
NS = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
      'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'wp': 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'}
def text(node):
    return ''.join((x.text or '') if x.tag.endswith('}t') else '\n' if x.tag.endswith('}br') else '\t' if x.tag.endswith('}tab') else '' for x in node.iter())
def esc(s): return html.escape(s)
def prose(s):
    return re.sub(r'https://[^\s<>]+', lambda m: '<a href="'+esc(m[0])+'">'+esc(m[0])+'</a>', esc(s)).replace('\n','<br>')
def slug(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')
def shell(title,body):
    pagina = f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{esc(title)}. Material didáctico de DWEC con esquemas y ejemplos.">
<title>{esc(title)} · DWEC</title><link rel="stylesheet" href="guias.css">
<script src="vendor/prism-core.min.js" data-manual defer></script>
<script src="vendor/prism-clike.min.js" defer></script>
<script src="vendor/prism-javascript.min.js" defer></script>
<script src="codigo.js" defer></script></head>
<body><a class="saltar" href="#contenido">Saltar al contenido</a>
<header><nav aria-label="Navegación principal"><a href="../">Aplicación</a><a href="./">Índice de guías</a><a href="despliegue.html">Despliegue</a><a href="codigo.html">Código y anexos</a></nav></header>
<main id="contenido">{body}</main><footer><a href="./">Volver al índice de guías</a> · <a href="https://github.com/iesataulfoargentasor/asistente-visual-api">Repositorio del proyecto</a></footer>
</body></html>'''
    # Abrimos otros documentos y páginas aparte, conservando las anclas del índice.
    return re.sub(r'<a\b[^>]*>', enlace_nueva_pestana, pagina)

def enlace_nueva_pestana(match):
    etiqueta = match.group(0)
    href = re.search(r'href="([^"]*)"', etiqueta)
    if not href or href.group(1).startswith('#'):
        return etiqueta
    return etiqueta[:-1] + ' target="_blank" rel="noopener noreferrer" title="Se abre en una pestaña o ventana nueva">'
guides=[('despliegue','Guia_Despliegue_Asistente_Visual_Groq_Cloudflare_Visual','Despliegue con Groq y Cloudflare'),('codigo','Guia_Codigo_Asistente_Visual_API_Con_Anexos_Visual','Código de la aplicación y anexos')]
all_tocs=[]
for key,stem,title in guides:
    blocks=[]; toc=[]; code=[]; skip=False; ids=set(); annex_lines=[]
    def flush():
        if code:
            contenido='\n'.join(code)
            esquema=contenido.startswith(('NAVEGADOR', 'Navegador  '))
            lenguaje='language-none' if esquema else 'language-javascript'
            etiqueta='Esquema de comunicación' if esquema else 'Código JavaScript'
            blocks.append(f'<pre tabindex="0" aria-label="{etiqueta}"><code class="{lenguaje}">'+esc(contenido)+'</code></pre>'); code.clear()
    with ZipFile(DEST/(stem+'.docx')) as z:
        rels={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(z.read('word/_rels/document.xml.rels'))}
        body=ET.fromstring(z.read('word/document.xml')).find('w:body',NS)
        for node in body:
            if node.tag.endswith('}tbl'):
                flush()
                rows=[[text(c) for c in row.findall('w:tc',NS)] for row in node.findall('w:tr',NS)]
                if rows and rows[0] and rows[0][0]=='Página': continue
                blocks.append('<div class="tabla" tabindex="0" role="region" aria-label="Tabla de referencia"><table>'+''.join('<tr>'+''.join(('<th scope="col">' if i==0 else '<td>')+prose(c)+('</th>' if i==0 else '</td>') for c in row)+'</tr>' for i,row in enumerate(rows))+'</table></div>')
                continue
            if not node.tag.endswith('}p'): continue
            s=text(node)
            style_node=node.find('w:pPr/w:pStyle',NS)
            style=style_node.attrib.get('{'+NS['w']+'}val','') if style_node is not None else ''
            if style=='CodigoAnexo':
                code.append(s); annex_lines.append(s); continue
            fonts=node.findall('.//w:rFonts',NS)
            if s and fonts and all('Courier New' in f.attrib.values() for f in fonts):
                code.append(s); continue
            flush()
            if s.startswith('Ampliación:') or s=='Recorrido de la guía': continue
            # Los números de página del Word no son útiles en la edición web.
            if s.startswith('Los anexos A y B incluyen'): s='Los anexos A y B, incluidos al final de esta página, contienen el código completo comentado. Los fragmentos anteriores son explicaciones parciales.'
            if style=='Title': continue
            if style in ('Heading1','Heading2') and s:
                ident=slug(s); base=ident; n=2
                while ident in ids: ident=f'{base}-{n}'; n+=1
                ids.add(ident); level=2 if style=='Heading1' else 3
                if level==2: toc.append((ident,s))
                blocks.append(f'<h{level} id="{ident}">{esc(s)}</h{level}>')
            elif s: blocks.append('<p>'+prose(s)+'</p>')
            for pic in node.findall('.//a:blip',NS):
                target=rels[pic.attrib['{'+NS['r']+'}embed']]
                name=key+'-'+Path(target).name
                (DEST/'imagenes').mkdir(exist_ok=True)
                (DEST/'imagenes'/name).write_bytes(z.read('word/'+target))
                prop=node.find('.//wp:docPr',NS)
                alt=prop.attrib.get('descr','Esquema explicativo') if prop is not None else 'Esquema explicativo'
                blocks.append(f'<figure><a href="imagenes/{name}" aria-label="Ampliar esquema"><img src="imagenes/{name}" alt="{esc(alt)}" loading="lazy"></a><figcaption>Pulsa el esquema para verlo ampliado.</figcaption></figure>')
        flush()
    if annex_lines:
        expected=[]
        for f in ['app.js','serverless/worker.mjs']: expected.extend((ROOT/f).read_text(encoding='utf-8').splitlines())
        assert annex_lines==expected, 'Los anexos no coinciden con el código actual; actualiza el documento antes de publicar.'
    downloads=f'<p class="formatos">Otros formatos: <a href="{stem}.pdf">Abrir PDF</a> · <a href="{stem}.docx" download>Descargar Word</a></p>'
    index='<nav class="indice" id="indice" aria-label="Índice de apartados"><h2>Índice de esta guía</h2><ul>'+''.join(f'<li><a href="#{i}">{esc(t)}</a></li>' for i,t in toc)+'</ul></nav>'
    body='<h1>'+esc(title)+'</h1>'+downloads+index+''.join(blocks)+'<p><a href="#indice">Volver al índice de esta guía</a></p>'
    other='codigo' if key=='despliegue' else 'despliegue'
    body+=f'<p><a href="{other}.html">Continuar con la otra guía</a></p>'
    (DEST/(key+'.html')).write_text(shell(title,body),encoding='utf-8')
    all_tocs.append((key,stem,title,toc))
landing='<h1>Guías del asistente visual</h1><p>Material de DWEC para leer directamente en el navegador. Empieza por el despliegue y continúa con el código. No necesitas iniciar sesión ni introducir el código de aula para consultar estas guías.</p>'
for num,(key,stem,title,toc) in enumerate(all_tocs,1):
    landing+=f'<section><h2>{num}. <a href="{key}.html">{esc(title)}</a></h2><p>' + ('Aprende qué hace cada servicio y cómo publicar la aplicación.' if key=='despliegue' else 'Sigue las llamadas fetch y el Worker. Incluye los dos archivos completos comentados.') + f'</p><p><a href="{key}.html">Leer guía en la web</a> · <a href="{stem}.pdf">PDF</a> · <a href="{stem}.docx" download>Word</a></p><details><summary>Ver los apartados</summary><ul>'+''.join(f'<li><a href="{key}.html#{i}">{esc(t)}</a></li>' for i,t in toc)+'</ul></details></section>'
(DEST/'index.html').write_text(shell('Guías del asistente visual',landing),encoding='utf-8')
print('Generadas las dos guías y su índice. Anexos verificados.')
