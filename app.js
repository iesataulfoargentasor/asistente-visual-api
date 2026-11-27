// Este archivo se ejecuta en el navegador del alumno.
// Recorrido: seleccionar foto -> preparar JPEG -> fetch al Worker -> mostrar texto.
// La clave de Groq nunca llega aquí: permanece en Cloudflare.
// Obtenemos referencias a los elementos existentes mediante su id en el HTML.
const camara = document.getElementById('camara');
const archivo = document.getElementById('archivo');
const capturar = document.getElementById('capturar');
const elegir = document.getElementById('elegir');
const describir = document.getElementById('describir');
const cancelar = document.getElementById('cancelar');
const leer = document.getElementById('leer');
const parar = document.getElementById('parar');
const foto = document.getElementById('foto');
const estado = document.getElementById('estado');
const codigo = document.getElementById('codigo');
const resultado = document.getElementById('resultado');
const texto = document.getElementById('texto');
const estadoVoz = document.getElementById('estadoVoz');
// Estado de la aplicación: imagen es una cadena de datos, no la ruta de un archivo.
let imagen = null;
let peticion = null;
let ocupado = false;
let descripcion = '';
let locucion = null;
const tieneVoz = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
// config.js se carga antes que app.js. endpoint es la URL pública del Worker.
// ?. evita un error si falta CONFIG; || proporciona un valor vacío como alternativa.
const endpoint = window.CONFIG?.API_URL || '';
if (!endpoint) estado.textContent = 'Falta configurar la URL del servicio. Consulta la guía de configuración.';
if (!tieneVoz) estadoVoz.textContent = 'Este navegador no permite leer en voz alta. Puedes leer el resultado en pantalla.';

// Registramos qué función ejecutar al ocurrir cada evento.
// analizar se pasa sin paréntesis: no queremos ejecutarla hasta que haya un clic.
capturar.addEventListener('click', () => camara.click());
elegir.addEventListener('click', () => archivo.click());
camara.addEventListener('change', cargarFoto);
archivo.addEventListener('change', cargarFoto);
describir.addEventListener('click', analizar);
cancelar.addEventListener('click', cancelarAnalisis);
leer.addEventListener('click', leerResultado);
parar.addEventListener('click', detenerVoz);

// Centralizamos el estado de los controles para evitar consultas simultáneas.
function bloquear(valor) {
  ocupado = valor;
  capturar.disabled = valor;
  elegir.disabled = valor;
  describir.disabled = valor || !imagen || !endpoint;
  codigo.disabled = valor;
  cancelar.hidden = !valor;
  leer.disabled = valor || !descripcion || !tieneVoz;
}

// Esta fase prepara la foto localmente; todavía no la envía a ningún servidor.
async function cargarFoto(evento) {
  // target es el selector que produjo el evento; files[0] es el primer archivo.
  const fichero = evento.target.files[0];
  evento.target.value = ''; // Permite volver a elegir el mismo archivo.
  if (!fichero || ocupado) return;
  detenerVoz();
  imagen = null;
  descripcion = '';
  foto.hidden = true;
  foto.removeAttribute('src');
  texto.textContent = 'Aquí aparecerá el resultado en español.';
  bloquear(true);
  cancelar.hidden = true;
  estado.textContent = 'Preparando la foto…';
  let url;
  try {
    if (fichero.type && !fichero.type.startsWith('image/')) throw new Error('Selecciona un archivo de imagen.');
    if (fichero.size > 25 * 1024 * 1024) throw new Error('La imagen supera 25 MB. Elige una foto más pequeña.');
    // Reducimos la foto antes de analizarla para ahorrar memoria.
    // URL temporal para leer el archivo local. No es una dirección pública.
    url = URL.createObjectURL(fichero);
    const original = new Image();
    original.src = url;
    // await espera dentro de esta función, sin congelar toda la interfaz.
    await original.decode();
    // Conservamos la proporción y no ampliamos imágenes pequeñas.
    // Ejemplo: 1536 x 1024 pasa a 768 x 512 con una escala de 0,5.
    const escala = Math.min(1, 768 / Math.max(original.width, original.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(original.width * escala));
    lienzo.height = Math.max(1, Math.round(original.height * escala));
    const contexto = lienzo.getContext('2d');
    contexto.fillStyle = 'white';
    contexto.fillRect(0, 0, lienzo.width, lienzo.height);
    contexto.drawImage(original, 0, 0, lienzo.width, lienzo.height);
    // Representamos el JPEG como texto Base64 para incluirlo en JSON.
    // Base64 no cifra la foto. El 0,75 indica la calidad de compresión del JPEG.
    imagen = lienzo.toDataURL('image/jpeg', 0.75);
    foto.src = imagen;
    foto.hidden = false;
    estado.textContent = endpoint ? 'Foto lista. Introduce el código de aula y pulsa «Describir en español».' : 'Foto lista. Falta configurar el servicio: consulta la guía.';
  } catch (error) {
    console.error(error);
    estado.textContent = 'No se pudo abrir la foto. Prueba con JPG o PNG de menos de 25 MB.';
  } finally {
    // finally se ejecuta tanto si todo sale bien como si se produce un error.
    // La vista previa ya usa la copia JPEG; podemos liberar la URL temporal.
    if (url) URL.revokeObjectURL(url);
    bloquear(false);
  }
}

// PRIMERA PETICIÓN: navegador -> Cloudflare. Esta función no llama a Groq.
async function analizar() {
  // Salimos pronto si falta algún dato o ya hay una consulta en marcha.
  if (!imagen || ocupado || !endpoint) return;
  if (!codigo.value.trim()) { estado.textContent = 'Introduce el código de aula que te ha facilitado el profesor.'; codigo.focus(); return; }
  detenerVoz();
  descripcion = '';
  texto.textContent = 'Preparando una nueva descripción…';
  bloquear(true);
  estado.textContent = 'Enviando la foto reducida y esperando la descripción…';
  // signal conecta fetch con este controlador. abort() cancela su espera.
  peticion = new AbortController();
  let tiempoAgotado = false;
  // Damos hasta 35 segundos; la marca distingue tiempo agotado de cancelación manual.
  const timeout = setTimeout(() => { tiempoAgotado = true; peticion?.abort(); }, 35000);
  try {
    // fetch devuelve una promesa. await obtiene la Response cuando llega.
    // POST envía datos en el cuerpo; Content-Type anuncia que son JSON.
    // Authorization lleva el CÓDIGO DE AULA, no la clave privada de Groq.
    // "Bearer " es el prefijo esperado por el Worker y contiene un espacio final.
    const respuesta = await fetch(endpoint, {
      method: 'POST', signal: peticion.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + codigo.value.trim() },
      // { imagen } equivale a { imagen: imagen }. stringify lo convierte en texto.
      body: JSON.stringify({ imagen })
    });
    // Leer el cuerpo es otra operación asíncrona. json() devuelve un objeto.
    // Si llega contenido que no es JSON, usamos {} para mostrar un error controlado.
    const data = await respuesta.json().catch(() => ({}));
    // Un HTTP 401 o 429 NO hace fallar fetch automáticamente: comprobamos ok.
    // throw envía el control al catch de esta función.
    if (!respuesta.ok) throw new Error(data.error || 'El servicio no está disponible. Revisa la configuración.');
    if (typeof data.texto !== 'string' || !data.texto.trim()) throw new Error('El servicio no devolvió una descripción.');
    descripcion = data.texto;
    // Mostramos texto, sin interpretar la respuesta del modelo como HTML.
    texto.textContent = descripcion;
    texto.lang = 'es';
    estado.textContent = 'Descripción lista. Puedes leerla en voz alta.';
    resultado.focus();
  } catch (error) {
    // Diferenciamos tiempo agotado, cancelación, conexión/CORS y errores del servidor.
    texto.textContent = 'No se ha generado una descripción.';
    estado.textContent = tiempoAgotado ? 'El servicio ha tardado demasiado. Vuelve a intentarlo.' :
      peticion.signal.aborted ? 'Consulta cancelada. La foto sigue disponible.' :
      error instanceof TypeError ? 'No se pudo conectar. Comprueba Internet, la URL del Worker y ALLOWED_ORIGIN.' : error.message;
  // Recuperamos siempre los controles y eliminamos el temporizador pendiente.
  } finally { clearTimeout(timeout); peticion = null; bloquear(false); }
}
// Cancelar la espera no garantiza detener una consulta que Groq ya haya recibido.
function cancelarAnalisis() {
  peticion?.abort();
}
function detenerVoz() {
  if (tieneVoz) window.speechSynthesis.cancel();
  parar.disabled = true;
  if (tieneVoz) estadoVoz.textContent = '';
}
// La voz la proporciona el navegador/sistema: aquí no hacemos otro fetch a Groq.
function leerResultado() {
  if (!descripcion || !tieneVoz) return;
  detenerVoz();
  locucion = new SpeechSynthesisUtterance(descripcion);
  locucion.lang = 'es-ES';
  const voz = window.speechSynthesis.getVoices().find(v => v.lang.startsWith('es'));
  if (voz) locucion.voice = voz;
  locucion.rate = 0.9;
  locucion.onend = () => { parar.disabled = true; estadoVoz.textContent = 'Lectura terminada.'; };
  locucion.onerror = (e) => {
    parar.disabled = true;
    if (e.error !== 'canceled' && e.error !== 'interrupted') estadoVoz.textContent = 'No se pudo reproducir la voz. Comprueba el volumen y las voces instaladas en español.';
  };
  parar.disabled = false;
  estadoVoz.textContent = 'Leyendo la descripción…';
  window.speechSynthesis.speak(locucion);
}
// Al abandonar la página, detenemos la voz y la espera de la petición actual.
window.addEventListener('pagehide', () => { detenerVoz(); peticion?.abort(); });
