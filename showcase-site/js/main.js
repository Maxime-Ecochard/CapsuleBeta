document.addEventListener('DOMContentLoaded', () => {
    // Reveal animations on scroll
    const observerOptions = {
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Apply reveal to cards and sections
    const revealElements = document.querySelectorAll('.feature-card, .privacy, h2');
    revealElements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'all 0.8s ease-out';
        observer.observe(el);
    });

    // Logo hover effect
    const logo = document.querySelector('.logo');
    logo.addEventListener('mouseenter', () => {
        logo.querySelector('svg').style.transform = 'scale(1.1) rotate(5deg)';
    });
    logo.addEventListener('mouseleave', () => {
        logo.querySelector('svg').style.transform = 'scale(1) rotate(0)';
    });

    // Dynamic Header Background
    window.addEventListener('scroll', () => {
        const header = document.querySelector('header');
        if (window.scrollY > 50) {
            header.style.padding = '1rem 2rem';
            header.style.background = 'rgba(255, 255, 255, 0.9)';
        } else {
            header.style.padding = '1.5rem 2rem';
            header.style.background = 'rgba(255, 255, 255, 0.7)';
        }
    });
});
