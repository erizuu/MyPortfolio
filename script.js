// script.js — Portfolio Interactivity & Navigation

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// ==============================
// 1. Project Metadata (Modal Details)
// ==============================
const PROJECT_DETAILS = {
  activ8: {
    title: 'Activ8 Website',
    category: 'Client Production • Official Company Website',
    role: 'Web Designer & Developer (Commissioned)',
    liveUrl: 'https://activ8-website.rinionaaron2.workers.dev/',
    liveLabel: 'Open Staging Site ↗',
    stagingNote: 'Currently live on Cloudflare Workers staging URL while awaiting final custom domain migration.',
    summary:
      'Redesigned and developed the official corporate website for Activ8, commissioned and officially adopted by the company to modernize their online presence.',
    highlights: [
      'Complete visual redesign with structured information hierarchy and responsive mobile-first layouts.',
      'Built for fast edge delivery and deployed on Cloudflare Workers.',
      'Commissioned and adopted as Activ8’s official web presence.'
    ],
    tags: ['Web Redesign', 'Frontend', 'Responsive UI', 'Cloudflare Workers']
  },
  optimum: {
    title: 'Optimum Networks Enterprises Website',
    category: 'Client Production • Enterprise Web Platform',
    role: 'Full-Stack Web Developer',
    liveUrl: 'https://optimum-website.optimum-website.workers.dev/',
    liveLabel: 'Open Staging Site ↗',
    stagingNote: 'Currently live on Cloudflare Workers staging URL while awaiting final custom domain migration.',
    summary:
      'Built and launched the new corporate web platform for Optimum Networks Enterprises—featuring a modern marketing frontend, an authenticated Admin CMS backed by Cloudflare D1, and an integrated FAQ chatbot.',
    highlights: [
      'Engineered with TypeScript, Vite, and Tailwind CSS for modular maintainability and speed.',
      'Architected serverless backend & database persistence using Cloudflare Pages, Workers, and D1.',
      'Implemented Admin CMS with authentication and an integrated FAQ chatbot for visitor support.'
    ],
    tags: ['TypeScript', 'Vite', 'Tailwind CSS', 'Cloudflare Pages', 'Cloudflare Workers', 'Cloudflare D1', 'Admin CMS', 'FAQ Chatbot']
  },
  tapsilugaw: {
    title: 'Tapsilugaw Website',
    category: 'Web Application',
    role: 'Full-Stack Developer',
    summary:
      'Restaurant website with full functionality, including digital menu display, online ordering workflows, an admin moderation system, and a responsive UI.',
    highlights: [
      'Interactive menu showcase and streamlined customer ordering flow.',
      'PHP-powered admin moderation and order management dashboard.',
      'Responsive layout tailored for desktop and mobile diners.'
    ],
    tags: ['HTML', 'CSS', 'PHP']
  },
  plvshare: {
    title: 'PLV-Share App',
    category: 'Mobile Application',
    role: 'Mobile & Backend Developer',
    summary:
      'An Android application designed to help students lend and borrow academic items safely and efficiently within their campus community.',
    highlights: [
      'Built with Dart for responsive cross-device Android usability.',
      'Real-time item listing, borrowing requests, and status updates powered by Firebase and Node.js.',
      'Focused on practical student-to-student resource sharing.'
    ],
    tags: ['Dart', 'Firebase', 'Nodejs']
  },
  singko: {
    title: 'Singko O Tres',
    category: 'Game / AI',
    role: 'Game Developer',
    summary:
      'A student-themed game where the player battles and overcomes failing and low grades as enemies to pass and complete the game.',
    highlights: [
      'Implemented enemy behaviors and progression mechanics in Java.',
      'Incorporated AI-driven enemy movement and challenge scaling.',
      'Designed around relatable student life humor and arcade gameplay.'
    ],
    tags: ['Java', 'AI']
  },
  valcitizen: {
    title: 'Valcitizen',
    category: 'Civic Web Platform',
    role: 'Full-Stack Web Developer',
    summary:
      'A civic survey platform for citizens of Valenzuela City to create and answer community surveys, helping local government units improve public services.',
    highlights: [
      'Dynamic survey creation and response submission interface.',
      'Structured MySQL persistence for organizing citizen feedback.',
      'Built to surface community needs clearly for service improvement.'
    ],
    tags: ['HTML', 'CSS', 'JavaScript', 'MySQL']
  }
};

// ==============================
// 2. Navbar Scroll State & Progress Bar
// ==============================
const navbar = document.getElementById('navbar');
const scrollProgress = document.getElementById('scrollProgress');

function updateScrollUI() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  if (navbar) {
    navbar.classList.toggle('scrolled', scrollTop > 16);
  }
  if (scrollProgress) {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
    scrollProgress.style.width = `${progress}%`;
  }
}

window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

// ==============================
// 3. Mobile Navigation Drawer
// ==============================
const menuBtn = document.getElementById('menuBtn');
const navLinks = document.getElementById('navLinks');
const navBackdrop = document.getElementById('navBackdrop');

function setMenuOpen(isOpen) {
  if (!menuBtn || !navLinks) return;
  navLinks.classList.toggle('active', isOpen);
  if (navBackdrop) navBackdrop.classList.toggle('active', isOpen);
  document.body.classList.toggle('menu-open', isOpen);
  menuBtn.setAttribute('aria-expanded', String(isOpen));
  menuBtn.textContent = isOpen ? '✕' : '☰';
}

if (menuBtn && navLinks) {
  menuBtn.addEventListener('click', () => {
    const nextState = !navLinks.classList.contains('active');
    setMenuOpen(nextState);
  });

  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => setMenuOpen(false));
  });

  if (navBackdrop) {
    navBackdrop.addEventListener('click', () => setMenuOpen(false));
  }
}

// ==============================
// 4. Scroll-Triggered Reveal Animations
// ==============================
const revealTargets = document.querySelectorAll(
  '.project-card, .about-box, .resume-card, .experience-card, .info-panel, .about-intro, .journey-section, .cta-banner'
);

if (revealTargets.length > 0) {
  if (prefersReducedMotion.matches || !('IntersectionObserver' in window)) {
    revealTargets.forEach(el => el.classList.add('reveal-show'));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-show');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );

    revealTargets.forEach((el, idx) => {
      el.classList.add('reveal-hidden');
      el.style.setProperty('--reveal-delay', `${(idx % 4) * 70}ms`);
      revealObserver.observe(el);
    });
  }
}

// ==============================
// 5. Card Spotlight & Subtle Hero Parallax
// ==============================
if (!prefersReducedMotion.matches) {
  document.querySelectorAll('.project-card').forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    });
  });

  const profileCard = document.querySelector('[data-parallax="profile"]');
  if (profileCard) {
    profileCard.addEventListener('mousemove', (e) => {
      const rect = profileCard.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      profileCard.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
    });

    profileCard.addEventListener('mouseleave', () => {
      profileCard.style.transform = '';
    });
  }
}

// ==============================
// 6. Project Category Filtering
// ==============================
const filterButtons = document.querySelectorAll('.filter-btn');
const projectCards = document.querySelectorAll('.project-card[data-category]');

if (filterButtons.length > 0 && projectCards.length > 0) {
  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      projectCards.forEach(card => {
        const matches = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('is-filtered-out', !matches);
        if (matches) {
          card.classList.add('reveal-show');
        }
      });
    });
  });
}

// ==============================
// 7. Interactive Project Modal & Certificate Lightbox
// ==============================
let modalOverlay = null;

function ensureModal() {
  if (modalOverlay) return modalOverlay;

  modalOverlay = document.createElement('div');
  modalOverlay.className = 'modal-overlay';
  modalOverlay.id = 'portfolioModal';
  modalOverlay.setAttribute('role', 'dialog');
  modalOverlay.setAttribute('aria-modal', 'true');
  modalOverlay.setAttribute('aria-labelledby', 'modalTitle');

  modalOverlay.innerHTML = `
    <div class="modal-dialog">
      <button type="button" class="modal-close" aria-label="Close modal">✕</button>
      <img class="modal-cover" id="modalCover" src="" alt="" />
      <div class="modal-body" id="modalBody">
        <div class="modal-meta-row" id="modalMeta"></div>
        <h3 id="modalTitle"></h3>
        <div id="modalStaging"></div>
        <p id="modalSummary"></p>
        <div id="modalHighlightsWrap">
          <div class="modal-highlights-title">Key Highlights</div>
          <ul class="modal-highlights" id="modalHighlights"></ul>
        </div>
        <div class="tags" id="modalTags"></div>
        <div class="modal-footer-actions" id="modalActions"></div>
      </div>
    </div>
  `;

  document.body.appendChild(modalOverlay);

  const closeBtn = modalOverlay.querySelector('.modal-close');
  closeBtn.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  return modalOverlay;
}

function closeModal() {
  if (!modalOverlay) return;
  modalOverlay.classList.remove('active');
  document.body.classList.remove('modal-open');
}

function openProjectModal(projectId, cardEl) {
  const data = PROJECT_DETAILS[projectId];
  if (!data) return;

  const modal = ensureModal();
  const imgEl = cardEl ? cardEl.querySelector('img') : null;
  const coverEl = modal.querySelector('#modalCover');
  const metaEl = modal.querySelector('#modalMeta');
  const titleEl = modal.querySelector('#modalTitle');
  const stagingEl = modal.querySelector('#modalStaging');
  const summaryEl = modal.querySelector('#modalSummary');
  const highlightsWrap = modal.querySelector('#modalHighlightsWrap');
  const highlightsEl = modal.querySelector('#modalHighlights');
  const tagsEl = modal.querySelector('#modalTags');
  const actionsEl = modal.querySelector('#modalActions');

  if (imgEl) {
    coverEl.src = imgEl.src;
    coverEl.alt = imgEl.alt || data.title;
    coverEl.style.display = 'block';
  } else {
    coverEl.style.display = 'none';
  }

  metaEl.innerHTML = `
    <span class="modal-pill">${data.category}</span>
    <span class="modal-role">Role: ${data.role}</span>
  `;

  titleEl.textContent = data.title;

  if (data.stagingNote) {
    stagingEl.innerHTML = `
      <div class="staging-note">
        <span class="dot" aria-hidden="true"></span>
        <span>${data.stagingNote}</span>
      </div>
    `;
  } else {
    stagingEl.innerHTML = '';
  }

  summaryEl.textContent = data.summary;

  highlightsWrap.style.display = 'block';
  highlightsEl.innerHTML = data.highlights
    .map(item => `<li>${item}</li>`)
    .join('');

  tagsEl.innerHTML = data.tags.map(tag => `<span>${tag}</span>`).join('');

  actionsEl.innerHTML = '';
  if (data.liveUrl) {
    const liveLink = document.createElement('a');
    liveLink.href = data.liveUrl;
    liveLink.target = '_blank';
    liveLink.rel = 'noopener noreferrer';
    liveLink.className = 'primary-btn';
    liveLink.textContent = data.liveLabel || 'Visit Live Staging ↗';
    actionsEl.appendChild(liveLink);
  }

  const closeAction = document.createElement('button');
  closeAction.type = 'button';
  closeAction.className = 'secondary-btn';
  closeAction.textContent = 'Close';
  closeAction.addEventListener('click', closeModal);
  actionsEl.appendChild(closeAction);

  modal.classList.add('active');
  document.body.classList.add('modal-open');
}

function openCertLightbox(src, title) {
  const modal = ensureModal();
  const coverEl = modal.querySelector('#modalCover');
  const metaEl = modal.querySelector('#modalMeta');
  const titleEl = modal.querySelector('#modalTitle');
  const stagingEl = modal.querySelector('#modalStaging');
  const summaryEl = modal.querySelector('#modalSummary');
  const highlightsWrap = modal.querySelector('#modalHighlightsWrap');
  const tagsEl = modal.querySelector('#modalTags');
  const actionsEl = modal.querySelector('#modalActions');

  coverEl.src = src;
  coverEl.alt = title;
  coverEl.style.display = 'block';

  metaEl.innerHTML = `<span class="modal-pill">Certificate</span>`;
  titleEl.textContent = title;
  stagingEl.innerHTML = '';
  summaryEl.textContent = 'Verified training certificate from Cisco Networking Academy.';
  highlightsWrap.style.display = 'none';
  tagsEl.innerHTML = '';

  actionsEl.innerHTML = '';
  const openTab = document.createElement('a');
  openTab.href = src;
  openTab.target = '_blank';
  openTab.rel = 'noopener noreferrer';
  openTab.className = 'primary-btn';
  openTab.textContent = 'Open Full Image ↗';
  actionsEl.appendChild(openTab);

  const closeAction = document.createElement('button');
  closeAction.type = 'button';
  closeAction.className = 'secondary-btn';
  closeAction.textContent = 'Close';
  closeAction.addEventListener('click', closeModal);
  actionsEl.appendChild(closeAction);

  modal.classList.add('active');
  document.body.classList.add('modal-open');
}

// Wire project detail triggers
document.querySelectorAll('[data-open-project]').forEach(btn => {
  btn.addEventListener('click', () => {
    const projectId = btn.dataset.openProject;
    const card = btn.closest('.project-card');
    openProjectModal(projectId, card);
  });
});

// Wire certificate lightbox
document.querySelectorAll('.cert-grid a[data-cert-title]').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const img = link.querySelector('img');
    openCertLightbox(img ? img.src : link.href, link.dataset.certTitle);
  });
});

// Global Escape key handler for drawer & modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    setMenuOpen(false);
    closeModal();
  }
});

// ==============================
// 8. Print Resume Helper
// ==============================
const printButton = document.getElementById('printResume');
if (printButton) {
  printButton.addEventListener('click', () => {
    window.print();
  });
}

// ==============================
// 9. Contact Form Handler
// ==============================
const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const formMessage = document.getElementById('formMessage');
    const submitBtn = contactForm.querySelector('.submit-btn');
    const formData = new FormData(contactForm);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';

    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        body: formData,
        headers: {
          Accept: 'application/json'
        }
      });

      if (response.ok) {
        formMessage.classList.remove('error');
        formMessage.classList.add('success');
        formMessage.textContent = "Your message has been sent successfully! I'll get back to you soon.";
        contactForm.reset();
      } else {
        formMessage.classList.remove('success');
        formMessage.classList.add('error');
        formMessage.textContent = 'Failed to send message. Please try again.';
      }
    } catch (error) {
      formMessage.classList.remove('success');
      formMessage.classList.add('error');
      formMessage.textContent = 'Network error. Please try again later.';
      console.error('Form error:', error);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Message';
    }
  });
}

// ==============================
// 10. AI Chatbot (PHP Backend + Smart Static Fallback)
// ==============================
const chatbotToggle = document.getElementById('chatbotToggle');
const chatbotContainer = document.getElementById('chatbotContainer');
const chatbotClose = document.getElementById('chatbotClose');
const chatbotInput = document.getElementById('chatbotInput');
const chatbotSend = document.getElementById('chatbotSend');
const chatbotMessages = document.getElementById('chatbotMessages');

function getStaticFallbackReply(query) {
  const q = query.toLowerCase();
  if (q.includes('activ8')) {
    return 'Rhizmon completed his Technical Intern (OJT) at Activ8 and also redesigned & developed the official Activ8 website (currently live on Cloudflare Workers staging while awaiting custom domain migration).';
  }
  if (q.includes('optimum')) {
    return 'Rhizmon built the corporate web platform for Optimum Networks Enterprises using TypeScript, Vite, Tailwind CSS, and Cloudflare (Pages, Workers, D1), including an admin CMS, authentication, and an integrated FAQ chatbot.';
  }
  if (q.includes('experience') || q.includes('ojt') || q.includes('resume') || q.includes('work')) {
    return 'Rhizmon worked as a Technical Intern (OJT) at Activ8 contributing to web development and deployment workflows, and also has experience as a Game Tester and full-stack developer.';
  }
  if (q.includes('skill') || q.includes('tech') || q.includes('stack')) {
    return 'Rhizmon works with HTML, CSS, JavaScript, TypeScript, Vite, Tailwind CSS, PHP, Python, Firebase, MySQL, and Cloudflare (Pages, Workers, D1).';
  }
  if (q.includes('project')) {
    return 'Featured projects include the Activ8 Website, Optimum Networks Enterprises Website, Tapsilugaw Website, PLV-Share App, Singko O Tres, and Valcitizen.';
  }
  if (q.includes('contact') || q.includes('email') || q.includes('hire')) {
    return 'You can reach Rhizmon via the Contacts page form or email rhizmonpoquiz@gmail.com.';
  }
  return "I'm Rhizmon's portfolio assistant! Ask me about his Activ8 OJT experience, client projects (Activ8 & Optimum Networks Enterprises), technical skills, or how to contact him.";
}

if (chatbotToggle && chatbotContainer && chatbotInput && chatbotSend && chatbotMessages) {
  let hasGreeted = false;

  chatbotToggle.addEventListener('click', () => {
    chatbotContainer.classList.toggle('active');
    if (chatbotContainer.classList.contains('active')) {
      if (!hasGreeted && chatbotMessages.children.length === 0) {
        addMessage("Hi! Ask me about Rhizmon's Activ8 OJT experience, client projects, or tech stack.", 'ai');
        hasGreeted = true;
      }
      chatbotInput.focus();
    }
  });

  chatbotClose.addEventListener('click', () => {
    chatbotContainer.classList.remove('active');
  });

  chatbotSend.addEventListener('click', sendMessage);
  chatbotInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
  });

  async function sendMessage() {
    const message = chatbotInput.value.trim();
    if (!message) return;

    addMessage(message, 'user');
    chatbotInput.value = '';
    chatbotSend.disabled = true;

    const typingEl = addMessage('...', 'ai');
    const isSubpage = window.location.pathname.includes('/Sections/');
    const endpoint = isSubpage ? '../backend/chatbot.php' : 'backend/chatbot.php';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        typingEl.textContent = getStaticFallbackReply(message);
      } else {
        const data = await res.json();
        if (data && data.success) {
          typingEl.textContent = data.message;
        } else {
          typingEl.textContent = getStaticFallbackReply(message);
        }
      }
    } catch {
      typingEl.textContent = getStaticFallbackReply(message);
    } finally {
      chatbotSend.disabled = false;
      chatbotInput.focus();
    }
  }

  function addMessage(text, sender) {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('chatbot-message', sender);

    const contentDiv = document.createElement('div');
    contentDiv.classList.add('chatbot-message-content');
    contentDiv.textContent = text;

    messageDiv.appendChild(contentDiv);
    chatbotMessages.appendChild(messageDiv);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

    return contentDiv;
  }
}
