// Interfaz: captura, vista previa, análisis y voz. Sin frameworks ni claves.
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
let imagen = null;
let peticion = null;
let ocupado = false;
let descripcion = '';
let locucion = null;
const tieneVoz = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const endpoint = window.CONFIG?.API_URL || '';
if (!endpoint) estado.textContent = 'Falta configurar la URL del servicio. Consulta la guía de configuración.';
if (!tieneVoz) estadoVoz.textContent = 'Este navegador no permite leer en voz alta. Puedes leer el resultado en pantalla.';

capturar.addEventListener('click', () => camara.click());
elegir.addEventListener('click', () => archivo.click());
camara.addEventListener('change', cargarFoto);
archivo.addEventListener('change', cargarFoto);
describir.addEventListener('click', analizar);
cancelar.addEventListener('click', cancelarAnalisis);
leer.addEventListener('click', leerResultado);
parar.addEventListener('click', detenerVoz);

function bloquear(valor) {
  ocupado = valor;
  capturar.disabled = valor;
  elegir.disabled = valor;
  describir.disabled = valor || !imagen || !endpoint;
  codigo.disabled = valor;
  cancelar.hidden = !valor;
  leer.disabled = valor || !descripcion || !tieneVoz;
}

async function cargarFoto(evento) {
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
    url = URL.createObjectURL(fichero);
    const original = new Image();
    original.src = url;
    await original.decode();
    const escala = Math.min(1, 768 / Math.max(original.width, original.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(original.width * escala));
    lienzo.height = Math.max(1, Math.round(original.height * escala));
    const contexto = lienzo.getContext('2d');
    contexto.fillStyle = 'white';
    contexto.fillRect(0, 0, lienzo.width, lienzo.height);
    contexto.drawImage(original, 0, 0, lienzo.width, lienzo.height);
    imagen = lienzo.toDataURL('image/jpeg', 0.75);
    foto.src = imagen;
    foto.hidden = false;
    estado.textContent = endpoint ? 'Foto lista. Introduce el código de aula y pulsa «Describir en español».' : 'Foto lista. Falta configurar el servicio: consulta la guía.';
  } catch (error) {
    console.error(error);
    estado.textContent = 'No se pudo abrir la foto. Prueba con JPG o PNG de menos de 25 MB.';
  } finally {
    if (url) URL.revokeObjectURL(url);
    bloquear(false);
  }
}

async function analizar() {
  if (!imagen || ocupado || !endpoint) return;
  if (!codigo.value.trim()) { estado.textContent = 'Introduce el código de aula que te ha facilitado el profesor.'; codigo.focus(); return; }
  detenerVoz();
  descripcion = '';
  texto.textContent = 'Preparando una nueva descripción…';
  bloquear(true);
  estado.textContent = 'Enviando la foto reducida y esperando la descripción…';
  peticion = new AbortController();
  let tiempoAgotado = false;
  const timeout = setTimeout(() => { tiempoAgotado = true; peticion?.abort(); }, 35000);
  try {
    const respuesta = await fetch(endpoint, {
      method: 'POST', signal: peticion.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + codigo.value.trim() },
      body: JSON.stringify({ imagen })
    });
    const data = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(data.error || 'El servicio no está disponible. Revisa la configuración.');
    if (typeof data.texto !== 'string' || !data.texto.trim()) throw new Error('El servicio no devolvió una descripción.');
    descripcion = data.texto;
    texto.textContent = descripcion;
    texto.lang = 'es';
    estado.textContent = 'Descripción lista. Puedes leerla en voz alta.';
    resultado.focus();
  } catch (error) {
    texto.textContent = 'No se ha generado una descripción.';
    estado.textContent = tiempoAgotado ? 'El servicio ha tardado demasiado. Vuelve a intentarlo.' :
      peticion.signal.aborted ? 'Consulta cancelada. La foto sigue disponible.' :
      error instanceof TypeError ? 'No se pudo conectar. Comprueba Internet, la URL del Worker y ALLOWED_ORIGIN.' : error.message;
  } finally { clearTimeout(timeout); peticion = null; bloquear(false); }
}
function cancelarAnalisis() {
  peticion?.abort();
}
function detenerVoz() {
  if (tieneVoz) window.speechSynthesis.cancel();
  parar.disabled = true;
  if (tieneVoz) estadoVoz.textContent = '';
}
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
window.addEventListener('pagehide', () => { detenerVoz(); peticion?.abort(); });
