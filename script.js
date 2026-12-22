/* ==========================================================================
   Arduino — Wikipedia Interactive Script
   Search & highlight, TOC scrollspy, Appearance controls, Sortable table,
   Interactive Uno R3 Pinout Inspector, LED Blink simulator, Reference popovers,
   Lightbox, Edit/History/Talk modals, Keyboard shortcuts
   ========================================================================== */

(() => {
  'use strict';

  /* ---------- Utilities ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  let toastTimer = null;
  function showToast(message) {
    const el = $('#wiki-toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ---------- 1. Appearance Settings (persisted in localStorage) ---------- */
  const STORAGE_KEY = 'wiki_arduino_prefs';
  const defaultPrefs = { textSize: 'standard', width: 'standard', theme: 'auto' };

  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...defaultPrefs, ...saved };
    } catch {
      return { ...defaultPrefs };
    }
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* ignore storage errors */
    }
  }

  const mediaDark = window.matchMedia('(prefers-color-scheme: dark)');

  function applyPrefs(prefs) {
    const root = document.documentElement;
    root.setAttribute('data-text-size', prefs.textSize);
    root.setAttribute('data-width', prefs.width);
    const resolvedTheme =
      prefs.theme === 'auto' ? (mediaDark.matches ? 'dark' : 'light') : prefs.theme;
    root.setAttribute('data-theme', resolvedTheme);

    // Sync radio buttons
    const ts = $(`input[name="text-size"][value="${prefs.textSize}"]`);
    if (ts) ts.checked = true;
    const wd = $(`input[name="page-width"][value="${prefs.width}"]`);
    if (wd) wd.checked = true;
    const th = $(`input[name="color-theme"][value="${prefs.theme}"]`);
    if (th) th.checked = true;
  }

  const currentPrefs = loadPrefs();
  applyPrefs(currentPrefs);

  mediaDark.addEventListener('change', () => {
    if (currentPrefs.theme === 'auto') applyPrefs(currentPrefs);
  });

  $$('input[name="text-size"]').forEach((input) => {
    input.addEventListener('change', () => {
      currentPrefs.textSize = input.value;
      applyPrefs(currentPrefs);
      savePrefs(currentPrefs);
    });
  });

  $$('input[name="page-width"]').forEach((input) => {
    input.addEventListener('change', () => {
      currentPrefs.width = input.value;
      applyPrefs(currentPrefs);
      savePrefs(currentPrefs);
    });
  });

  $$('input[name="color-theme"]').forEach((input) => {
    input.addEventListener('change', () => {
      currentPrefs.theme = input.value;
      applyPrefs(currentPrefs);
      savePrefs(currentPrefs);
    });
  });

  /* ---------- 2. Sidebar Hide/Show & Mobile Drawers ---------- */
  const pageShell = $('#page-shell');
  const tocSidebar = $('#toc-sidebar');
  const appearanceSidebar = $('#appearance-sidebar');
  const drawerBackdrop = $('#drawer-backdrop');

  function closeDrawers() {
    tocSidebar?.classList.remove('drawer-open');
    appearanceSidebar?.classList.remove('drawer-open');
    drawerBackdrop?.classList.remove('open');
  }

  $('#toc-hide-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 900) {
      closeDrawers();
    } else {
      pageShell?.classList.add('toc-hidden');
    }
  });

  $('#toc-restore-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 900) {
      tocSidebar?.classList.add('drawer-open');
      drawerBackdrop?.classList.add('open');
    } else {
      pageShell?.classList.remove('toc-hidden');
    }
  });

  $('#menu-toggle-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 900) {
      const opening = !tocSidebar?.classList.contains('drawer-open');
      closeDrawers();
      if (opening) {
        tocSidebar?.classList.add('drawer-open');
        drawerBackdrop?.classList.add('open');
      }
    } else {
      pageShell?.classList.toggle('toc-hidden');
    }
  });

  $('#appearance-hide-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 1180) {
      closeDrawers();
    } else {
      pageShell?.classList.add('appearance-hidden');
    }
  });

  $('#appearance-mobile-btn')?.addEventListener('click', () => {
    const opening = !appearanceSidebar?.classList.contains('drawer-open');
    closeDrawers();
    if (opening) {
      appearanceSidebar?.classList.add('drawer-open');
      drawerBackdrop?.classList.add('open');
    }
  });

  drawerBackdrop?.addEventListener('click', closeDrawers);

  /* Close mobile TOC drawer on link click */
  $$('.toc-link').forEach((link) => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 900) closeDrawers();
    });
  });

  /* ---------- 3. Reading Progress, Back-to-Top & TOC Scrollspy ---------- */
  const progressBar = $('#reading-progress');
  const backToTopBtn = $('#back-to-top');
  const tocLinks = $$('.toc-link');
  const trackedSections = tocLinks
    .map((link) => {
      const id = link.getAttribute('href')?.slice(1);
      if (!id || id === 'top') return null;
      const el = document.getElementById(id);
      return el ? { id, el, link } : null;
    })
    .filter(Boolean);

  function updateScrollUI() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    if (progressBar) progressBar.style.width = `${pct}%`;

    if (backToTopBtn) {
      backToTopBtn.classList.toggle('visible', scrollTop > 420);
    }

    // Scrollspy
    let activeId = 'top';
    const offset = 120;
    for (const item of trackedSections) {
      const rect = item.el.getBoundingClientRect();
      if (rect.top <= offset) {
        activeId = item.id;
      }
    }
    tocLinks.forEach((lnk) => {
      const target = lnk.getAttribute('href')?.slice(1);
      lnk.classList.toggle('active', target === activeId);
    });
  }

  let scrollTicking = false;
  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      window.requestAnimationFrame(() => {
        updateScrollUI();
        scrollTicking = false;
      });
      scrollTicking = true;
    }
  });
  updateScrollUI();

  backToTopBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- 4. Collapsible Sections ---------- */
  $$('.section-collapse-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const section = btn.closest('.wiki-section');
      if (!section) return;
      const isCollapsed = section.classList.toggle('collapsed');
      btn.setAttribute('aria-expanded', String(!isCollapsed));
      const label = $('.collapse-label', btn);
      if (label) label.textContent = isCollapsed ? 'Expand' : 'Collapse';
    });
  });

  /* ---------- 5. Tools Dropdown Menu ---------- */
  const toolsBtn = $('#tools-btn');
  const toolsMenu = $('#tools-menu');

  toolsBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = toolsMenu?.classList.toggle('open');
    toolsBtn.setAttribute('aria-expanded', String(Boolean(isOpen)));
  });

  document.addEventListener('click', (e) => {
    if (!toolsMenu?.contains(e.target) && e.target !== toolsBtn) {
      toolsMenu?.classList.remove('open');
      toolsBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  $('#tool-print')?.addEventListener('click', () => {
    toolsMenu?.classList.remove('open');
    window.print();
  });

  $('#tool-copy-link')?.addEventListener('click', async () => {
    toolsMenu?.classList.remove('open');
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Article link copied to clipboard.');
    } catch {
      showToast('Could not copy link automatically.');
    }
  });

  $('#tool-toggle-appearance')?.addEventListener('click', () => {
    toolsMenu?.classList.remove('open');
    if (window.innerWidth <= 1180) {
      appearanceSidebar?.classList.add('drawer-open');
      drawerBackdrop?.classList.add('open');
    } else {
      pageShell?.classList.toggle('appearance-hidden');
    }
  });

  $('#tool-expand-all')?.addEventListener('click', () => {
    toolsMenu?.classList.remove('open');
    $$('.wiki-section.collapsed').forEach((sec) => {
      sec.classList.remove('collapsed');
      const btn = $('.section-collapse-btn', sec);
      if (btn) {
        btn.setAttribute('aria-expanded', 'true');
        const label = $('.collapse-label', btn);
        if (label) label.textContent = 'Collapse';
      }
    });
    showToast('All sections expanded.');
  });

  // Populate live word count in Appearance box & Tools menu
  const bodyEl = $('#wiki-body');
  if (bodyEl) {
    const words = bodyEl.innerText.trim().split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.round(words / 220));
    const statEl = $('#article-word-count');
    if (statEl) statEl.textContent = `~${words.toLocaleString()} words · ${readMin} min read`;
    const menuStatEl = $('#tool-word-count');
    if (menuStatEl) menuStatEl.textContent = `${words.toLocaleString()} words`;
  }

  /* ---------- 6. Live In-Article Search & Highlight ---------- */
  const searchForm = $('#search-form');
  const searchInput = $('#search-input');
  const searchClear = $('#search-clear-btn');
  const searchDropdown = $('#search-dropdown');
  const searchResultsList = $('#search-results-list');
  const searchCountEl = $('#search-match-count');
  const searchPrevBtn = $('#search-prev-btn');
  const searchNextBtn = $('#search-next-btn');

  let matchElements = [];
  let activeMatchIndex = -1;

  function clearHighlights() {
    $$('mark.search-match', bodyEl).forEach((mark) => {
      const parent = mark.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(mark.textContent), mark);
      parent.normalize();
    });
    matchElements = [];
    activeMatchIndex = -1;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightMatches(query) {
    clearHighlights();
    if (!query || query.length < 2 || !bodyEl) return;

    const regex = new RegExp(escapeRegExp(query), 'gi');
    const walker = document.createTreeWalker(bodyEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parentTag = node.parentElement?.tagName;
        if (['SCRIPT', 'STYLE', 'SVG', 'TEXT', 'TSPAN', 'BUTTON', 'INPUT'].includes(parentTag)) {
          return NodeFilter.FILTER_REJECT;
        }
        return regex.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });

    const textNodes = [];
    let current;
    while ((current = walker.nextNode())) {
      textNodes.push(current);
    }

    textNodes.forEach((node) => {
      const text = node.nodeValue;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      regex.lastIndex = 0;
      let m;
      while ((m = regex.exec(text)) !== null) {
        if (m.index > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        }
        const mark = document.createElement('mark');
        mark.className = 'search-match';
        mark.textContent = m[0];
        frag.appendChild(mark);
        matchElements.push(mark);
        lastIdx = regex.lastIndex;
      }
      if (lastIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      }
      node.parentNode?.replaceChild(frag, node);
    });
  }

  function jumpToMatch(index) {
    if (!matchElements.length) return;
    if (activeMatchIndex >= 0 && matchElements[activeMatchIndex]) {
      matchElements[activeMatchIndex].classList.remove('active');
    }
    activeMatchIndex = (index + matchElements.length) % matchElements.length;
    const target = matchElements[activeMatchIndex];
    // Expand parent collapsed section if needed
    const sec = target.closest('.wiki-section.collapsed');
    if (sec) sec.classList.remove('collapsed');

    target.classList.add('active');
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    updateMatchCounter();
  }

  function updateMatchCounter() {
    if (!searchCountEl) return;
    if (!matchElements.length) {
      searchCountEl.textContent = '0 matches';
      if (searchPrevBtn) searchPrevBtn.disabled = true;
      if (searchNextBtn) searchNextBtn.disabled = true;
    } else {
      const idx = activeMatchIndex >= 0 ? activeMatchIndex + 1 : 0;
      searchCountEl.textContent = `${idx} / ${matchElements.length} matches`;
      if (searchPrevBtn) searchPrevBtn.disabled = false;
      if (searchNextBtn) searchNextBtn.disabled = false;
    }
  }

  function buildSectionResults(query) {
    if (!searchResultsList) return;
    searchResultsList.innerHTML = '';
    const q = query.trim().toLowerCase();
    if (q.length < 2) {
      searchDropdown?.classList.remove('open');
      return;
    }

    const sections = $$('.wiki-section, .lead-container');
    const hits = [];

    sections.forEach((sec) => {
      const heading = $('h2', sec)?.textContent || 'Introduction';
      const secId = sec.id || 'top';
      const text = sec.innerText;
      const idx = text.toLowerCase().indexOf(q);
      if (idx !== -1) {
        const start = Math.max(0, idx - 42);
        const end = Math.min(text.length, idx + q.length + 78);
        const snippet =
          (start > 0 ? '…' : '') +
          text.slice(start, end).replace(/\s+/g, ' ').trim() +
          (end < text.length ? '…' : '');
        hits.push({ secId, heading, snippet });
      }
    });

    if (!hits.length) {
      const empty = document.createElement('div');
      empty.style.padding = '10px 12px';
      empty.style.fontSize = '0.8rem';
      empty.style.color = 'var(--text-muted)';
      empty.textContent = `No sections contain "${query}".`;
      searchResultsList.appendChild(empty);
    } else {
      hits.slice(0, 6).forEach((hit) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-result-item';
        const title = document.createElement('div');
        title.className = 'search-result-title';
        title.textContent = hit.heading;
        const snip = document.createElement('div');
        snip.className = 'search-result-snippet';
        snip.textContent = hit.snippet;
        btn.appendChild(title);
        btn.appendChild(snip);
        btn.addEventListener('click', () => {
          const el = document.getElementById(hit.secId);
          if (el) {
            el.classList.remove('collapsed');
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          searchDropdown?.classList.remove('open');
        });
        searchResultsList.appendChild(btn);
      });
    }
    searchDropdown?.classList.add('open');
  }

  let searchDebounce = null;
  searchInput?.addEventListener('input', () => {
    const val = searchInput.value;
    searchClear?.classList.toggle('visible', val.length > 0);
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      const trimmed = val.trim();
      highlightMatches(trimmed);
      buildSectionResults(trimmed);
      updateMatchCounter();
    }, 150);
  });

  searchInput?.addEventListener('focus', () => {
    if (searchInput.value.trim().length >= 2) {
      searchDropdown?.classList.add('open');
    }
  });

  searchForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const trimmed = searchInput?.value.trim() || '';
    if (trimmed.length < 2) return;
    highlightMatches(trimmed);
    buildSectionResults(trimmed);
    if (matchElements.length) {
      jumpToMatch(activeMatchIndex + 1);
    } else {
      updateMatchCounter();
    }
  });

  searchNextBtn?.addEventListener('click', () => jumpToMatch(activeMatchIndex + 1));
  searchPrevBtn?.addEventListener('click', () => jumpToMatch(activeMatchIndex - 1));

  searchClear?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    searchClear.classList.remove('visible');
    clearHighlights();
    searchDropdown?.classList.remove('open');
    searchInput?.focus();
  });

  document.addEventListener('click', (e) => {
    if (!$('#header-search')?.contains(e.target)) {
      searchDropdown?.classList.remove('open');
    }
  });

  /* Keyboard shortcuts: '/' or Ctrl/Cmd+K focuses search, Escape closes modals/dropdowns */
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);
    if ((e.key === '/' && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      searchInput?.focus();
      searchInput?.select();
    } else if (e.key === 'Escape') {
      searchDropdown?.classList.remove('open');
      toolsMenu?.classList.remove('open');
      closeDrawers();
      closeAllModals();
      hideCitePopover();
    }
  });

  /* ---------- 7. Interactive Arduino Uno R3 Pinout Inspector ---------- */
  const pinData = {
    reset: {
      name: 'RESET Button & Pin',
      type: 'power',
      typeLabel: 'Control',
      desc: 'Pulling RESET low restarts the microcontroller and triggers the bootloader before running the stored sketch. Available on both the physical push-button and power header.',
      voltage: '5 V active-low',
      current: 'Internal pull-up',
      notes: 'Used by USB-serial auto-reset'
    },
    usb: {
      name: 'USB Type-B Connector',
      type: 'comm',
      typeLabel: 'Comm',
      desc: 'Connects the Uno R3 to a computer for uploading sketches, serial communication, and supplying regulated 5 V power (up to 500 mA via resettable polyfuse).',
      voltage: '5 V DC',
      current: '500 mA polyfuse',
      notes: 'ATmega16U2 USB-to-serial bridge'
    },
    barrel: {
      name: 'DC Barrel Jack (2.1 mm)',
      type: 'power',
      typeLabel: 'Power',
      desc: 'Accepts an external center-positive DC adapter to power the board untethered from USB. Feeds the onboard NCP1117 5 V linear voltage regulator.',
      voltage: '7–12 V recommended',
      current: '6–20 V absolute max',
      notes: 'Reverse polarity protected'
    },
    mcu: {
      name: 'ATmega328P Microcontroller',
      type: 'comm',
      typeLabel: 'MCU',
      desc: '8-bit AVR RISC processor in a socketed 28-pin PDIP package. Runs at 16 MHz with 32 KB Flash (0.5 KB bootloader), 2 KB SRAM, and 1 KB EEPROM.',
      voltage: '5 V logic',
      current: '16 MHz external crystal',
      notes: 'Field-replaceable DIP chip'
    },
    power_header: {
      name: 'Power Header (IOREF, 3.3V, 5V, GND, VIN)',
      type: 'power',
      typeLabel: 'Power',
      desc: 'Supplies regulated 5 V and 3.3 V (up to 50 mA from LP2985) outputs, three ground pins, raw VIN input/output, and IOREF voltage reference for shields.',
      voltage: '3.3 V / 5 V / VIN',
      current: '50 mA on 3.3 V pin',
      notes: 'Always share GND with peripherals'
    },
    analog: {
      name: 'Analog Input Pins (A0–A5)',
      type: 'analog',
      typeLabel: 'Analog',
      desc: 'Six 10-bit ADC channels measuring voltages from 0 to 5 V (1024 discrete steps, ~4.9 mV resolution). Pins A4 and A5 also serve as the hardware I2C bus (SDA/SCL).',
      voltage: '0–5 V (default AREF)',
      current: '20 mA (digital mode)',
      notes: 'Also usable as digital I/O D14–D19'
    },
    d0_d1: {
      name: 'Digital Pins 0 & 1 (RX / TX)',
      type: 'comm',
      typeLabel: 'UART',
      desc: 'Hardware serial receive (D0/RX) and transmit (D1/TX) lines connected directly to the USB-to-serial converter. Avoid heavy loads during sketch uploads.',
      voltage: '5 V TTL logic',
      current: '20 mA recommended',
      notes: 'Hardware UART Serial interface'
    },
    d2_d4: {
      name: 'Digital Pins 2, 4, 7, 8',
      type: 'digital',
      typeLabel: 'Digital',
      desc: 'General-purpose digital I/O pins configurable as INPUT, INPUT_PULLUP, or OUTPUT. Pins 2 and 3 uniquely support external hardware interrupts (INT0 / INT1).',
      voltage: '5 V logic',
      current: '20 mA rec. (40 mA max)',
      notes: 'D2 = External Interrupt 0'
    },
    pwm: {
      name: 'PWM Pins (~3, ~5, ~6, ~9, ~10, ~11)',
      type: 'pwm',
      typeLabel: 'PWM',
      desc: 'Six digital pins marked with a tilde (~) provide 8-bit hardware Pulse-Width Modulation via analogWrite(pin, 0–255) for dimming LEDs or controlling motors.',
      voltage: '5 V square wave',
      current: '490 Hz (980 Hz on D5/D6)',
      notes: 'D3 = External Interrupt 1'
    },
    spi: {
      name: 'SPI Bus (D10 SS, D11 MOSI, D12 MISO, D13 SCK)',
      type: 'comm',
      typeLabel: 'SPI',
      desc: 'High-speed synchronous Serial Peripheral Interface used for SD cards, displays, and wireless modules. Also duplicated on the 6-pin ICSP header.',
      voltage: '5 V logic',
      current: 'Up to 8 MHz master clock',
      notes: 'Shared with ICSP programming header'
    },
    d13_led: {
      name: 'Pin 13 & Built-in LED (L)',
      type: 'digital',
      typeLabel: 'LED / Digital',
      desc: 'Connected through an op-amp buffer to the onboard amber surface-mount LED labeled "L" (constant LED_BUILTIN). Driven by the classic Blink starter sketch.',
      voltage: '5 V logic',
      current: 'Buffered (safe for input)',
      notes: 'Also functions as SPI SCK'
    },
    i2c: {
      name: 'I2C Header (SDA / SCL) & AREF',
      type: 'comm',
      typeLabel: 'I2C',
      desc: 'Dedicated SDA/SCL pins introduced in R3 for shield compatibility across Uno, Mega, and Due boards, alongside the external Analog Reference (AREF) pin.',
      voltage: '5 V (external pull-ups)',
      current: '100 kHz / 400 kHz bus',
      notes: 'Wired in parallel with A4 / A5'
    }
  };

  const pinNodes = $$('.pin-node');
  const pinDetailName = $('#pin-detail-name');
  const pinDetailTag = $('#pin-detail-tag');
  const pinDetailDesc = $('#pin-detail-desc');
  const pinDetailVoltage = $('#pin-detail-voltage');
  const pinDetailCurrent = $('#pin-detail-current');
  const pinDetailNotes = $('#pin-detail-notes');

  function selectPin(pinId) {
    const info = pinData[pinId];
    if (!info) return;
    pinNodes.forEach((n) => n.classList.toggle('selected', n.dataset.pin === pinId));
    if (pinDetailName) pinDetailName.textContent = info.name;
    if (pinDetailTag) {
      pinDetailTag.textContent = info.typeLabel;
      pinDetailTag.className = `pin-type-tag tag-${info.type}`;
    }
    if (pinDetailDesc) pinDetailDesc.textContent = info.desc;
    if (pinDetailVoltage) pinDetailVoltage.textContent = info.voltage;
    if (pinDetailCurrent) pinDetailCurrent.textContent = info.current;
    if (pinDetailNotes) pinDetailNotes.textContent = info.notes;
  }

  pinNodes.forEach((node) => {
    node.addEventListener('click', () => selectPin(node.dataset.pin));
    node.addEventListener('mouseenter', () => selectPin(node.dataset.pin));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectPin(node.dataset.pin);
      }
    });
  });

  // Pin filter pills
  $$('.pin-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('.pin-filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      pinNodes.forEach((node) => {
        const cats = (node.dataset.category || '').split(' ');
        const match = filter === 'all' || cats.includes(filter);
        node.classList.toggle('dimmed', !match);
      });
    });
  });

  // Default selected pin
  selectPin('d13_led');

  /* ---------- 8. Sortable & Filterable Boards Table ---------- */
  const boardsTable = $('#boards-table');
  const boardsFilterInput = $('#boards-filter-input');
  const boardsArchPills = $$('.board-arch-btn');
  let activeArch = 'all';

  function filterBoards() {
    if (!boardsTable) return;
    const query = (boardsFilterInput?.value || '').trim().toLowerCase();
    const rows = $$('tbody tr', boardsTable);
    let visibleCount = 0;

    rows.forEach((row) => {
      const arch = row.dataset.arch || '';
      const text = row.innerText.toLowerCase();
      const archMatch = activeArch === 'all' || arch === activeArch;
      const textMatch = !query || text.includes(query);
      const show = archMatch && textMatch;
      row.style.display = show ? '' : 'none';
      if (show) visibleCount++;
    });

    const status = $('#boards-count-note');
    if (status) {
      status.textContent = `Showing ${visibleCount} of ${rows.length} official Arduino boards. Click column headers to sort.`;
    }
  }

  boardsFilterInput?.addEventListener('input', filterBoards);
  boardsArchPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      boardsArchPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      activeArch = pill.dataset.arch || 'all';
      filterBoards();
    });
  });

  if (boardsTable) {
    const headers = $$('thead th.sortable', boardsTable);
    let sortCol = -1;
    let sortDir = 1;

    headers.forEach((th, index) => {
      th.addEventListener('click', () => {
        const type = th.dataset.sort || 'text';
        if (sortCol === index) {
          sortDir *= -1;
        } else {
          sortCol = index;
          sortDir = 1;
        }

        headers.forEach((h) => {
          h.classList.remove('sort-asc', 'sort-desc');
          const ind = $('.sort-indicator', h);
          if (ind) ind.textContent = '↕';
        });
        th.classList.add(sortDir === 1 ? 'sort-asc' : 'sort-desc');
        const activeInd = $('.sort-indicator', th);
        if (activeInd) activeInd.textContent = sortDir === 1 ? '▲' : '▼';

        const tbody = $('tbody', boardsTable);
        const rows = $$('tr', tbody);
        rows.sort((a, b) => {
          const cellA = a.children[index];
          const cellB = b.children[index];
          if (type === 'num') {
            const valA = parseFloat(cellA?.dataset.val || cellA?.textContent || '0');
            const valB = parseFloat(cellB?.dataset.val || cellB?.textContent || '0');
            return (valA - valB) * sortDir;
          }
          const txtA = (cellA?.textContent || '').trim().toLowerCase();
          const txtB = (cellB?.textContent || '').trim().toLowerCase();
          return txtA.localeCompare(txtB) * sortDir;
        });

        rows.forEach((r) => tbody.appendChild(r));
      });
    });
  }

  /* ---------- 9. Code Copy Button & Interactive Blink LED Simulator ---------- */
  $('#copy-blink-btn')?.addEventListener('click', async () => {
    const code = $('#blink-code-block')?.innerText || '';
    try {
      await navigator.clipboard.writeText(code);
      showToast('Blink sketch copied to clipboard.');
    } catch {
      showToast('Copy failed — select code manually.');
    }
  });

  const ledBulb = $('#sim-led-bulb');
  const ledStatus = $('#sim-led-status');
  const delaySlider = $('#sim-delay-slider');
  const delayVal = $('#sim-delay-val');
  const simToggleBtn = $('#sim-toggle-btn');
  const simResetBtn = $('#sim-reset-btn');
  const codeDelayLabels = $$('.code-delay-num');

  let simRunning = true;
  let ledHigh = false;
  let simTimer = null;
  let simCycles = 0;

  function renderLedState() {
    if (!ledBulb || !ledStatus) return;
    ledBulb.classList.toggle('on', ledHigh);
    ledStatus.textContent = `Pin 13: ${ledHigh ? 'HIGH (5V)' : 'LOW (0V)'} · #${simCycles}`;
  }

  function scheduleBlink() {
    clearTimeout(simTimer);
    if (!simRunning) return;
    const delayMs = parseInt(delaySlider?.value || '1000', 10);
    simTimer = setTimeout(() => {
      ledHigh = !ledHigh;
      if (ledHigh) simCycles++;
      renderLedState();
      scheduleBlink();
    }, delayMs);
  }

  delaySlider?.addEventListener('input', () => {
    const ms = delaySlider.value;
    if (delayVal) delayVal.textContent = `${ms} ms`;
    codeDelayLabels.forEach((el) => (el.textContent = ms));
    if (simRunning) scheduleBlink();
  });

  simToggleBtn?.addEventListener('click', () => {
    simRunning = !simRunning;
    simToggleBtn.textContent = simRunning ? 'Pause' : 'Run Sketch';
    if (simRunning) {
      scheduleBlink();
    } else {
      clearTimeout(simTimer);
    }
  });

  simResetBtn?.addEventListener('click', () => {
    simCycles = 0;
    ledHigh = false;
    if (delaySlider) delaySlider.value = '1000';
    if (delayVal) delayVal.textContent = '1000 ms';
    codeDelayLabels.forEach((el) => (el.textContent = '1000'));
    renderLedState();
    if (simRunning) scheduleBlink();
    showToast('Board reset — Blink sketch restarted.');
  });

  renderLedState();
  scheduleBlink();

  /* ---------- 10. Reference Hover Previews & Smooth Backlinks ---------- */
  const citePopover = $('#cite-popover');
  const citePopTitle = $('#cite-popover-title');
  const citePopBody = $('#cite-popover-body');
  let popoverHideTimer = null;

  function hideCitePopover() {
    if (!citePopover) return;
    citePopover.classList.remove('visible');
  }

  function showCitePopover(anchor) {
    const targetId = anchor.getAttribute('href')?.slice(1);
    if (!targetId || !citePopover) return;
    const refLi = document.getElementById(targetId);
    if (!refLi) return;

    const textClone = refLi.cloneNode(true);
    const backlink = $('.ref-backlink', textClone);
    if (backlink) backlink.remove();

    const refNum = anchor.textContent.replace(/[\[\]]/g, '');
    if (citePopTitle) citePopTitle.textContent = `Reference ${refNum}`;
    if (citePopBody) citePopBody.innerHTML = textClone.innerHTML.trim();

    citePopover.classList.add('visible');

    // Position neatly above or below the citation link
    const rect = anchor.getBoundingClientRect();
    const popW = citePopover.offsetWidth || 320;
    const popH = citePopover.offsetHeight || 100;
    let left = rect.left + rect.width / 2 - popW / 2;
    left = Math.max(12, Math.min(window.innerWidth - popW - 12, left));
    let top = rect.top - popH - 10;
    if (top < 12) top = rect.bottom + 10;

    citePopover.style.left = `${left}px`;
    citePopover.style.top = `${top}px`;
  }

  $$('.cite-ref a').forEach((anchor) => {
    anchor.addEventListener('mouseenter', () => {
      clearTimeout(popoverHideTimer);
      showCitePopover(anchor);
    });
    anchor.addEventListener('focus', () => {
      clearTimeout(popoverHideTimer);
      showCitePopover(anchor);
    });
    anchor.addEventListener('mouseleave', () => {
      popoverHideTimer = setTimeout(hideCitePopover, 200);
    });
    anchor.addEventListener('blur', () => {
      popoverHideTimer = setTimeout(hideCitePopover, 200);
    });
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href')?.slice(1);
      const refLi = targetId ? document.getElementById(targetId) : null;
      if (!refLi) return;
      e.preventDefault();
      hideCitePopover();
      const refSec = refLi.closest('.wiki-section');
      if (refSec) refSec.classList.remove('collapsed');
      $$('.ref-list li.ref-highlight').forEach((li) => li.classList.remove('ref-highlight'));
      refLi.classList.add('ref-highlight');
      refLi.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => refLi.classList.remove('ref-highlight'), 3200);
    });
  });

  citePopover?.addEventListener('mouseenter', () => clearTimeout(popoverHideTimer));
  citePopover?.addEventListener('mouseleave', () => {
    popoverHideTimer = setTimeout(hideCitePopover, 160);
  });

  /* ---------- 11. Bottom Navbox Toggle ---------- */
  $('#navbox-toggle-btn')?.addEventListener('click', () => {
    const body = $('#navbox-body');
    const btn = $('#navbox-toggle-btn');
    if (!body || !btn) return;
    const isHidden = body.classList.toggle('hidden');
    btn.textContent = isHidden ? '[show]' : '[hide]';
    btn.setAttribute('aria-expanded', String(!isHidden));
  });

  /* ---------- 12. Modals (Lightbox, Edit Source, History, Talk) ---------- */
  function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('open');
  }

  function closeAllModals() {
    $$('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
  }

  $$('.modal-close-btn').forEach((btn) => {
    btn.addEventListener('click', closeAllModals);
  });
  $$('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAllModals();
    });
  });

  // Lightbox (supports both raster <img> and inline <svg> figures)
  $$('[data-lightbox]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const img = $('img', trigger);
      const svg = $('svg', trigger);
      const caption = trigger.dataset.caption || img?.alt || svg?.getAttribute('aria-label') || '';
      const lbImg = $('#lightbox-img');
      const lbCap = $('#lightbox-caption');
      if (lbImg && img) {
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt;
      } else if (lbImg && svg) {
        const clone = svg.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const vb = svg.getAttribute('viewBox')?.split(/\s+/).map(Number);
        if (vb && vb.length === 4) {
          clone.setAttribute('width', String(vb[2] * 2));
          clone.setAttribute('height', String(vb[3] * 2));
        }
        const serialized = new XMLSerializer().serializeToString(clone);
        lbImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(serialized);
        lbImg.alt = caption;
      }
      if (lbCap) lbCap.textContent = caption;
      openModal('lightbox-modal');
    });
  });

  // Toolbar tabs: Talk / Edit / View history
  $('#tab-talk')?.addEventListener('click', () => openModal('talk-modal'));
  $('#tab-edit')?.addEventListener('click', () => openModal('edit-modal'));
  $('#tab-history')?.addEventListener('click', () => openModal('history-modal'));

  // Section [edit] buttons
  $$('.section-edit-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      const secName = btn.dataset.section || 'Article';
      const titleEl = $('#edit-modal-title');
      if (titleEl) titleEl.textContent = `View source — ${secName}`;
      openModal('edit-modal');
    });
  });

  // Header & Language playful interactive feedback
  $('#lang-btn')?.addEventListener('click', () => {
    showToast('Available in 68 languages on wikipedia.org.');
  });
  $('#btn-donate')?.addEventListener('click', () => {
    showToast('Demo encyclopedia page — no donation required!');
  });
  $('#btn-account')?.addEventListener('click', () => {
    showToast('Local offline edition — editing is preview-only.');
  });
  $('#btn-login')?.addEventListener('click', () => {
    showToast('Local offline edition — no login needed.');
  });

  $('#copy-wikitext-btn')?.addEventListener('click', async () => {
    const text = $('#wikitext-area')?.value || '';
    try {
      await navigator.clipboard.writeText(text);
      showToast('Wikitext snippet copied.');
    } catch {
      showToast('Could not copy wikitext.');
    }
  });
})();
