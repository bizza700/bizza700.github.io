const newsletterForm = document.getElementById('newsletter-form');

if (newsletterForm) {

  newsletterForm.addEventListener('submit', async function (e) {

    e.preventDefault();

    const emailInput = document.getElementById('newsletter-email');
    const submitButton = newsletterForm.querySelector('button[type="submit"]');
    const popup = document.getElementById('subscribe-popup');

    const email = emailInput.value.trim();

    if (!email || submitButton.disabled) return;

    const originalText = submitButton.textContent;

    submitButton.disabled = true;
    submitButton.textContent = 'Subscribing...';

    try {

      const response = await fetch(
        'https://newsletter-form-handler.onrender.com/subscribe',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email })
        }
      );

      if (!response.ok) {
        throw new Error(`Subscription failed: ${response.status}`);
      }

      popup.textContent = 'Thank you for subscribing!';
      popup.style.display = 'block';

      newsletterForm.reset();

      setTimeout(() => {
        popup.style.display = 'none';
      }, 4000);

    } catch (error) {

      alert('Unable to complete your subscription. Please try again later.');
      console.error('Newsletter subscription error:', error);

    } finally {

      submitButton.disabled = false;
      submitButton.textContent = originalText;

    }

  });

}