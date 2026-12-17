/* Cotação rápida das páginas de cidade: monta a mensagem do WhatsApp */
document.querySelectorAll('[data-cotacao]').forEach(f => f.addEventListener('submit', e => {
  e.preventDefault();
  const bairro = f.bairro.value.trim();
  const texto = `Olá! Sou de ${f.dataset.cotacao} e quero calcular o frete e o valor. Produto: ${f.produto.value}.` + (bairro ? ` Bairro: ${bairro}.` : '');
  location.href = 'https://wa.me/5531972592933?text=' + encodeURIComponent(texto);
}));
