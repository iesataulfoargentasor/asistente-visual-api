# Configuración paso a paso

## 1. Qué vamos a utilizar

- **GitHub Pages:** aloja HTML, CSS y JavaScript. Ya está preparado en este repositorio.
- **Cloudflare Workers:** ejecuta una pequeña función de JavaScript en el servidor. Aquí se guarda la clave secreta.
- **Groq:** procesa la foto y devuelve una descripción en español.

La clave de Groq nunca se pone en `config.js`, en GitHub ni en el navegador. El código de aula es una contraseña distinta que el profesor comparte solo con su grupo.

## 2. Crear la clave de Groq

1. Entra en [la consola de Groq](https://console.groq.com/) y crea o abre tu cuenta de profesor.
2. Mantén el plan **Free** para esta prueba. No actives un plan de pago para seguir esta guía.
3. En **API Keys**, crea una clave, por ejemplo `asistente-visual-aula`.
4. Guarda esa clave de forma privada. La pegarás exclusivamente como secreto en Cloudflare, en el paso 4. No la envíes por el chat ni se la repartas a los alumnos.
5. En la consola, revisa **Limits** y el acceso al modelo `qwen/qwen3.8-27b`. La documentación consultada el 27/11/2026 lo incluye como modelo con entrada de imágenes y dentro de los límites gratuitos. Es un modelo en vista previa, por lo que puede cambiar o retirarse.

Según la [tabla oficial de límites](https://console.groq.com/docs/rate-limits), la cuota gratuita publicada es de 30 peticiones/minuto, 1.000/día, 8.000 tokens/minuto y 200.000/día. Se aplica el límite que se alcance primero y se comparte por organización. **No equivale a 1.000 fotografías diarias garantizadas**: las imágenes también consumen tokens. Consulta siempre los límites concretos de tu cuenta. Probad por turnos; no todos a la vez.

[Ficha del modelo de visión](https://console.groq.com/docs/model/qwen/qwen3.8-27b). [Tratamiento de datos de Groq](https://console.groq.com/docs/your-data).

## 3. Crear el Worker

1. Abre [Cloudflare](https://dash.cloudflare.com/) y crea una cuenta o inicia sesión. No necesitas comprar un dominio.
2. Busca **Workers & Pages** (puede estar dentro de **Compute & AI**).
3. Pulsa **Create application / Crear aplicación** y elige crear un **Worker**, usando el ejemplo **Hello World**. No crees un proyecto Pages en Cloudflare.
4. Ponle el nombre `asistente-visual-api` y despliega el ejemplo inicial.
5. Entra en **Edit code / Editar código**.
6. Abre [serverless/worker.mjs](serverless/worker.mjs), copia su contenido completo y sustituye todo el código del editor por él.
7. Pulsa **Deploy / Desplegar**. No necesita paquetes ni proceso de compilación.

Los nombres de las opciones pueden variar ligeramente. El resultado debe ser un Worker con una dirección HTTPS terminada en `workers.dev`. Mantén el plan gratuito y comprueba sus [límites oficiales](https://developers.cloudflare.com/workers/platform/limits/).

## 4. Añadir variables y secretos

En el Worker, abre **Settings → Variables and Secrets → Add**. Añade estos valores respetando mayúsculas:

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `GROQ_API_KEY` | Secret | Tu clave real de Groq. |
| `ACCESS_CODE` | Secret | Una contraseña nueva de aula, de 16 a 128 caracteres ASCII, sin espacios al principio o al final. No reutilices una contraseña personal. |
| `ALLOWED_ORIGIN` | Text | `https://iesataulfoargentasor.github.io` |
| `GROQ_MODEL` | Text | `qwen/qwen3.8-27b` |

**ALLOWED_ORIGIN no lleva barra final ni `/asistente-visual-api/`.** Es el origen de la web, no la dirección completa.

Guarda y despliega los cambios si Cloudflare lo solicita. Comparte únicamente el código de aula con los alumnos. El Worker rechazará las consultas si faltan secretos o el código tiene menos de 16 caracteres.

## 5. Conectar GitHub Pages con el Worker

1. Copia la URL HTTPS pública del Worker que aparece en Cloudflare. Tendrá un aspecto como `https://asistente-visual-api.tu-subdominio.workers.dev`.
2. En este repositorio de GitHub abre `config.js` y pulsa el lápiz para editar.
3. Sustituye la cadena vacía por la URL real:

```js
window.CONFIG = {
  API_URL: 'https://asistente-visual-api.tu-subdominio.workers.dev'
};
```

4. Guarda mediante **Commit changes** en `main`.
5. Espera a que termine correctamente el despliegue de Pages en **Actions** y recarga la web. Si seguía abierta, puede ser necesaria una recarga completa.

También puedes facilitar al asistente **solo esa URL pública** para que actualice `config.js`. No facilites la clave de Groq ni el código de aula.

## 6. Probar desde el móvil

1. Abre [el prototipo](https://iesataulfoargentasor.github.io/asistente-visual-api/).
2. Fotografía una taza, un libro o una mesa. Evita personas, matrículas y documentos personales.
3. Introduce el código de aula que elegiste en `ACCESS_CODE`.
4. Pulsa **Describir en español**: en ese momento la foto reducida sale del móvil hacia Cloudflare y Groq.
5. Cuando aparezca la descripción, pulsa **Leer en voz alta**. Las voces disponibles dependen del móvil.
6. Prueba un código incorrecto: debe aparecer un mensaje claro sin consultar la IA.
7. Prueba **Cancelar análisis**: se detiene la espera en el navegador. Una consulta ya recibida por el proveedor puede seguir contando en la cuota.

La aplicación limita la espera a 35 segundos y la consulta del Worker a 25. No hace reintentos automáticos que gasten más cuota.

## 7. Si algo falla

| Mensaje o situación | Qué revisar |
| --- | --- |
| Falta configurar el servicio | `API_URL` sigue vacía. Completa el paso 5. |
| Código incorrecto | El código escrito debe coincidir con `ACCESS_CODE`. |
| Completar secretos | Falta la clave, falta el código o este tiene menos de 16 caracteres. |
| No se pudo conectar | Internet, URL pública correcta y `ALLOWED_ORIGIN` exactamente como en la tabla. |
| Cuota alcanzada | Espera antes de repetir y revisa **Limits** en Groq. Si es el límite diario, espera su restablecimiento. |
| Groq ha rechazado la consulta | Revisa que la clave esté vigente y que el modelo esté disponible y autorizado en tu cuenta. Si el proveedor cambia el modelo, revisa su compatibilidad antes de cambiar `GROQ_MODEL`. |
| El servicio tarda demasiado | Repite más tarde; puede haber saturación del proveedor. |
| No abre la foto | Prueba JPG o PNG, menor de 25 MB. La compatibilidad HEIC depende del navegador. |
| No habla | Revisa volumen y voces españolas; el texto sigue disponible. |

**Abrir la URL del Worker en una pestaña no es una prueba válida:** espera una petición POST de la aplicación, con origen, código e imagen. Es normal que esa visita directa sea rechazada.

## 8. Explicación sencilla para los alumnos

1. El HTML proporciona los elementos y el CSS les da aspecto.
2. `app.js` captura el archivo y usa un lienzo (`canvas`) para crear una copia JPEG de hasta 768 píxeles en su lado mayor. Esto reduce el envío; la foto original debe decodificarse primero y aún consume algo de memoria.
3. `JSON.stringify({ imagen })` convierte los datos en texto para enviarlos con `fetch`.
4. Cloudflare comprueba el origen, el código y el tamaño. Añade la clave secreta y hace otro `fetch` a Groq.
5. `respuesta.json()` lee la respuesta; el navegador muestra el texto con `textContent`, sin ejecutarlo como HTML.
6. `speechSynthesis` lee el texto. No se envía la clave de Groq al móvil.

Reparto para tres alumnos: interfaz y accesibilidad; captura y petición; Worker y pruebas. Cada uno debe explicar también cómo su parte se comunica con las demás.

Este prototipo no incorpora cuentas individuales ni limitación propia por alumno. El código compartido y CORS no sustituyen un sistema completo contra abuso. Para una aplicación abierta al público habría que añadir autenticación y límites por usuario. Mantén los planes gratuitos para la prueba y cambia el código de aula cuando sea necesario.
