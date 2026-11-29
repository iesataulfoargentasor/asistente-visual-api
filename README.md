# Asistente visual con API · DWEC

Prototipo educativo en HTML, CSS y JavaScript. Describe una foto en español y permite escucharla. Sustituye la inferencia local del prototipo original por Groq, a través de una función Cloudflare Workers. No requiere instalar librerías.

**Web:** https://iesataulfoargentasor.github.io/asistente-visual-api/

**[Configuración paso a paso](GUIA.md)**. Esta versión ya incluye la URL del Worker del aula. Para desplegar tu propia copia, crea tu Worker, configura sus secretos y sustituye `API_URL` en `config.js`.

## Guías visuales para leer en la web

**[Índice de guías para los alumnos](https://iesataulfoargentasor.github.io/asistente-visual-api/guias/)**. Lectura directa sin descargar archivos, con índices por apartados, esquemas ampliables y código completo comentado.

1. [Guía de despliegue en la web](https://iesataulfoargentasor.github.io/asistente-visual-api/guias/despliegue.html).
2. [Explicación del código y anexos en la web](https://iesataulfoargentasor.github.io/asistente-visual-api/guias/codigo.html).

Los bloques JavaScript incluyen resaltado de sintaxis y un botón **Copiar código**, también en los anexos completos. Si el navegador no permite copiar automáticamente, el bloque queda seleccionado para copiarlo manualmente. El resaltado usa Prism 1.29.0, incluido localmente en `guias/vendor` con su licencia MIT; no necesita una CDN. Sin JavaScript, el código sigue siendo legible y seleccionable.

## Guías en PDF y Word

Guías con esquemas y actividades. Abre el PDF para consultarlas desde el móvil sin necesitar Word, o descarga la versión editable:

- **[Abrir guía visual de despliegue en PDF (13 páginas)](https://iesataulfoargentasor.github.io/asistente-visual-api/guias/Guia_Despliegue_Asistente_Visual_Groq_Cloudflare_Visual.pdf)**.
- **[Abrir guía visual del código y sus anexos en PDF (19 páginas)](https://iesataulfoargentasor.github.io/asistente-visual-api/guias/Guia_Codigo_Asistente_Visual_API_Con_Anexos_Visual.pdf)**. Incluye el código completo comentado.

Versiones Word:

- **[Descargar guía visual de despliegue (Word, 13 páginas)](https://iesataulfoargentasor.github.io/asistente-visual-api/guias/Guia_Despliegue_Asistente_Visual_Groq_Cloudflare_Visual.docx)**: función de cada servicio, configuración de Groq y Cloudflare, publicación en Pages y resolución de errores.
- **[Descargar guía visual del código y sus anexos (Word, 19 páginas)](https://iesataulfoargentasor.github.io/asistente-visual-api/guias/Guia_Codigo_Asistente_Visual_API_Con_Anexos_Visual.docx)**: llamadas `fetch`, validaciones del Worker y código completo comentado de `app.js` y `worker.mjs`.

Los documentos se guardan en la carpeta [`guias`](guias/). No contienen claves ni códigos de acceso reales. Los anexos corresponden a la versión comentada `9ec44df`.

Para actualizar las páginas web a partir de los Word publicados, ejecuta `python scripts/generar_guias_web.py` con Python 3. El generador conserva las imágenes y comprueba que los anexos coincidan con los archivos de código del repositorio. Después publica los HTML y las imágenes generadas junto con los documentos actualizados.

## Cómo se relacionan los archivos

```text
index.html + estilos.css
        ↓ app.js lee config.js
Foto → reducción en canvas → fetch(URL del Worker)
        ↓ serverless/worker.mjs, en Cloudflare
Validación y código de aula → fetch(API de Groq con clave secreta)
        ↓
JSON con texto → app.js → pantalla y speechSynthesis
```

| Archivo | Función |
| --- | --- |
| `index.html` | Botones, foto, código de aula y descripción. |
| `estilos.css` | Presentación adaptable al móvil y foco visible. |
| `config.js` | Solo URL pública del Worker. |
| `app.js` | Reduce la foto a 768 píxeles, envía JSON y lee el resultado. Usa `getElementById` para localizar los elementos. |
| `serverless/worker.mjs` | Se ejecuta en Cloudflare, no en Pages. Guarda la clave fuera del navegador y consulta Groq. |
| `tests/worker.test.mjs` | Pruebas automatizadas con respuestas simuladas, sin gastar cuota. |

El código de aula se introduce en pantalla y se comprueba en el Worker. Es una barrera sencilla para un grupo pequeño, no un sistema de usuarios. Quien lo conozca podrá consumir cuota. CORS por sí solo no autentica ni impide peticiones ajenas al navegador. Cambia el código si se comparte fuera de clase. No hay almacenamiento permanente de imágenes en esta aplicación.

El modelo puede equivocarse. No utilizar para orientación, tráfico, salud o decisiones de seguridad. Usar fotografías de objetos sin información personal. La foto sale del dispositivo y pasa por Cloudflare y Groq; consulta las condiciones del proveedor y las normas del centro.

## Comprobaciones

Con Node.js moderno: `node --test tests/worker.test.mjs`. Estas pruebas comprueban la función con un proveedor simulado. La prueba real requiere una clave de Groq y un Worker desplegado. Para ensayar desde localhost habría que cambiar temporalmente `ALLOWED_ORIGIN`; la configuración de publicación acepta el origen de GitHub Pages.
