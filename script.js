const STORAGE_KEYS = {
  theme: 'nova-theme',
  accounts: 'nova-demo-accounts',
  session: 'nova-demo-session',
  news: 'nova-demo-news',
  profiles: 'nova-demo-profiles',
};

// This account and permission system is a client-side prototype intended for GitHub Pages. It is not suitable for storing sensitive information or providing secure authentication. A real authentication provider and database should be connected before using this system for production.

const appState = {
  currentView: 'home',
  news: [],
  accounts: [],
  profiles: {},
  currentUserId: null,
  selectedArticleId: null,
  newsFilters: {
    query: '',
    category: 'All',
  },
};

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const body = document.body;
const loader = document.getElementById('page-loader');
const progressBar = document.getElementById('scroll-progress-bar');
const backToTopButton = document.getElementById('back-to-top');
const mobileToggle = document.querySelector('.mobile-toggle');
const nav = document.querySelector('.site-nav');
const themeToggle = document.querySelector('.theme-toggle');
const headerLogoutButton = document.getElementById('header-logout');
const toastContainer = document.getElementById('toast-container');

const demoNewsSeed = [
  {
    id: 'news-001',
    title: 'Welcome Week is live',
    category: 'Update',
    date: '2026-08-22',
    description: 'Meet new members, join small group chats and explore the community in a relaxed way.',
    content: 'Welcome Week is now live across NOVA™ with guided introductions, open conversations and themed community spaces. Take time to meet new people, introduce yourself, and discover which parts of the community feel right for you.',
    image: '',
  },
  {
    id: 'news-002',
    title: 'Creative Night kickoff',
    category: 'Event',
    date: '2026-08-18',
    description: 'Bring your ideas, inspiration and energy to a fresh community gathering full of creativity.',
    content: 'The first Creative Night is all about sharing ideas, collaborating on new concepts and enjoying a relaxed social atmosphere. Whether you are showing a project or just looking for inspiration, there is a space for you here.',
    image: '',
  },
  {
    id: 'news-003',
    title: 'New community channels',
    category: 'Notice',
    date: '2026-08-12',
    description: 'Fresh spaces for collaboration, support and projects have been added for members.',
    content: 'Several new channels and spaces have been opened across the community to help people connect around shared interests. You can now find dedicated areas for projects, support and events in a more structured format.',
    image: '',
  },
];

function safeRead(key, fallback) {
  try {
    const item = window.localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch (error) {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

function showToast(message, type = 'info') {
  if (!toastContainer) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('show');
  });

  window.setTimeout(() => {
    toast.classList.remove('show');
    window.setTimeout(() => toast.remove(), 240);
  }, 2600);
}

function getCurrentUser() {
  return appState.accounts.find((account) => account.id === appState.currentUserId) || null;
}

function hasStaffAccess() {
  const role = getCurrentUser()?.role;
  return role === 'staff' || role === 'admin';
}

function isAdmin() {
  return getCurrentUser()?.role === 'admin';
}

function formatRole(role) {
  const labels = { member: 'Member', staff: 'Staff', admin: 'Admin' };
  return labels[role] || 'Member';
}

function getProfile(account) {
  if (!account) return null;
  return appState.profiles[account.id] || {
    displayName: account.displayName || account.username,
    profileImage: account.profileImage || '',
    bio: account.bio || 'Nova member ready to connect.',
    status: account.status || 'Available',
  };
}

function saveProfile(account, profile) {
  if (!account) return false;
  appState.profiles[account.id] = {
    displayName: profile.displayName,
    profileImage: profile.profileImage || '',
    bio: profile.bio || 'Nova member ready to connect.',
    status: profile.status || 'Available',
  };
  return safeWrite(STORAGE_KEYS.profiles, appState.profiles);
}

function saveSession(userId) {
  appState.currentUserId = userId;
  safeWrite(STORAGE_KEYS.session, userId);
}

async function hashPassword(value) {
  const encoder = new TextEncoder();
  const data = encoder.encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function ensureDemoData() {
  if (!safeRead(STORAGE_KEYS.news, null)) {
    safeWrite(STORAGE_KEYS.news, demoNewsSeed);
  }

  if (!safeRead(STORAGE_KEYS.accounts, null)) {
    safeWrite(STORAGE_KEYS.accounts, []);
  }

  if (!safeRead(STORAGE_KEYS.profiles, null)) {
    safeWrite(STORAGE_KEYS.profiles, {});
  }

  if (safeRead(STORAGE_KEYS.session, null)) {
    appState.currentUserId = safeRead(STORAGE_KEYS.session, null);
  }
}

function updateThemeButton(theme) {
  if (!themeToggle) return;
  const icon = themeToggle.querySelector('.theme-icon');
  if (!icon) return;
  const isDark = theme === 'dark';
  icon.textContent = isDark ? '☀' : '☾';
  themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  themeToggle.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
}

function applyTheme(theme) {
  const resolvedTheme = theme === 'light' ? 'light' : 'dark';
  body.setAttribute('data-theme', resolvedTheme);
  safeWrite(STORAGE_KEYS.theme, resolvedTheme);
  updateThemeButton(resolvedTheme);
}

function initializeTheme() {
  const storedTheme = safeRead(STORAGE_KEYS.theme, 'dark');
  applyTheme(storedTheme);
}

function initializeLoader() {
  if (!loader) return;

  if (prefersReducedMotion.matches) {
    loader.classList.add('is-hidden');
    return;
  }

  window.addEventListener('load', () => {
    window.setTimeout(() => {
      loader.classList.add('is-hidden');
    }, 500);
  });
}

function updateScrollProgress() {
  if (!progressBar) return;
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const total = document.documentElement.scrollHeight - window.innerHeight;
  const progress = total > 0 ? (scrollTop / total) * 100 : 0;
  progressBar.style.width = `${Math.min(100, Math.max(0, progress))}%`;

  if (backToTopButton) {
    backToTopButton.classList.toggle('is-visible', scrollTop > 460);
  }
}

function initializeScrollProgress() {
  updateScrollProgress();
  window.addEventListener('scroll', updateScrollProgress, { passive: true });

  if (backToTopButton) {
    backToTopButton.addEventListener('click', () => {
      const behavior = prefersReducedMotion.matches ? 'auto' : 'smooth';
      window.scrollTo({ top: 0, behavior });
    });
  }
}

function updateHeaderAuthState() {
  const currentUser = getCurrentUser();
  const createAccountLink = document.querySelector('.create-account-nav-link');
  const loginLink = document.querySelector('.login-nav-link');
  const accountLink = document.querySelector('.account-nav-link');
  const staffLink = document.querySelector('.staff-nav-link');
  const headerLogout = document.getElementById('header-logout');
  const headerUserBadge = document.getElementById('header-user-badge');
  const badgeAvatar = headerUserBadge?.querySelector('.user-badge-avatar');
  const badgeText = headerUserBadge?.querySelector('.user-badge-text');

  if (createAccountLink) createAccountLink.classList.toggle('hidden', Boolean(currentUser));
  if (loginLink) loginLink.classList.toggle('hidden', Boolean(currentUser));
  if (accountLink) accountLink.classList.toggle('hidden', !currentUser);
  if (staffLink) staffLink.classList.toggle('hidden', !hasStaffAccess());
  if (headerLogout) {
    headerLogout.classList.toggle('hidden', !currentUser);
    headerLogout.classList.toggle('visible', Boolean(currentUser));
  }
  if (headerUserBadge) {
    headerUserBadge.classList.toggle('hidden', !currentUser);
    headerUserBadge.classList.toggle('visible', Boolean(currentUser));
  }

  if (currentUser && badgeAvatar && badgeText) {
    const profile = getProfile(currentUser);
    const initials = (profile.displayName || currentUser.username || 'N').charAt(0).toUpperCase();
    const avatarMarkup = profile.profileImage
      ? `<img src="${profile.profileImage}" alt="${escapeHtml(profile.displayName || currentUser.username)} profile picture" />`
      : initials;
    badgeAvatar.innerHTML = avatarMarkup;
    badgeText.textContent = profile.displayName || currentUser.username;
  }

  if (accountLink) accountLink.textContent = 'Account';
}

function renderHome() {
  const homeContainer = document.getElementById('home-view');
  if (!homeContainer) return;

  const latestNews = [...appState.news].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
  const newsMarkup = latestNews.length
    ? latestNews.map((item) => `
        <article class="news-card">
          <div class="news-card-header">
            <span>${item.date}</span>
            <span class="category-tag">${item.category}</span>
          </div>
          <h3>${item.title}</h3>
          <p>${item.description}</p>
          <div class="news-actions">
            <button class="secondary-action" type="button" data-news-action="open" data-news-id="${item.id}">Read More</button>
          </div>
        </article>
      `).join('')
    : '<div class="empty-state"><p>No news yet. Add the first NOVA™ update in the News page.</p></div>';

  homeContainer.innerHTML = `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy reveal">
          <p class="eyebrow">✦ Welcome to NOVA™</p>
          <h1>Your Community.<br><span>Your Space.</span></h1>
          <p class="hero-text">NOVA™ is a modern community built around creativity, friendship, fun and bringing people together in a place that feels welcoming from day one.</p>
          <div class="hero-actions">
            <a class="button primary" href="#news" data-view="news">Explore NOVA</a>
            <a class="button secondary" href="#about" data-view="about">Learn More</a>
          </div>
          <ul class="hero-metrics" aria-label="Community highlights">
            <li><strong>Creative</strong><span>Ideas</span></li>
            <li><strong>Friendly</strong><span>People</span></li>
            <li><strong>Active</strong><span>Events</span></li>
          </ul>
        </div>
        <div class="hero-visual reveal">
          <div class="orb orb-one"></div>
          <div class="orb orb-two"></div>
          <div class="signal-card">
            <div class="signal-header"><span class="signal-dot"></span><span>Community Signal</span></div>
            <div class="signal-brand"><span class="brand-mark">NOVA</span><span class="brand-tm">™</span></div>
            <p>Built for people who want to create, connect and belong.</p>
            <div class="signal-status"><span class="status-light"></span><span>Online now</span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="section alt">
      <div class="container">
        <div class="section-heading">
          <span class="section-number">01</span>
          <h2>Recent News</h2>
        </div>
        <div class="news-grid">${newsMarkup}</div>
      </div>
    </section>
  `;

  attachNavigationHandlers();
}

function renderNews() {
  const newsContainer = document.getElementById('news-view');
  if (!newsContainer) return;

  const query = appState.newsFilters.query.trim().toLowerCase();
  const category = appState.newsFilters.category;
  const filteredNews = [...appState.news].filter((item) => {
    const matchesCategory = category === 'All' || item.category === category;
    const matchesQuery = !query || `${item.title} ${item.description} ${item.content}`.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  }).sort((a, b) => new Date(b.date) - new Date(a.date));

  const featured = filteredNews[0] || null;
  const cards = filteredNews.length
    ? filteredNews.map((item) => `
        <article class="news-card">
          <div class="news-card-header">
            <span>${item.date}</span>
            <span class="category-tag">${item.category}</span>
          </div>
          ${item.image ? `<img class="news-image" src="${item.image}" alt="${item.title}" />` : '<div class="news-image placeholder">NOVA</div>'}
          <h3>${item.title}</h3>
          <p>${item.description}</p>
          <div class="news-actions">
            <button class="secondary-action" type="button" data-news-action="open" data-news-id="${item.id}">Read More</button>
          </div>
        </article>
      `).join('')
    : '<div class="empty-state"><p>No news matches your search. Try a different keyword or create a new update.</p></div>';

  const categories = ['All', ...new Set(appState.news.map((item) => item.category))];
  const categoryOptions = categories.map((option) => `<option value="${option}" ${option === category ? 'selected' : ''}>${option}</option>`).join('');

  newsContainer.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-heading">
          <span class="section-number">02</span>
          <h2>News</h2>
        </div>

        <div class="news-toolbar">
          <div class="news-filter-wrap">
            <label class="label-text" for="news-search">Search</label>
            <input id="news-search" class="search-input" type="search" placeholder="Search news" value="${escapeHtml(appState.newsFilters.query)}" />
          </div>
          <div class="news-filter-wrap">
            <label class="label-text" for="news-category">Category</label>
            <select id="news-category" class="category-select">${categoryOptions}</select>
          </div>
        </div>

        ${featured ? `
          <article class="article-view">
            <div class="preview-meta">
              <span class="preview-tag">Featured</span>
              <span>${featured.date}</span>
            </div>
            <h3>${featured.title}</h3>
            <p class="account-status">${featured.category}</p>
            <p>${featured.description}</p>
            <div class="news-actions">
              <button class="primary-action" type="button" data-news-action="open" data-news-id="${featured.id}">Read Article</button>
            </div>
          </article>
        ` : ''}

        <div class="news-grid" style="margin-top: 2rem;">${cards}</div>

        <div class="management-panel" style="margin-top: 2rem;">
          <div class="panel-header">
            <h3>Local / Demo News Management</h3>
            <span class="account-status">GitHub Pages demo only</span>
          </div>
          <p class="account-hint">This content is stored in your browser using localStorage, so it works on GitHub Pages without a database.</p>

          <form id="news-form" class="news-form" novalidate>
            <input type="hidden" id="news-id" value="" />
            <div class="news-form-grid">
              <div class="field-group">
                <label class="label-text" for="news-title">Title</label>
                <input id="news-title" class="text-field" type="text" required />
              </div>
              <div class="field-group">
                <label class="label-text" for="news-category-input">Category</label>
                <input id="news-category-input" class="text-field" type="text" required placeholder="Update, Event, Notice" />
              </div>
              <div class="field-group">
                <label class="label-text" for="news-date">Date</label>
                <input id="news-date" class="text-field" type="date" required />
              </div>
              <div class="field-group">
                <label class="label-text" for="news-image">Optional image URL</label>
                <input id="news-image" class="text-field" type="url" placeholder="https://example.com/image.jpg" />
              </div>
            </div>
            <div class="field-group">
              <label class="label-text" for="news-description">Short description</label>
              <textarea id="news-description" class="textarea-field" required></textarea>
            </div>
            <div class="field-group">
              <label class="label-text" for="news-content">Full article content</label>
              <textarea id="news-content" class="textarea-field" required></textarea>
            </div>
            <div class="toolbar-buttons">
              <button type="submit" class="primary-action">Save News</button>
              <button type="button" class="secondary-action" id="reset-news-form">Clear Form</button>
            </div>
            <div id="news-form-message" class="error-message"></div>
          </form>

          <div class="management-panel" style="margin-top: 1.5rem;">
            <h4>Manage existing posts</h4>
            <div id="news-management-list">
              ${appState.news.length ? appState.news.map((item) => `
                <div class="account-card" style="margin-top: 1rem;">
                  <div class="news-card-header">
                    <span>${item.date}</span>
                    <span class="category-tag">${item.category}</span>
                  </div>
                  <h4>${item.title}</h4>
                  <p>${item.description}</p>
                  <div class="inline-actions">
                    <button type="button" class="secondary-action" data-news-action="edit" data-news-id="${item.id}">Edit</button>
                    <button type="button" class="ghost-action" data-news-action="delete" data-news-id="${item.id}">Delete</button>
                  </div>
                </div>
              `).join('') : '<div class="empty-state"><p>No demo content yet. Create your first announcement.</p></div>'}
            </div>
          </div>
        </div>
      </div>
    </section>
  `;

  const newsSearch = document.getElementById('news-search');
  const newsCategory = document.getElementById('news-category');
  const newsForm = document.getElementById('news-form');
  const resetButton = document.getElementById('reset-news-form');

  if (!hasStaffAccess()) {
    const managementPanel = newsContainer.querySelector('.management-panel');
    if (managementPanel) {
      managementPanel.innerHTML = '<div class="panel-header"><h3>News Management</h3><span class="account-status">Staff access required</span></div><p class="account-hint">Staff and admin prototype accounts can create, edit and delete local news posts from the Staff menu.</p>';
    }
  }

  if (newsSearch) {
    newsSearch.addEventListener('input', (event) => {
      appState.newsFilters.query = event.target.value;
      renderNews();
    });
  }

  if (newsCategory) {
    newsCategory.addEventListener('change', (event) => {
      appState.newsFilters.category = event.target.value;
      renderNews();
    });
  }

  if (newsForm) {
    newsForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const formMessage = document.getElementById('news-form-message');
      const title = document.getElementById('news-title').value.trim();
      const category = document.getElementById('news-category-input').value.trim();
      const date = document.getElementById('news-date').value;
      const description = document.getElementById('news-description').value.trim();
      const content = document.getElementById('news-content').value.trim();
      const image = document.getElementById('news-image').value.trim();
      const newsId = document.getElementById('news-id').value;

      if (!title || !category || !date || !description || !content) {
        formMessage.textContent = 'Please complete every required field before saving.';
        formMessage.classList.add('visible');
        formMessage.classList.remove('success-message');
        return;
      }

      const nextNews = {
        id: newsId || `news-${Date.now()}`,
        title,
        category,
        date,
        description,
        content,
        image,
      };

      if (newsId) {
        appState.news = appState.news.map((item) => (item.id === newsId ? nextNews : item));
      } else {
        appState.news.push(nextNews);
      }

      safeWrite(STORAGE_KEYS.news, appState.news);
      formMessage.textContent = newsId ? 'News updated successfully.' : 'News created successfully.';
      formMessage.classList.remove('error-message');
      formMessage.classList.add('visible');
      document.getElementById('news-form').reset();
      document.getElementById('news-id').value = '';
      renderHome();
      renderNews();
      showToast(newsId ? 'News updated.' : 'News created.', 'success');
    });
  }

  if (resetButton) {
    resetButton.addEventListener('click', () => {
      document.getElementById('news-form').reset();
      document.getElementById('news-id').value = '';
      const formMessage = document.getElementById('news-form-message');
      if (formMessage) {
        formMessage.classList.remove('visible');
      }
    });
  }

  attachNavigationHandlers();
  attachNewsActions();
}

function openNewsArticle(articleId) {
  const article = appState.news.find((item) => item.id === articleId);
  if (!article) return;
  appState.selectedArticleId = articleId;
  renderNewsArticleView(article);
  setView('news');
}

function renderNewsArticleView(article) {
  const newsContainer = document.getElementById('news-view');
  if (!newsContainer || !article) return;

  const content = `
    <section class="section">
      <div class="container">
        <div class="section-heading">
          <span class="section-number">02</span>
          <h2>${article.title}</h2>
        </div>
        <article class="article-view">
          <div class="preview-meta">
            <span class="preview-tag">${article.category}</span>
            <span>${article.date}</span>
          </div>
          ${article.image ? `<img class="news-image" src="${article.image}" alt="${article.title}" />` : '<div class="news-image placeholder">NOVA</div>'}
          <h3>${article.title}</h3>
          <p>${article.description}</p>
          <div class="article-content" style="margin-top: 1.2rem; white-space: pre-line;">${escapeHtml(article.content).replace(/\n/g, '<br>')}</div>
          <div class="news-actions">
            <button class="secondary-action" type="button" data-news-action="back-to-list">Back to news</button>
          </div>
        </article>
      </div>
    </section>
  `;

  newsContainer.innerHTML = content;
  attachNewsActions();
}

function setView(viewName) {
  appState.currentView = viewName;
  const viewNodes = document.querySelectorAll('.view');
  viewNodes.forEach((view) => {
    const isActive = view.dataset.view === viewName;
    view.classList.toggle('active', isActive);
  });

  const navLinks = document.querySelectorAll('[data-view]');
  navLinks.forEach((link) => {
    const isActive = link.dataset.view === viewName;
    link.classList.toggle('active', isActive);
  });

  const hash = `#${viewName}`;
  if (window.location.hash !== hash) {
    history.replaceState(null, '', hash);
  }
}

function attachNavigationHandlers() {
  const navAnchors = document.querySelectorAll('[data-view]');
  navAnchors.forEach((link) => {
    if (link.dataset.navigationBound === 'true') return;
    link.dataset.navigationBound = 'true';
    link.addEventListener('click', (event) => {
      const viewName = link.dataset.view;
      if (!viewName) return;
      event.preventDefault();
      setView(viewName);
      if (window.innerWidth <= 760 && nav) nav.classList.remove('is-open');
      if (viewName === 'account' && !getCurrentUser()) {
        window.setTimeout(() => document.getElementById('login-username')?.focus(), 0);
      }
    });
  });
}

function attachNewsActions() {
  document.querySelectorAll('[data-news-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.newsAction;
      const id = button.dataset.newsId;

      if (action === 'open') {
        openNewsArticle(id);
      }

      if (action === 'back-to-list') {
        renderNews();
        setView('news');
      }

      if (action === 'edit') {
        const item = appState.news.find((entry) => entry.id === id);
        if (!item) return;
        document.getElementById('news-id').value = item.id;
        document.getElementById('news-title').value = item.title;
        document.getElementById('news-category-input').value = item.category;
        document.getElementById('news-date').value = item.date;
        document.getElementById('news-description').value = item.description;
        document.getElementById('news-content').value = item.content;
        document.getElementById('news-image').value = item.image || '';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast('News item loaded into the editor.', 'info');
      }

      if (action === 'delete') {
        const shouldDelete = window.confirm('Delete this news item? This cannot be undone in this local demo system.');
        if (!shouldDelete) return;
        appState.news = appState.news.filter((entry) => entry.id !== id);
        safeWrite(STORAGE_KEYS.news, appState.news);
        renderHome();
        renderNews();
        showToast('News item deleted.', 'success');
      }
    });
  });
}

function renderCommunity() {
  const container = document.getElementById('community-view');
  if (!container) return;

  container.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-heading">
          <span class="section-number">03</span>
          <h2>Community</h2>
        </div>
        <div class="community-grid">
          <article class="community-card"><h3>Community</h3><p>Meet people, make friends and keep conversations warm, welcoming and genuine.</p></article>
          <article class="community-card"><h3>Events</h3><p>Join creative gatherings, active discussions, and collaborative moments with the wider group.</p></article>
          <article class="community-card"><h3>Projects</h3><p>Work together on ideas, hobbies and shared creative goals that bring people together.</p></article>
        </div>
      </div>
    </section>
  `;
}

function renderRules() {
  const container = document.getElementById('rules-view');
  if (!container) return;

  const rules = [
    ['Be respectful.', 'Treat everyone with kindness, patience and consideration in every interaction.'],
    ['Keep content appropriate.', 'Share content that fits the tone of a friendly and safe community atmosphere.'],
    ['No harassment or bullying.', 'Abusive behaviour, targeting and harmful conduct are not welcome in NOVA™.'],
    ['Don’t spam.', 'Keep conversations meaningful and avoid flooding the community with repetitive content.'],
    ['Follow staff instructions.', 'Respect moderation decisions and apply guidance from community staff when needed.'],
    ['Don’t intentionally cause disruption.', 'Do not interfere with the flow of the community or create chaos for others.'],
    ['Help keep NOVA™ welcoming.', 'Encourage others, support newcomers and help maintain a positive experience for all.'],
  ];

  container.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-heading">
          <span class="section-number">04</span>
          <h2>Community Rules</h2>
        </div>
        <div class="rules-grid">
          ${rules.map(([title, text], index) => `
            <article class="rule-card">
              <div class="meta-row">
                <span class="rule-index">0${index + 1}</span>
              </div>
              <h3>${title}</h3>
              <p>${text}</p>
            </article>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

function renderAbout() {
  const container = document.getElementById('about-view');
  if (!container) return;

  container.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-heading">
          <span class="section-number">05</span>
          <h2>About NOVA™</h2>
        </div>
        <div class="about-panel">
          <div>
            <p class="lead">NOVA™ is more than just a community. It is a space where people can share ideas, make friends and take part in experiences that feel exciting and memorable.</p>
          </div>
          <div>
            <p>We believe great communities are built by genuine connections. NOVA™ brings together creativity, support, collaboration and fun so everyone has room to participate, contribute and feel at home.</p>
          </div>
        </div>
      </div>
    </section>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function registerAccount(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const username = form.querySelector('#register-username').value.trim();
  const password = form.querySelector('#register-password').value;
  const confirmPassword = form.querySelector('#register-confirm').value;
  const displayName = form.querySelector('#register-display-name').value.trim();
  const message = form.parentElement.querySelector('.register-message');

  if (!username || !password || !confirmPassword || !displayName) {
    showMessage(message, 'Please complete all required fields.', 'error');
    return;
  }

  if (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    showMessage(message, 'Username must be at least 3 characters and contain letters, numbers, dots, dashes or underscores only.', 'error');
    return;
  }

  if (password.length < 6) {
    showMessage(message, 'Password must be at least 6 characters long.', 'error');
    return;
  }

  if (password !== confirmPassword) {
    showMessage(message, 'Passwords do not match.', 'error');
    return;
  }

  const exists = appState.accounts.some((account) => account.username.toLowerCase() === username.toLowerCase());
  if (exists) {
    showMessage(message, 'That username already exists in this local demo storage.', 'error');
    return;
  }

  const hashedPassword = await hashPassword(password);
  const newAccount = {
    id: `user-${Date.now()}`,
    username,
    displayName,
    createdAt: new Date().toISOString(),
    role: 'member',
    passwordHash: hashedPassword,
  };

  appState.accounts.push(newAccount);
  saveProfile(newAccount, {
    displayName,
    profileImage: '',
    bio: 'Nova member ready to connect.',
    status: 'Available',
  });
  safeWrite(STORAGE_KEYS.accounts, appState.accounts);
  saveSession(newAccount.id);
  form.reset();
  renderAccount();
  renderNav();
  showToast(`Welcome to NOVA™, @${newAccount.username}!`, 'success');
  setView('account');
}

async function loginAccount(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const username = form.querySelector('#login-username').value.trim();
  const password = form.querySelector('#login-password').value;
  const message = form.parentElement.querySelector('.login-message');

  if (!username || !password) {
    showMessage(message, 'Username and password are required.', 'error');
    return;
  }

  const account = appState.accounts.find((entry) => entry.username.toLowerCase() === username.toLowerCase());
  if (!account) {
    showMessage(message, 'Username or password is incorrect.', 'error');
    return;
  }

  const hashedPassword = await hashPassword(password);
  if (account.passwordHash !== hashedPassword) {
    showMessage(message, 'Username or password is incorrect.', 'error');
    return;
  }

  saveSession(account.id);
  renderAccount();
  renderNav();
  showToast(`Welcome back, @${account.username}!`, 'success');
  setView('account');
}

function showMessage(node, text, type = 'error') {
  if (!node) return;
  node.textContent = text;
  node.classList.remove('visible');
  void node.offsetWidth;
  node.classList.add('visible');
  node.classList.toggle('error-message', type === 'error');
  node.classList.toggle('success-message', type === 'success');
}

function logoutCurrentUser() {
  const user = getCurrentUser();
  if (!user) return;
  const confirmed = window.confirm('Log out of your NOVA™ demo account?');
  if (!confirmed) return;
  appState.currentUserId = null;
  safeWrite(STORAGE_KEYS.session, null);
  renderAccount();
  renderNav();
  showToast('You have logged out.', 'info');
  setView('home');
}

function renderAccount() {
  const container = document.getElementById('account-view');
  if (!container) return;

  const currentUser = getCurrentUser();
  if (!currentUser) {
    container.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="section-heading">
            <span class="section-number">06</span>
            <h2>Account</h2>
          </div>
          <div class="account-grid">
            <div class="account-card auth-panel">
              <div class="panel-header">
                <h3>Join NOVA™</h3>
                <span class="account-badge">Local demo</span>
              </div>
              <p class="account-status">Prototype only — no real backend or password storage.</p>
              <form class="account-form register-form" novalidate>
                <div class="field-group">
                  <label class="label-text" for="register-username">Username</label>
                  <input id="register-username" class="text-field" type="text" placeholder="nova_member" required />
                </div>
                <div class="field-group">
                  <label class="label-text" for="register-password">Password</label>
                  <input id="register-password" class="text-field" type="password" required />
                </div>
                <div class="field-group">
                  <label class="label-text" for="register-confirm">Confirm password</label>
                  <input id="register-confirm" class="text-field" type="password" required />
                </div>
                <div class="field-group">
                  <label class="label-text" for="register-display-name">Display name</label>
                  <input id="register-display-name" class="text-field" type="text" placeholder="Nova Star" required />
                </div>
                <button type="submit" class="primary-action">Create Account</button>
                <div class="register-message error-message"></div>
              </form>
            </div>

            <div class="account-card auth-panel">
              <div class="panel-header">
                <h3>Login</h3>
                <span class="account-badge">Browser prototype</span>
              </div>
              <p class="account-status">Credentials stay in this browser only; this is not real-world authentication.</p>
              <form class="account-form login-form" novalidate>
                <div class="field-group">
                  <label class="label-text" for="login-username">Username</label>
                  <input id="login-username" class="text-field" type="text" required />
                </div>
                <div class="field-group">
                  <label class="label-text" for="login-password">Password</label>
                  <input id="login-password" class="text-field" type="password" required />
                </div>
                <button type="submit" class="secondary-action">Login</button>
                <div class="login-message error-message"></div>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;

    const registerForm = document.querySelector('.register-form');
    const loginForm = document.querySelector('.login-form');
    if (registerForm) registerForm.addEventListener('submit', registerAccount);
    if (loginForm) loginForm.addEventListener('submit', loginAccount);
    updateHeaderAuthState();
    return;
  }

  const profile = getProfile(currentUser);
  const profileImage = profile.profileImage || '';
  const avatarMarkup = profileImage ? `<img src="${profileImage}" alt="${escapeHtml(profile.displayName)} profile picture" />` : `<span>${escapeHtml(profile.displayName.charAt(0).toUpperCase() || currentUser.username.charAt(0).toUpperCase())}</span>`;

  container.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-heading">
          <span class="section-number">06</span>
          <h2>My Account</h2>
        </div>

        <div class="account-panel">
          <div class="profile-summary">
            <div class="profile-avatar">${avatarMarkup}</div>
            <div class="profile-meta">
              <h3>${escapeHtml(profile.displayName)}</h3>
              <p>@${escapeHtml(currentUser.username)}</p>
              <p class="account-status">Joined ${new Date(currentUser.createdAt).toLocaleDateString()}</p>
              <p class="member-chip">${formatRole(currentUser.role)} · ${escapeHtml(profile.status || 'Available')}</p>
            </div>
          </div>

          <div class="account-actions">
            <button type="button" class="primary-action" data-account-action="edit-profile">Edit Profile</button>
            <button type="button" class="secondary-action" data-account-action="update-status">Update Status</button>
            <button type="button" class="secondary-action" data-account-action="preview-profile">Preview Profile</button>
            <button type="button" class="ghost-action" data-account-action="logout">Logout</button>
          </div>

          <div class="account-card" id="profile-edit-panel">
            <div class="panel-header">
              <h3>Edit Profile</h3>
              <span class="account-badge">Local profile</span>
            </div>
            <form class="profile-form" id="profile-form" novalidate>
              <div class="field-group">
                <label class="label-text" for="profile-display-name">Display name</label>
                <input id="profile-display-name" class="text-field" type="text" value="${escapeHtml(profile.displayName)}" required />
              </div>

              <div class="field-group">
                <label class="label-text" for="profile-status">Status <span id="status-count">${(profile.status || '').length}/80</span></label>
                <input id="profile-status" class="text-field" type="text" maxlength="80" value="${escapeHtml(profile.status || 'Available')}" />
              </div>

              <div class="field-group">
                <label class="label-text" for="profile-image-file">Profile picture</label>
                <input id="profile-image-file" class="file-input" type="file" accept="image/*" />
              </div>

              <div class="profile-preview-box">
                <div class="preview-profile" id="profile-preview-box-inner">
                  <div class="profile-avatar">${avatarMarkup}</div>
                  <div>
                    <strong>${escapeHtml(profile.displayName)}</strong>
                    <p>@${escapeHtml(currentUser.username)}</p>
                  </div>
                </div>
              </div>

              <div class="toolbar-buttons">
                <button type="submit" class="primary-action">Save Profile</button>
                <button type="button" class="secondary-action" id="reset-profile-form">Reset</button>
              </div>
              <div id="profile-message" class="error-message"></div>
            </form>
          </div>
        </div>
      </div>
    </section>
  `;

  const profileForm = document.getElementById('profile-form');
  const profileImageInput = document.getElementById('profile-image-file');
  const profileMessage = document.getElementById('profile-message');
  const displayNameInput = document.getElementById('profile-display-name');
  const statusInput = document.getElementById('profile-status');
  let pendingProfileImage = profile.profileImage || '';

  statusInput?.addEventListener('input', () => {
    const counter = document.getElementById('status-count');
    if (counter) counter.textContent = `${statusInput.value.length}/80`;
  });

  if (profileImageInput) {
    profileImageInput.addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showMessage(profileMessage, 'Please choose a valid image file.', 'error');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showMessage(profileMessage, 'Please choose an image smaller than 2MB.', 'error');
        return;
      }

      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        pendingProfileImage = loadEvent.target.result;
        const previewBox = document.getElementById('profile-preview-box-inner');
        if (previewBox) {
          previewBox.innerHTML = `
            <div class="profile-avatar"><img src="${escapeHtml(pendingProfileImage)}" alt="Selected preview" /></div>
            <div>
              <strong>${escapeHtml(displayNameInput.value || profile.displayName)}</strong>
              <p>@${escapeHtml(currentUser.username)}</p>
            </div>
          `;
        }
      };
      reader.readAsDataURL(file);
    });
  }

  if (profileForm) {
    profileForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const current = getCurrentUser();
      if (!current) return;

      const enteredName = displayNameInput.value.trim();
      if (!enteredName) {
        showMessage(profileMessage, 'Display name is required.', 'error');
        return;
      }

      saveProfile(current, {
        ...profile,
        displayName: enteredName,
        profileImage: pendingProfileImage,
        status: statusInput.value.trim() || 'Available',
      });
      renderAccount();
      renderNav();
      showToast('Profile saved.', 'success');
    });
  }

  document.getElementById('reset-profile-form')?.addEventListener('click', () => {
    renderAccount();
  });

  document.querySelectorAll('[data-account-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.accountAction;
      if (action === 'logout') logoutCurrentUser();
      if (action === 'edit-profile') {
        document.getElementById('profile-edit-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (action === 'update-status') {
        document.getElementById('profile-status')?.focus();
      }
      if (action === 'preview-profile') {
        showProfilePreview();
      }
    });
  });

  renderNav();
}

function showProfilePreview() {
  const currentUser = getCurrentUser();
  if (!currentUser) return;
  const profile = getProfile(currentUser);

  const modal = document.getElementById('profile-preview-modal') || document.createElement('div');
  modal.id = 'profile-preview-modal';
  modal.className = 'preview-modal visible';
  modal.innerHTML = `
    <div class="preview-card">
      <div class="panel-header">
        <h3>Public Preview</h3>
        <button type="button" class="close-modal" data-close-preview>Close</button>
      </div>
      <div class="preview-profile">
        <div class="profile-avatar">
          ${profile.profileImage ? `<img src="${escapeHtml(profile.profileImage)}" alt="${escapeHtml(profile.displayName)} avatar" />` : `<span>${escapeHtml(profile.displayName.charAt(0).toUpperCase() || currentUser.username.charAt(0).toUpperCase())}</span>`}
        </div>
        <div>
          <h4>${escapeHtml(profile.displayName)}</h4>
          <p>@${escapeHtml(currentUser.username)}</p>
        </div>
        <div class="preview-meta">
          <span class="preview-tag">Joined ${new Date(currentUser.createdAt).toLocaleDateString()}</span>
        </div>
          <p>${escapeHtml(profile.status || 'Available')}</p>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal || event.target.closest('[data-close-preview]')) {
      modal.remove();
    }
  });
}

function renderStaff() {
  const container = document.getElementById('staff-view');
  if (!container) return;

  const currentUser = getCurrentUser();
  if (!currentUser || !hasStaffAccess()) {
    container.innerHTML = `
      <section class="section"><div class="container"><div class="access-denied alert-box">
        <span class="eyebrow">Restricted area</span><h2>Access Denied</h2>
        <p>Staff permissions are required to open this dashboard. This local prototype does not grant access to regular members.</p>
        <a class="button primary" href="#home" data-view="home">Return Home</a>
      </div></div></section>`;
    attachNavigationHandlers();
    return;
  }

  const profile = getProfile(currentUser);
  const memberRows = isAdmin() ? appState.accounts.map((account) => {
    const memberProfile = getProfile(account);
    return `<div class="member-row"><div><strong>${escapeHtml(account.username)}</strong><span>${escapeHtml(memberProfile.displayName)}</span></div><span class="member-chip">${escapeHtml(account.role || 'member')}</span><span>${escapeHtml(memberProfile.status || 'Available')}</span><span>${new Date(account.createdAt).toLocaleDateString()}</span><select class="role-select" data-role-user="${account.id}" aria-label="Change role for ${escapeHtml(account.username)}"><option value="member" ${account.role === 'member' || !account.role ? 'selected' : ''}>member</option><option value="staff" ${account.role === 'staff' ? 'selected' : ''}>staff</option><option value="admin" ${account.role === 'admin' ? 'selected' : ''}>admin</option></select></div>`;
  }).join('') : '<p class="account-hint">Admin-only member management is hidden for staff accounts.</p>';

  container.innerHTML = `
    <section class="section"><div class="container">
      <div class="section-heading"><span class="section-number">08</span><h2>Staff Dashboard</h2></div>
      <div class="staff-hero account-panel"><div><p class="eyebrow">Prototype operations</p><h3>Welcome, ${escapeHtml(profile.displayName)}</h3><p class="account-status">Role: ${formatRole(currentUser.role)} · ${appState.news.length} news posts · ${appState.accounts.length} local accounts</p></div><div class="profile-avatar">${profile.profileImage ? `<img src="${escapeHtml(profile.profileImage)}" alt="${escapeHtml(profile.displayName)} profile picture" />` : `<span>${escapeHtml(profile.displayName.charAt(0).toUpperCase())}</span>`}</div></div>
      <div class="manage-grid" style="margin-top: 1.5rem;"><div class="management-panel"><div class="panel-header"><h3>Quick actions</h3><span class="account-badge">${escapeHtml(currentUser.role)}</span></div><p class="account-hint">Manage local content from the browser. Changes are visible only in this browser profile.</p><div class="toolbar-buttons"><a class="primary-action" href="#news" data-view="news">Manage News</a><a class="secondary-action" href="#community" data-view="community">View Community</a></div></div><div class="management-panel"><div class="panel-header"><h3>Activity</h3><span class="account-status">Local only</span></div><p class="account-hint">News posts: ${appState.news.length}</p><p class="account-hint">Prototype members: ${appState.accounts.length}</p><p class="account-hint">Current session: active</p></div></div>
      <div class="management-panel" style="margin-top: 1.5rem;"><div class="panel-header"><h3>Member management</h3><span class="account-status">Admin only</span></div><div class="member-table">${memberRows}</div></div>
    </div></section>`;

  container.querySelectorAll('[data-role-user]').forEach((select) => {
    select.addEventListener('change', () => {
      if (!isAdmin()) return;
      const account = appState.accounts.find((entry) => entry.id === select.dataset.roleUser);
      if (!account || account.id === currentUser.id) return;
      account.role = select.value;
      safeWrite(STORAGE_KEYS.accounts, appState.accounts);
      renderStaff();
      renderNav();
      showToast('Member role updated.', 'success');
    });
  });
  attachNavigationHandlers();
}

function renderNav() {
  const currentUser = getCurrentUser();
  const accountText = currentUser ? `@${currentUser.username}` : 'Account';
  const accountLink = document.querySelector('.account-nav-link');
  if (accountLink) {
    accountLink.textContent = currentUser ? `My Account` : accountText;
  }

  updateHeaderAuthState();
  const staffLink = document.querySelector('.staff-nav-link');
  if (staffLink) staffLink.classList.toggle('hidden', !hasStaffAccess());
}

const headerUserBadge = document.getElementById('header-user-badge');
if (headerUserBadge) {
  headerUserBadge.addEventListener('click', () => {
    if (getCurrentUser()) {
      setView('account');
    }
  });
}

function routeHashChanged() {
  const hash = window.location.hash || '#home';
  const normalized = hash.replace('#', '') || 'home';
  if (['home', 'news', 'community', 'rules', 'about', 'account', 'staff'].includes(normalized)) {
    setView(normalized);
  } else {
    setView('home');
  }
}

function initializeApp() {
  ensureDemoData();
  appState.accounts = safeRead(STORAGE_KEYS.accounts, []);
  appState.profiles = safeRead(STORAGE_KEYS.profiles, {});
  appState.news = safeRead(STORAGE_KEYS.news, demoNewsSeed);
  appState.currentUserId = safeRead(STORAGE_KEYS.session, null);

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const currentTheme = body.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
      applyTheme(nextTheme);
      showToast(nextTheme === 'dark' ? 'Dark mode enabled.' : 'Light mode enabled.', 'info');
    });
  }

  if (mobileToggle && nav) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('is-open');
      mobileToggle.setAttribute('aria-expanded', String(isOpen));
    });

    const navLinks = nav.querySelectorAll('a[data-view]');
    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        nav.classList.remove('is-open');
        mobileToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  if (headerLogoutButton) {
    headerLogoutButton.addEventListener('click', logoutCurrentUser);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav && nav.classList.contains('is-open')) {
      nav.classList.remove('is-open');
      if (mobileToggle) mobileToggle.setAttribute('aria-expanded', 'false');
    }
  });

  window.addEventListener('hashchange', routeHashChanged);
  routeHashChanged();
  renderHome();
  renderNews();
  renderCommunity();
  renderRules();
  renderAbout();
  renderAccount();
  renderStaff();
  renderNav();
}

initializeTheme();
initializeLoader();
initializeScrollProgress();
initializeApp();
