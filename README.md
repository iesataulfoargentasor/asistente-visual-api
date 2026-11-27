# Asistente visual con API · DWEC

Prototipo educativo en HTML, CSS y JavaScript. Describe una foto en español y permite escucharla. Sustituye la inferencia local del prototipo original por Groq, a través de una función Cloudflare Workers. No requiere instalar librerías.

**Web:** https://iesataulfoargentasor.github.io/asistente-visual-api/

**[Configuración paso a paso](GUIA.md)**. La web se publica con `API_URL` vacía: es necesario crear el Worker y configurar sus secretos antes de describir imágenes.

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
