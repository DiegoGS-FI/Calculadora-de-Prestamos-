// 1. Referencias a los elementos del HTML (conectamos JS con la pantalla)
const loanForm = document.getElementById('loan-form');
const resultsSection = document.getElementById('results-section');
const historySection = document.getElementById('history-section');
const scheduleBody = document.getElementById('schedule-body');
const savedLoansList = document.getElementById('saved-loans-list');

const btnCopy = document.getElementById('btn-copy');
const btnImage = document.getElementById('btn-image');

// Clave con la que guardaremos los datos en la memoria del navegador
const STORAGE_KEY = 'control_prestamos_v1';

// Variable para recordar qué préstamo está viendo actualmente la usuaria
let currentLoanData = null;

// 2. Función auxiliar para dar formato de dinero ($1,250.00)
function formatMoney(amount) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2
  }).format(amount);
}

// 3. Función principal: calcula el interés simple y dibuja la tabla
function renderLoanCalculation(loan) {
  currentLoanData = loan;

  const { clientName, principal, rate, months } = loan;
  const monthlyInterest = principal * (rate / 100);
  const finalTotal = principal + (monthlyInterest * months);

  // Llenamos los textos de la tarjeta superior
  document.getElementById('res-client-name').textContent = clientName;
  document.getElementById('res-rate-badge').textContent = `${rate}% mensual`;
  document.getElementById('res-principal').textContent = formatMoney(principal);
  document.getElementById('res-monthly-interest').textContent = formatMoney(monthlyInterest);
  document.getElementById('res-total-amount').textContent = formatMoney(finalTotal);

  // Limpiamos filas anteriores de la tabla
  scheduleBody.innerHTML = '';

  // Ciclo FOR: avanza mes por mes desde el 1 hasta el total de meses elegidos
  for (let month = 1; month <= months; month++) {
    const accumulatedTotal = principal + (monthlyInterest * month);

    const row = document.createElement('tr');

    const cellMonth = document.createElement('td');
    cellMonth.textContent = `Mes ${month}`;

    const cellInterest = document.createElement('td');
    cellInterest.textContent = `+${formatMoney(monthlyInterest)}`;

    const cellTotal = document.createElement('td');
    cellTotal.textContent = formatMoney(accumulatedTotal);

    row.appendChild(cellMonth);
    row.appendChild(cellInterest);
    row.appendChild(cellTotal);
    scheduleBody.appendChild(row);
  }

  // Quitamos la clase 'hidden' para que aparezca la tarjeta de resultados
  resultsSection.classList.remove('hidden');
}

// 4. Funciones de memoria persistente (localStorage)
function getSavedLoans() {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
}

function saveLoanToStorage(newLoan) {
  const loans = getSavedLoans();

  // Evitamos duplicados exactos si presiona calcular dos veces seguidas
  const filtered = loans.filter(
    (item) =>
      !(
        item.clientName.toLowerCase() === newLoan.clientName.toLowerCase() &&
        item.principal === newLoan.principal &&
        item.rate === newLoan.rate &&
        item.months === newLoan.months
      )
  );

  // Agregamos el préstamo más reciente al principio de la lista
  filtered.unshift(newLoan);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  renderSavedLoans();
}

function deleteLoanFromStorage(id) {
  const loans = getSavedLoans().filter((item) => item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(loans));
  renderSavedLoans();
}

function renderSavedLoans() {
  const loans = getSavedLoans();
  savedLoansList.innerHTML = '';

  if (loans.length === 0) {
    historySection.classList.add('hidden');
    return;
  }

  historySection.classList.remove('hidden');

  loans.forEach((loan) => {
    const li = document.createElement('li');
    li.className = 'saved-item';

    const infoDiv = document.createElement('div');
    infoDiv.className = 'saved-info';

    const title = document.createElement('strong');
    title.textContent = loan.clientName;

    const details = document.createElement('span');
    details.textContent = `${formatMoney(loan.principal)} al ${loan.rate}% • ${loan.months} meses`;

    infoDiv.appendChild(title);
    infoDiv.appendChild(details);

    // Al tocar un préstamo guardado, se vuelve a cargar en pantalla
    infoDiv.addEventListener('click', () => {
      document.getElementById('client-name').value = loan.clientName;
      document.getElementById('loan-amount').value = loan.principal;
      document.getElementById('interest-rate').value = loan.rate;
      document.getElementById('months-count').value = loan.months;
      renderLoanCalculation(loan);
      resultsSection.scrollIntoView({ behavior: 'smooth' });
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-delete';
    deleteBtn.textContent = 'Borrar';
    deleteBtn.addEventListener('click', () => deleteLoanFromStorage(loan.id));

    li.appendChild(infoDiv);
    li.appendChild(deleteBtn);
    savedLoansList.appendChild(li);
  });
}

// 5. Evento al enviar el formulario ("Calcular y Guardar")
loanForm.addEventListener('submit', (event) => {
  // Evita que la página se recargue al enviar el formulario
  event.preventDefault();

  const clientName = document.getElementById('client-name').value.trim();
  const principal = parseFloat(document.getElementById('loan-amount').value);
  const rate = parseFloat(document.getElementById('interest-rate').value);
  const months = parseInt(document.getElementById('months-count').value, 10);

  if (!clientName || isNaN(principal) || isNaN(rate) || isNaN(months)) {
    return;
  }

  const loanData = {
    id: Date.now(),
    clientName,
    principal,
    rate,
    months
  };

  renderLoanCalculation(loanData);
  saveLoanToStorage(loanData);
  resultsSection.scrollIntoView({ behavior: 'smooth' });
});

// 6. Botón: Copiar resumen en texto para WhatsApp
btnCopy.addEventListener('click', async () => {
  if (!currentLoanData) return;

  const { clientName, principal, rate, months } = currentLoanData;
  const monthlyInterest = principal * (rate / 100);

  let text = `*Resumen de Préstamo - ${clientName}*\n`;
  text += `• Cantidad inicial: ${formatMoney(principal)}\n`;
  text += `• Interés simple: ${rate}% mensual (${formatMoney(monthlyInterest)}/mes)\n\n`;
  text += `*Total mes a mes:*\n`;

  for (let month = 1; month <= months; month++) {
    const total = principal + (monthlyInterest * month);
    text += `• Mes ${month}: ${formatMoney(total)}\n`;
  }

  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    // Respaldo por si el navegador bloquea el portapapeles moderno
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);
  }

  const originalLabel = btnCopy.textContent;
  btnCopy.textContent = '¡Copiado!';
  setTimeout(() => {
    btnCopy.textContent = originalLabel;
  }, 2000);
});

// 7. Botón: Guardar tarjeta de resultados como imagen PNG
btnImage.addEventListener('click', async () => {
  if (!currentLoanData) return;

  const captureArea = document.getElementById('capture-area');
  const originalLabel = btnImage.textContent;
  btnImage.textContent = 'Generando...';
  btnImage.disabled = true;

  try {
    // scale: 2 duplica la nitidez para que se vea perfecto en celulares
    const canvas = await html2canvas(captureArea, {
      scale: 2,
      backgroundColor: '#ffffff'
    });

    const link = document.createElement('a');
    const safeName = currentLoanData.clientName
      .toLowerCase()
      .replace(/[^a-z0-9]/gi, '_');

    link.download = `prestamo_${safeName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (error) {
    alert('No se pudo generar la imagen en este navegador.');
  } finally {
    btnImage.textContent = originalLabel;
    btnImage.disabled = false;
  }
});

// 8. Al abrir la página, cargamos automáticamente los préstamos guardados
renderSavedLoans();