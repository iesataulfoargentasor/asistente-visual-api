// Mejora progresiva: el HTML conserva el código legible aunque JavaScript no cargue.
// Prism solo cambia su presentación; el texto copiado se guarda antes de resaltarlo.
document.querySelectorAll('pre > code').forEach((code, indice) => {
  const original = code.textContent;
  const pre = code.parentElement;
  const grupo = document.createElement('div');
  grupo.className = 'bloque-codigo';
  pre.before(grupo);
  const barra = document.createElement('div');
  barra.className = 'barra-codigo';
  const etiqueta = document.createElement('span');
  etiqueta.textContent = code.classList.contains('language-javascript') ? 'JavaScript' : 'Esquema';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = 'Copiar código';
  boton.setAttribute('aria-label', `Copiar código del bloque ${indice + 1}`);
  const aviso = document.createElement('span');
  aviso.className = 'estado-copia';
  aviso.setAttribute('role', 'status');
  aviso.setAttribute('aria-live', 'polite');
  barra.append(etiqueta, boton, aviso);
  grupo.append(barra, pre);
  boton.addEventListener('click', async () => {
    boton.disabled = true;
    aviso.textContent = '';
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Portapapeles no disponible');
      await navigator.clipboard.writeText(original);
      aviso.textContent = 'Código copiado.';
    } catch {
      // Si el navegador deniega el permiso, seleccionamos el bloque para copiarlo a mano.
      const seleccion = window.getSelection();
      const rango = document.createRange();
      rango.selectNodeContents(code);
      seleccion.removeAllRanges();
      seleccion.addRange(rango);
      pre.focus();
      aviso.textContent = 'No se pudo copiar automáticamente. Código seleccionado: usa Copiar en el menú o Ctrl+C / Cmd+C.';
    } finally {
      boton.disabled = false;
    }
  });
  if (window.Prism && code.classList.contains('language-javascript')) {
    Prism.highlightElement(code);
  }
});
