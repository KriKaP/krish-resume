(() => {
  'use strict';

  const state = {
    data: null,
    allWorkflowItems: [],
    activeSkillFilter: null,
    activeCategory: 'All',
    theme: localStorage.getItem('kk_resume_theme') || 'dark',
    wfModal: {
      open: false,
      itemIndex: 0,
      subTabIndex: 0,
      stepIndex: 0,
      benchmarkMetricId: 'makespan',
      playing: true,
      timerId: null
    },
    lab: {
      goatSim: 0.64,
      goatThreshold: 0.5,
      goatSameClass: true,
      browserSampleId: 'safe-click',
      dedupSim: 0.87,
      dedupGpsMatch: true,
      wageType: 'full',
      dailyRate: 280,
      otHours: 2,
      otRate: 45,
      allowance: 25,
      deductions: 0
    },
    cmdSelected: 0,
    cmdFiltered: []
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const toast = $('toast');
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      toast.hidden = true;
    }, 2400);
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('kk_resume_theme', theme);
    $('theme-icon').textContent = theme === 'dark' ? '☀' : '☾';
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function copyText(value, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(() => showToast(`${label} copied: ${value}`));
    } else {
      showToast(`${label}: ${value}`);
    }
  }

  function getStepsForItem(item, subTabIdx = 0) {
    const wf = item.workflow;
    if (!wf) return [];
    if (Array.isArray(wf.tabs) && wf.tabs.length > 0) {
      const safeIdx = Math.min(subTabIdx, wf.tabs.length - 1);
      return wf.tabs[safeIdx].steps || [];
    }
    return wf.steps || [];
  }

  function buildMiniPipeline(item, wfIndex) {
    const wf = item.workflow;
    if (!wf) return null;
    const steps = getStepsForItem(item, 0);
    if (!steps.length) return null;

    const wrap = el('div', 'wf-bar');
    const top = el('div', 'wf-bar-top');
    const label = el('span', 'wf-bar-pattern', `Workflow: ${wf.pattern}`);

    const actions = el('div', 'wf-bar-actions no-print');
    const toggleBtn = el('button', 'btn btn-ghost btn-sm', 'Preview Steps ▾');
    toggleBtn.type = 'button';
    toggleBtn.setAttribute('aria-expanded', 'false');

    const openBtn = el('button', 'btn btn-accent btn-sm', 'Workflow Studio');
    openBtn.type = 'button';
    openBtn.addEventListener('click', () => openWorkflowModal(wfIndex));

    actions.append(toggleBtn, openBtn);
    top.append(label, actions);

    const drawer = el('div', 'wf-drawer');
    drawer.hidden = true;

    const row = el('div', 'mini-steps-row');
    const detailBox = el('div', 'mini-step-detail');

    function setMiniStep(idx) {
      row.querySelectorAll('.mini-step-chip').forEach((btn, i) => {
        btn.classList.toggle('active', i === idx);
      });
      const st = steps[idx];
      detailBox.innerHTML = '';
      const strong = el('strong', '', `${st.phase} — ${st.title} (${st.module}): `);
      const span = el('span', '', st.detail);
      detailBox.append(strong, span);
    }

    steps.forEach((st, idx) => {
      const chip = el('button', 'mini-step-chip');
      chip.type = 'button';
      chip.append(
        el('span', 'mini-step-num', `${st.step} · ${st.phase}`),
        el('span', 'mini-step-title', st.title)
      );
      chip.addEventListener('click', () => setMiniStep(idx));
      row.appendChild(chip);
    });

    setMiniStep(0);
    drawer.append(row, detailBox);

    toggleBtn.addEventListener('click', () => {
      const opening = drawer.hidden;
      drawer.hidden = !opening;
      toggleBtn.textContent = opening ? 'Hide Steps ▴' : 'Preview Steps ▾';
      toggleBtn.setAttribute('aria-expanded', String(opening));
    });

    wrap.append(top, drawer);
    return wrap;
  }

  function renderHero(data) {
    const b = data.basics;
    $('hero-name').textContent = b.name;
    $('hero-status').textContent = b.status;
    $('hero-location').textContent = b.location;
    $('hero-headline').textContent = b.headline;
    $('hero-subheadline').textContent = b.subheadline;
    $('hero-summary').textContent = b.summary;
    $('hero-photo').src = b.photo;
    $('hero-photo-caption').textContent = b.photoCaption;

    const contacts = $('hero-contacts');
    contacts.innerHTML = '';

    const emailBtn = el('button', 'contact-chip');
    emailBtn.type = 'button';
    emailBtn.title = 'Click to copy email';
    emailBtn.append(el('span', 'contact-label', 'Email'), el('span', '', b.email));
    emailBtn.addEventListener('click', () => copyText(b.email, 'Email'));
    contacts.appendChild(emailBtn);

    const phoneBtn = el('button', 'contact-chip');
    phoneBtn.type = 'button';
    phoneBtn.title = 'Click to copy phone number';
    phoneBtn.append(el('span', 'contact-label', 'Phone'), el('span', '', b.phone));
    phoneBtn.addEventListener('click', () => copyText(b.phone, 'Phone'));
    contacts.appendChild(phoneBtn);

    (b.links || []).forEach((lnk) => {
      if (lnk.url) {
        const a = el('a', 'contact-chip');
        a.href = lnk.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.append(el('span', 'contact-label', lnk.label), el('span', '', `${lnk.value} ↗`));
        contacts.appendChild(a);
      } else {
        const pending = el('button', 'contact-chip pending');
        pending.type = 'button';
        pending.title = lnk.pendingHint || 'Link pending';
        pending.append(el('span', 'contact-label', lnk.label), el('span', '', lnk.value));
        pending.addEventListener('click', () => {
          showToast('Add your LinkedIn URL in data/resume.json to activate this button.');
        });
        contacts.appendChild(pending);
      }
    });

    const stats = $('hero-stats');
    stats.innerHTML = '';
    (b.quickStats || []).forEach((s) => {
      const box = el('div', 'stat-box');
      box.append(el('div', 'stat-value', s.value), el('div', 'stat-label', s.label));
      stats.appendChild(box);
    });
  }

  function createTagsRow(tags) {
    const row = el('div', 'tag-row');
    (tags || []).forEach((t) => {
      const btn = el('button', 'tag-btn', t);
      btn.type = 'button';
      btn.dataset.skill = t;
      btn.addEventListener('click', () => toggleSkillFilter(t));
      row.appendChild(btn);
    });
    return row;
  }

  function renderExperience(data) {
    const container = $('experience-list');
    container.innerHTML = '';

    data.experience.forEach((exp, idx) => {
      const wfIdx = state.allWorkflowItems.findIndex((item) => item.id === exp.id);
      const card = el('article', 'entry-card filterable-card');
      card.dataset.tags = JSON.stringify(exp.tags || []);

      const top = el('div', 'entry-top');
      const left = el('div');
      const titleRow = el('div', 'entry-title-row');
      titleRow.append(
        el('h3', 'entry-title', `${exp.role} — ${exp.organization}`),
        el('span', 'entry-badge', exp.mentor || exp.category)
      );
      left.append(titleRow, el('p', 'entry-org', exp.projectTitle));

      const meta = el('div', 'entry-meta');
      meta.append(el('div', '', exp.period), el('div', '', exp.location));
      top.append(left, meta);

      const bullets = el('ul', 'entry-bullets');
      exp.highlights.forEach((h) => bullets.appendChild(el('li', '', h)));

      card.append(top, bullets);

      const mini = buildMiniPipeline(exp, wfIdx);
      if (mini) card.appendChild(mini);

      const footer = el('div', 'entry-footer');
      footer.appendChild(createTagsRow(exp.tags));

      const actions = el('div', 'entry-actions no-print');
      if (exp.url) {
        const link = el('a', 'btn btn-ghost btn-sm', 'GitHub Repo ↗');
        link.href = exp.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        actions.appendChild(link);
      }
      const wfBtn = el('button', 'btn btn-primary btn-sm', 'Simulate Workflow');
      wfBtn.type = 'button';
      wfBtn.addEventListener('click', () => openWorkflowModal(wfIdx));
      actions.appendChild(wfBtn);

      footer.appendChild(actions);
      card.appendChild(footer);
      container.appendChild(card);
    });
  }

  function renderProjectFilters(data) {
    const categories = ['All', ...new Set(data.projects.map((p) => p.category))];
    const tabs = $('project-filters');
    tabs.innerHTML = '';

    categories.forEach((cat) => {
      const count = cat === 'All'
        ? data.projects.length
        : data.projects.filter((p) => p.category === cat).length;
      const btn = el('button', 'filter-tab', `${cat} (${count})`);
      btn.type = 'button';
      btn.classList.toggle('active', state.activeCategory === cat);
      btn.addEventListener('click', () => {
        state.activeCategory = cat;
        renderProjectFilters(data);
        renderProjects(data);
        applySkillHighlightState();
        initScrollReveal();
      });
      tabs.appendChild(btn);
    });
  }

  function renderProjects(data) {
    const grid = $('projects-grid');
    grid.innerHTML = '';

    const visible = state.activeCategory === 'All'
      ? data.projects
      : data.projects.filter((p) => p.category === state.activeCategory);

    visible.forEach((proj) => {
      const wfIdx = state.allWorkflowItems.findIndex((item) => item.id === proj.id);
      const card = el('article', 'entry-card filterable-card');
      card.dataset.tags = JSON.stringify(proj.tags || []);

      const top = el('div', 'entry-top');
      const left = el('div');
      const titleRow = el('div', 'entry-title-row');
      titleRow.append(el('h3', 'entry-title', proj.name), el('span', 'entry-badge', proj.badge));
      left.appendChild(titleRow);

      const topActions = el('div', 'entry-actions no-print');
      if (proj.url) {
        const isItch = proj.url.includes('itch.io');
        const link = el('a', 'btn btn-ghost btn-sm', isItch ? 'Play on Itch.io ↗' : 'GitHub ↗');
        link.href = proj.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        topActions.appendChild(link);
      }
      top.append(left, topActions);

      const summary = el('p', 'entry-summary', proj.summary);
      const bullets = el('ul', 'entry-bullets');
      proj.highlights.forEach((h) => bullets.appendChild(el('li', '', h)));

      card.append(top, summary, bullets);

      const mini = buildMiniPipeline(proj, wfIdx);
      if (mini) card.appendChild(mini);

      const footer = el('div', 'entry-footer');
      footer.appendChild(createTagsRow(proj.tags));

      const wfBtn = el('button', 'btn btn-primary btn-sm no-print', 'Full Workflow Studio');
      wfBtn.type = 'button';
      wfBtn.addEventListener('click', () => openWorkflowModal(wfIdx));
      footer.appendChild(wfBtn);

      card.appendChild(footer);
      grid.appendChild(card);
    });
  }

  function countSkillUsage(skill) {
    const lower = skill.toLowerCase();
    const all = [...state.data.experience, ...state.data.projects];
    return all.filter((entry) => (entry.tags || []).some((t) => t.toLowerCase() === lower)).length;
  }

  function renderSkills(data) {
    const grid = $('skills-grid');
    grid.innerHTML = '';

    data.skills.forEach((group) => {
      const card = el('div', 'card-surface skill-group');
      card.appendChild(el('h3', 'skill-group-title', group.category));
      const row = el('div', 'tag-row');

      group.items.forEach((skill) => {
        const count = countSkillUsage(skill);
        const btn = el('button', 'skill-chip');
        btn.type = 'button';
        btn.dataset.skill = skill;
        btn.append(el('span', '', skill));
        if (count > 0) {
          btn.append(el('span', 'skill-count', `(${count})`));
        }
        btn.addEventListener('click', () => toggleSkillFilter(skill));
        row.appendChild(btn);
      });

      card.appendChild(row);
      grid.appendChild(card);
    });
  }

  function renderEducationAndLeadership(data) {
    const eduList = $('education-list');
    eduList.innerHTML = '';
    data.education.forEach((ed) => {
      const card = el('article', 'card-surface edu-card');
      card.append(
        el('h3', 'edu-degree', ed.degree),
        el('p', 'edu-inst', ed.institution),
        el('p', 'entry-org', ed.school)
      );
      const meta = el('div', 'edu-meta');
      meta.append(el('span', '', ed.period), el('span', '', ed.metric));
      card.appendChild(meta);
      eduList.appendChild(card);
    });

    const leadCard = $('leadership-card');
    leadCard.innerHTML = '';
    const rolesWrap = el('div', 'leadership-roles');
    data.leadership.roles.forEach((r) => {
      const item = el('div', 'role-item');
      item.append(el('span', 'role-name', r.title), el('span', 'role-period', r.period));
      rolesWrap.appendChild(item);
    });
    const ul = el('ul', 'entry-bullets');
    data.leadership.highlights.forEach((h) => ul.appendChild(el('li', '', h)));
    leadCard.append(rolesWrap, ul);
  }

  function toggleSkillFilter(skill) {
    if (state.activeSkillFilter && state.activeSkillFilter.toLowerCase() === skill.toLowerCase()) {
      state.activeSkillFilter = null;
    } else {
      state.activeSkillFilter = skill;
    }
    applySkillHighlightState();
  }

  function applySkillHighlightState() {
    const active = state.activeSkillFilter;
    const pill = $('active-filter-pill');
    if (active) {
      pill.hidden = false;
      $('active-filter-text').textContent = `Skill: ${active}`;
    } else {
      pill.hidden = true;
    }

    document.querySelectorAll('[data-skill]').forEach((btn) => {
      const isMatch = active && btn.dataset.skill.toLowerCase() === active.toLowerCase();
      btn.classList.toggle('active', Boolean(isMatch));
    });

    document.querySelectorAll('.filterable-card').forEach((card) => {
      if (!active) {
        card.classList.remove('dimmed', 'matched');
        return;
      }
      const tags = JSON.parse(card.dataset.tags || '[]').map((t) => t.toLowerCase());
      const hasMatch = tags.includes(active.toLowerCase());
      card.classList.toggle('matched', hasMatch);
      card.classList.toggle('dimmed', !hasMatch);
    });
  }

  /* ==================== Inline Interactive Workflows Studio (SVG Graph + Labs) ==================== */
  const SHORT_TAB_NAMES = {
    'iit-bhu-goat-verification': 'IIT (BHU) Vision',
    'perfectbase-crew': 'Perfectbase Crew',
    'astra-cloud-agent': 'Astra Cloud Agent',
    'agentic-browser-surfer': 'Browser Surfer',
    'fixmycity': 'FixMyCity (6-Agent)',
    'ai-checkers-game': 'AI Checkers',
    'pixel-adventure': 'Pixel Adventure'
  };

  const BROWSER_SAMPLES = [
    {
      id: 'safe-click',
      label: 'Standard click',
      cmd: 'click(ref="@e3", label="Search Documentation")',
      verdict: 'allow',
      verdictText: 'Approved → Routed to Stealth Chromium',
      reason: 'Standard navigation/click on an allowed https origin with zero sensitive input fields.',
      stageIndex: 3
    },
    {
      id: 'password-block',
      label: 'Password entry',
      cmd: 'type_text(ref="@e7", field="password", text="•••")',
      verdict: 'block',
      verdictText: 'Blocked by ActionValidator Firewall',
      reason: 'Automated typing into sensitive credential fields ("password") is explicitly blocked by src/safety/validator.py.',
      stageIndex: 2
    },
    {
      id: 'card-block',
      label: 'Payment field',
      cmd: 'type_text(ref="@e9", field="credit_card", text="4242…")',
      verdict: 'block',
      verdictText: 'Blocked by ActionValidator Firewall',
      reason: 'Sensitive financial fields (credit_card, cvv, bank_account, ssn, pin) cannot be auto-filled by the agent.',
      stageIndex: 2
    },
    {
      id: 'safe-nav',
      label: 'HTTPS navigation',
      cmd: 'navigate(url="https://en.wikipedia.org/wiki/AI")',
      verdict: 'allow',
      verdictText: 'Approved → Routed to Stealth Chromium',
      reason: 'Passes http/https scheme validation and allowed-domain rules prior to Playwright execution.',
      stageIndex: 3
    }
  ];

  function stopAutoPlay() {
    state.wfModal.playing = false;
    if (state.wfModal.timerId) {
      clearInterval(state.wfModal.timerId);
      state.wfModal.timerId = null;
    }
    const playBtn = $('wf-play-btn');
    if (playBtn) playBtn.textContent = '▶ Simulate';
  }

  function startAutoPlay() {
    if (state.wfModal.timerId) clearInterval(state.wfModal.timerId);
    state.wfModal.playing = true;
    const playBtn = $('wf-play-btn');
    if (playBtn) playBtn.textContent = '⏸ Pause';
    state.wfModal.timerId = setInterval(() => {
      const item = state.allWorkflowItems[state.wfModal.itemIndex];
      if (!item) return;
      const steps = getStepsForItem(item, state.wfModal.subTabIndex);
      if (!steps.length) return;
      state.wfModal.stepIndex = (state.wfModal.stepIndex + 1) % steps.length;
      renderWorkflowStageOnly();
    }, 2400);
  }

  function openWorkflowModal(itemIndex = 0, shouldScroll = true) {
    state.wfModal.open = true;
    state.wfModal.itemIndex = Math.max(0, Math.min(itemIndex, state.allWorkflowItems.length - 1));
    state.wfModal.subTabIndex = 0;
    state.wfModal.stepIndex = 0;
    renderWorkflowModal();
    startAutoPlay();

    if (shouldScroll) {
      const section = $('workflows');
      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const card = section.querySelector('.wf-studio-card');
        if (card) {
          card.classList.remove('pulse-focus');
          void card.offsetWidth;
          card.classList.add('pulse-focus');
        }
      }
    }
  }

  function toggleAutoPlay() {
    if (state.wfModal.playing) stopAutoPlay();
    else startAutoPlay();
  }

  function renderWorkflowModal() {
    const item = state.allWorkflowItems[state.wfModal.itemIndex];
    if (!item) return;
    const wf = item.workflow;

    $('wf-modal-kicker').textContent = item.organization
      ? `${item.role} · ${item.organization}`
      : `${item.category} · ${item.badge}`;
    $('wf-modal-title').textContent = wf.title;

    const repoLink = $('wf-repo-link');
    if (item.url) {
      repoLink.hidden = false;
      repoLink.href = item.url;
      repoLink.textContent = item.url.includes('itch.io') ? 'Itch.io ↗' : 'GitHub ↗';
    } else {
      repoLink.hidden = true;
    }

    // Inline Switcher across all 7 builds
    const switcher = $('wf-inline-switcher');
    if (switcher) {
      switcher.innerHTML = '';
      state.allWorkflowItems.forEach((wItem, idx) => {
        const label = SHORT_TAB_NAMES[wItem.id] || (
          wItem.projectTitle
            ? wItem.projectTitle.split('—')[0].split('via')[0].trim()
            : wItem.name.split(':')[0].trim()
        );
        const btn = el('button', 'wf-studio-tab', label);
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(idx === state.wfModal.itemIndex));
        btn.classList.toggle('active', idx === state.wfModal.itemIndex);
        btn.addEventListener('click', () => {
          state.wfModal.itemIndex = idx;
          state.wfModal.subTabIndex = 0;
          state.wfModal.stepIndex = 0;
          renderWorkflowModal();
          startAutoPlay();
        });
        switcher.appendChild(btn);
      });
    }

    $('wf-pattern').textContent = wf.pattern;
    $('wf-description').textContent = wf.description;

    // Optional Sub-Tabs (Perfectbase Crew)
    const subtabs = $('wf-subtabs');
    if (Array.isArray(wf.tabs) && wf.tabs.length > 0) {
      subtabs.hidden = false;
      subtabs.innerHTML = '';
      wf.tabs.forEach((tab, idx) => {
        const b = el('button', 'filter-tab', tab.label);
        b.type = 'button';
        b.classList.toggle('active', idx === state.wfModal.subTabIndex);
        b.addEventListener('click', () => {
          state.wfModal.subTabIndex = idx;
          state.wfModal.stepIndex = 0;
          renderWorkflowModal();
          startAutoPlay();
        });
        subtabs.appendChild(b);
      });
    } else {
      subtabs.hidden = true;
      subtabs.innerHTML = '';
    }

    renderWorkflowStageOnly();
    renderInteractiveLab(item);
    renderBenchmark(wf);
    renderPillars(wf);
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    });
    return node;
  }

  function wrapSvgText(text, maxChars = 22) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (candidate.length > maxChars && current) {
        lines.push(current);
        current = w;
        if (lines.length === 1 && current.length > maxChars) {
          lines.push(current.slice(0, maxChars - 1) + '…');
          return lines;
        }
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    if (lines.length > 2) {
      return [lines[0], lines.slice(1).join(' ').slice(0, maxChars - 1) + '…'];
    }
    return lines;
  }

  function computeGraphLayout(count) {
    if (count <= 3) {
      return {
        viewW: 960,
        viewH: 184,
        nodeW: 224,
        nodeH: 88,
        positions: [
          { x: 148, y: 92, dir: 'r' },
          { x: 480, y: 92, dir: 'r' },
          { x: 812, y: 92, dir: 'r' }
        ].slice(0, count)
      };
    }
    if (count === 4) {
      return {
        viewW: 1080,
        viewH: 184,
        nodeW: 222,
        nodeH: 88,
        positions: [
          { x: 132, y: 92, dir: 'r' },
          { x: 400, y: 92, dir: 'r' },
          { x: 668, y: 92, dir: 'r' },
          { x: 936, y: 92, dir: 'r' }
        ]
      };
    }
    if (count === 5) {
      // Crisp 2-row architectural S-curve (Row 1: 0 -> 1 -> 2, Row 2: 3 -> 4)
      return {
        viewW: 1040,
        viewH: 318,
        nodeW: 248,
        nodeH: 88,
        positions: [
          { x: 158, y: 80, dir: 'r' },
          { x: 520, y: 80, dir: 'r' },
          { x: 882, y: 80, dir: 'd' },
          { x: 339, y: 238, dir: 'r' },
          { x: 701, y: 238, dir: 'r' }
        ]
      };
    }
    // 6 nodes: balanced 3x2 flow (Row 1: 0 -> 1 -> 2, Row 2: 3 -> 4 -> 5)
    return {
      viewW: 1040,
      viewH: 318,
      nodeW: 248,
      nodeH: 88,
      positions: [
        { x: 158, y: 80, dir: 'r' },
        { x: 520, y: 80, dir: 'r' },
        { x: 882, y: 80, dir: 'd' },
        { x: 158, y: 238, dir: 'r' },
        { x: 520, y: 238, dir: 'r' },
        { x: 882, y: 238, dir: 'r' }
      ]
    };
  }

  function buildEdgePath(fromPos, toPos, nodeW, nodeH, fromIdx, count) {
    const hw = nodeW / 2;
    const hh = nodeH / 2;
    // Wrap from end of Row 1 to start of Row 2 with an elegant serpentine connector
    if (count >= 5 && fromIdx === 2) {
      const startX = fromPos.x;
      const startY = fromPos.y + hh;
      const endX = toPos.x;
      const endY = toPos.y - hh;
      const midY = (startY + endY) / 2;
      return `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`;
    }
    const sx = fromPos.x + hw;
    const sy = fromPos.y;
    const ex = toPos.x - hw;
    const ey = toPos.y;
    const dx = ex - sx;
    return `M ${sx} ${sy} C ${sx + dx * 0.48} ${sy}, ${ex - dx * 0.48} ${ey}, ${ex} ${ey}`;
  }

  function renderWorkflowStageOnly() {
    const item = state.allWorkflowItems[state.wfModal.itemIndex];
    if (!item) return;
    const steps = getStepsForItem(item, state.wfModal.subTabIndex);
    if (!steps.length) return;
    const activeIdx = Math.min(state.wfModal.stepIndex, steps.length - 1);

    // Update live progress caption & dots
    $('wf-step-num').textContent = String(activeIdx + 1);
    const cur = steps[activeIdx];
    $('wf-step-caption').textContent = `Stage ${cur.step} (${cur.phase}) — ${cur.title}: ${cur.input} → ${cur.output}`;

    const dotsWrap = $('wf-progress-dots');
    dotsWrap.innerHTML = '';
    steps.forEach((_, idx) => {
      const dot = el('button', 'wf-progress-dot');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Jump to stage ${idx + 1}`);
      if (idx === activeIdx) dot.classList.add('active');
      else if (idx < activeIdx) dot.classList.add('done');
      dot.addEventListener('click', () => {
        stopAutoPlay();
        state.wfModal.stepIndex = idx;
        renderWorkflowStageOnly();
      });
      dotsWrap.appendChild(dot);
    });

    // Build interactive SVG node-and-edge graph
    const svg = $('wf-svg-graph');
    const layout = computeGraphLayout(steps.length);
    svg.setAttribute('viewBox', `0 0 ${layout.viewW} ${layout.viewH}`);
    svg.innerHTML = '';

    const defs = svgEl('defs');
    const mkActive = svgEl('marker', {
      id: 'kk-arrow-active',
      viewBox: '0 0 10 10',
      refX: '8.5',
      refY: '5',
      markerWidth: '5.5',
      markerHeight: '5.5',
      orient: 'auto-start-reverse'
    });
    mkActive.appendChild(svgEl('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill: 'var(--accent)' }));
    const mkMuted = svgEl('marker', {
      id: 'kk-arrow-muted',
      viewBox: '0 0 10 10',
      refX: '8.5',
      refY: '5',
      markerWidth: '5.5',
      markerHeight: '5.5',
      orient: 'auto-start-reverse'
    });
    mkMuted.appendChild(svgEl('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill: 'var(--text-muted)', opacity: '0.55' }));
    defs.append(mkActive, mkMuted);
    svg.appendChild(defs);

    // Draw edges first
    for (let i = 0; i < steps.length - 1; i++) {
      const fromPos = layout.positions[i];
      const toPos = layout.positions[i + 1];
      const d = buildEdgePath(fromPos, toPos, layout.nodeW, layout.nodeH, i, steps.length);
      const isDone = i < activeIdx;
      const isActiveEdge = i === activeIdx - 1 || i === activeIdx;

      svg.appendChild(
        svgEl('path', {
          d,
          fill: 'none',
          stroke: isDone || isActiveEdge ? 'var(--accent)' : 'var(--border)',
          'stroke-width': isActiveEdge ? '2.4' : isDone ? '1.9' : '1.5',
          'stroke-dasharray': isActiveEdge ? '6 4' : undefined,
          'marker-end': isDone || isActiveEdge ? 'url(#kk-arrow-active)' : 'url(#kk-arrow-muted)'
        })
      );

      // Animated signal pulse packet gliding along active incoming/outgoing edge
      if (isActiveEdge) {
        const pulse = svgEl('circle', { r: '4.5', fill: 'var(--accent)' });
        pulse.appendChild(
          svgEl('animateMotion', {
            dur: '1.35s',
            repeatCount: 'indefinite',
            path: d
          })
        );
        svg.appendChild(pulse);
      }
    }

    // Draw interactive nodes
    steps.forEach((st, idx) => {
      const pos = layout.positions[idx];
      const isActive = idx === activeIdx;
      const isDone = idx < activeIdx;
      const hw = layout.nodeW / 2;
      const hh = layout.nodeH / 2;

      const g = svgEl('g', {
        class: 'wf-svg-node',
        transform: `translate(${pos.x - hw}, ${pos.y - hh})`,
        role: 'button',
        tabindex: '0',
        'aria-label': `Stage ${st.step}: ${st.title}`
      });

      g.addEventListener('click', () => {
        stopAutoPlay();
        state.wfModal.stepIndex = idx;
        renderWorkflowStageOnly();
      });
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          stopAutoPlay();
          state.wfModal.stepIndex = idx;
          renderWorkflowStageOnly();
        }
      });

      // Active halo pulse
      if (isActive) {
        const halo = svgEl('rect', {
          x: '-5',
          y: '-5',
          width: layout.nodeW + 10,
          height: layout.nodeH + 10,
          rx: '18',
          fill: 'none',
          stroke: 'var(--accent)',
          'stroke-width': '2',
          'stroke-opacity': '0.5'
        });
        halo.appendChild(
          svgEl('animate', {
            attributeName: 'stroke-opacity',
            values: '0.68;0.16;0.68',
            dur: '1.7s',
            repeatCount: 'indefinite'
          })
        );
        g.appendChild(halo);
      }

      const activeFill = state.theme === 'light' ? '#0369a1' : '#38bdf8';
      const activeText = state.theme === 'light' ? '#ffffff' : '#020617';
      const activeSub = state.theme === 'light' ? '#f0f9ff' : '#0f172a';

      g.appendChild(
        svgEl('rect', {
          class: 'node-box',
          x: '0',
          y: '0',
          width: layout.nodeW,
          height: layout.nodeH,
          rx: '14',
          fill: isActive ? activeFill : 'var(--bg-card)',
          stroke: isActive || isDone ? 'var(--accent)' : 'var(--border)',
          'stroke-width': isActive ? '2.2' : isDone ? '1.6' : '1.2'
        })
      );

      // Phase badge text (concise clean label, never hard-clipped)
      const shortPhaseMap = {
        'VERIFICATION & COMPRESSION': 'VERIFY & PRUNE',
        'AGENT 6 · LEARN & ESCALATE': 'AGENT 6 · ADAPTIVE SLA',
        'AGENT 5 · SELF-CORRECT': 'AGENT 5 · SELF-CHECK',
        'POLICY & GUARDRAILS': 'POLICY & GATES'
      };
      const rawPhase = String(st.phase).toUpperCase();
      const dispPhase = shortPhaseMap[rawPhase] || (rawPhase.length > 21 ? `${rawPhase.slice(0, 20)}…` : rawPhase);
      const phaseTxt = svgEl('text', {
        x: '14',
        y: '22',
        'font-size': '9.2',
        'font-family': 'JetBrains Mono, monospace',
        'font-weight': '700',
        'letter-spacing': '0.04em',
        fill: isActive ? activeSub : 'var(--accent)'
      });
      phaseTxt.textContent = `${st.step} · ${dispPhase}`;
      g.appendChild(phaseTxt);

      // Done indicator dot
      if (isDone) {
        g.appendChild(svgEl('circle', { cx: layout.nodeW - 18, cy: 19, r: '4.5', fill: 'var(--success)' }));
      }

      // Wrapped title lines (no crowding!)
      const titleLines = wrapSvgText(st.title, 23);
      titleLines.forEach((line, li) => {
        const t = svgEl('text', {
          x: '14',
          y: titleLines.length === 1 ? '48' : li === 0 ? '42' : '58',
          'font-size': '12.5',
          'font-family': 'Space Grotesk, Inter, sans-serif',
          'font-weight': '700',
          fill: isActive ? activeText : 'var(--text)'
        });
        t.textContent = line;
        g.appendChild(t);
      });

      // Module footer text
      const modStr = String(st.module || '');
      const maxMod = layout.nodeW >= 240 ? 31 : 27;
      const modTxt = svgEl('text', {
        x: '14',
        y: '75',
        'font-size': '9.3',
        'font-family': 'JetBrains Mono, monospace',
        'font-weight': isActive ? '600' : '400',
        fill: isActive ? activeSub : 'var(--text-muted)'
      });
      modTxt.textContent = modStr.length > maxMod ? `${modStr.slice(0, maxMod - 1)}…` : modStr;
      g.appendChild(modTxt);

      svg.appendChild(g);
    });

    // Update right-side Inspector Panel
    const inspector = $('wf-inspector');
    inspector.innerHTML = '';
    const topBlock = el('div');
    const meta = el('div', 'wf-insp-meta');
    meta.append(
      el('span', 'wf-insp-phase', cur.phase),
      el('span', 'wf-insp-stage', `Stage ${cur.step} of ${String(steps.length).padStart(2, '0')}`)
    );

    topBlock.append(
      meta,
      el('h4', 'wf-insp-title', cur.title),
      el('p', 'wf-insp-module', cur.module),
      el('p', 'wf-insp-detail', cur.detail)
    );

    const io = el('div', 'wf-insp-io');
    const inBox = el('div', 'wf-insp-box');
    inBox.append(el('span', 'wf-io-label', 'Input'), el('span', 'wf-io-val', cur.input));
    const outBox = el('div', 'wf-insp-box');
    outBox.append(el('span', 'wf-io-label', 'Output'), el('span', 'wf-io-val', cur.output));
    io.append(inBox, outBox);

    if (/guard|firewall|mask|valid|rule|audit|prune|self-review|stalemate|verify/i.test(`${cur.title} ${cur.detail}`)) {
      const guard = el('div', 'wf-insp-guard');
      guard.append(el('strong', '', 'Safety / Integrity Check: '), el('span', '', cur.phase + ' enforces explicit verification before advancing downstream.'));
      io.appendChild(guard);
    }

    topBlock.appendChild(io);
    inspector.appendChild(topBlock);
  }

  function renderInteractiveLab(item) {
    const pane = $('wf-interactive-lab');
    if (!pane) return;

    // 0. IIT (BHU) Goat Verification — Cosine Threshold & Pair Classification Lab
    if (item.id === 'iit-bhu-goat-verification') {
      pane.hidden = false;
      pane.innerHTML = '';
      const header = el('div', 'wf-lab-header');
      const hLeft = el('div');
      hLeft.append(
        el('span', 'wf-lab-kicker', 'Interactive Lab · Cosine Verification Threshold Sweep ([0.3 – 0.7])'),
        el('p', 'wf-lab-sub', 'Test how comprehensive_verification() classifies any pair of 256-D L2-normalized CLIP embeddings across the exact threshold sweep.')
      );
      header.appendChild(hLeft);

      const grid = el('div', 'wf-lab-grid');
      const controls = el('div', 'wf-dedup-controls');

      // Threshold selector chips [0.3, 0.4, 0.5, 0.6, 0.7]
      const threshLabel = el('div', 'wf-slider-row');
      threshLabel.append(el('span', '', 'Similarity Threshold'), el('strong', '', state.lab.goatThreshold.toFixed(1)));
      const threshRow = el('div', 'filter-tabs');
      [0.3, 0.4, 0.5, 0.6, 0.7].forEach((t) => {
        const b = el('button', 'filter-tab', t.toFixed(1));
        b.type = 'button';
        b.classList.toggle('active', state.lab.goatThreshold === t);
        b.addEventListener('click', () => {
          stopAutoPlay();
          state.lab.goatThreshold = t;
          state.wfModal.stepIndex = 4;
          renderWorkflowStageOnly();
          renderInteractiveLab(item);
        });
        threshRow.appendChild(b);
      });

      const simWrap = el('div');
      const sRow = el('div', 'wf-slider-row');
      const sVal = el('strong', '', state.lab.goatSim.toFixed(2));
      sRow.append(el('span', '', 'Pair Cosine Similarity'), sVal);
      const slider = el('input', 'wf-range');
      slider.type = 'range';
      slider.min = '0.00';
      slider.max = '1.00';
      slider.step = '0.01';
      slider.value = String(state.lab.goatSim);
      simWrap.append(sRow, slider);

      const checkLabel = el('label', 'wf-check-row');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = state.lab.goatSameClass;
      checkLabel.append(check, el('span', '', 'Ground Truth: Same Goat Identity'));

      controls.append(threshLabel, threshRow, simWrap, checkLabel);

      const out = el('div', 'wf-lab-output');
      function updateGoatOut() {
        const predSame = state.lab.goatSim > state.lab.goatThreshold;
        const actualSame = state.lab.goatSameClass;
        const isCorrect = predSame === actualSame;
        const bucket = predSame && actualSame
          ? 'True Positive (TP)'
          : !predSame && !actualSame
          ? 'True Negative (TN)'
          : predSame && !actualSame
          ? 'False Positive (FP)'
          : 'False Negative (FN)';

        sVal.textContent = state.lab.goatSim.toFixed(2);
        out.innerHTML = '';
        const top = el('div');
        top.append(
          el(
            'span',
            `wf-lab-verdict ${isCorrect ? 'allow' : 'block'}`,
            `${predSame ? 'Predicted: Same Goat' : 'Predicted: Different Goat'} · ${bucket}`
          ),
          el(
            'p',
            'wf-insp-detail',
            isCorrect
              ? `Cosine similarity (${state.lab.goatSim.toFixed(2)}) vs threshold (${state.lab.goatThreshold.toFixed(1)}) matches ground truth.`
              : `Misclassification (${bucket}): raising threshold reduces FP; lowering threshold reduces FN.`
          )
        );
        const formula = el('div', 'wf-insp-box');
        formula.append(
          el('span', 'wf-io-label', 'Verification Rule'),
          el('span', 'wf-io-val', `pred = 1 if cos_sim (${state.lab.goatSim.toFixed(2)}) > thresh (${state.lab.goatThreshold.toFixed(1)}) else 0  →  ${predSame ? 1 : 0}`)
        );
        out.append(top, formula);
      }

      slider.addEventListener('input', () => {
        stopAutoPlay();
        state.lab.goatSim = parseFloat(slider.value);
        state.wfModal.stepIndex = 4;
        renderWorkflowStageOnly();
        updateGoatOut();
      });
      check.addEventListener('change', () => {
        stopAutoPlay();
        state.lab.goatSameClass = check.checked;
        state.wfModal.stepIndex = 4;
        renderWorkflowStageOnly();
        updateGoatOut();
      });

      updateGoatOut();
      grid.append(controls, out);
      pane.append(header, grid);
      return;
    }

    // 1. Agentic AI Browser Surfer — ActionValidator Safety Firewall Lab
    if (item.id === 'agentic-browser-surfer') {
      pane.hidden = false;
      pane.innerHTML = '';
      const header = el('div', 'wf-lab-header');
      const hLeft = el('div');
      hLeft.append(
        el('span', 'wf-lab-kicker', 'Interactive Lab · ActionValidator Firewall'),
        el('p', 'wf-lab-sub', 'Click a proposed agent tool call to test how src/safety/validator.py blocks sensitive fields and approves safe actions.')
      );
      header.appendChild(hLeft);

      const grid = el('div', 'wf-lab-grid');
      const list = el('div', 'wf-sample-list');
      const activeSample = BROWSER_SAMPLES.find((s) => s.id === state.lab.browserSampleId) || BROWSER_SAMPLES[0];

      BROWSER_SAMPLES.forEach((s) => {
        const btn = el('button', 'wf-sample-btn');
        btn.type = 'button';
        btn.classList.toggle('active', s.id === activeSample.id);
        const top = el('div', 'wf-sample-top');
        top.append(
          el('span', '', s.label),
          el('span', `wf-sample-tag ${s.verdict}`, s.verdict === 'allow' ? 'Allow → Act' : 'Block')
        );
        btn.append(top, el('div', 'wf-sample-cmd', s.cmd));
        btn.addEventListener('click', () => {
          stopAutoPlay();
          state.lab.browserSampleId = s.id;
          state.wfModal.stepIndex = s.stageIndex;
          renderWorkflowStageOnly();
          renderInteractiveLab(item);
        });
        list.appendChild(btn);
      });

      const out = el('div', 'wf-lab-output');
      const topOut = el('div');
      topOut.append(
        el('span', `wf-lab-verdict ${activeSample.verdict}`, activeSample.verdictText),
        el('p', 'wf-insp-detail', activeSample.reason)
      );
      const box = el('div', 'wf-insp-box');
      box.append(el('span', 'wf-io-label', 'Evaluated Tool Call'), el('span', 'wf-io-val', activeSample.cmd));
      out.append(topOut, box);

      grid.append(list, out);
      pane.append(header, grid);
      return;
    }

    // 2. FixMyCity — Vector Deduplication + GPS Gate Simulator
    if (item.id === 'fixmycity') {
      pane.hidden = false;
      pane.innerHTML = '';
      const header = el('div', 'wf-lab-header');
      const hLeft = el('div');
      hLeft.append(
        el('span', 'wf-lab-kicker', 'Interactive Lab · Vector Deduplication Gate (Cosine ≥ 0.82)'),
        el('p', 'wf-lab-sub', 'Adjust semantic embedding similarity and GPS proximity to see how Agent 2 merges duplicate civic complaints.')
      );
      header.appendChild(hLeft);

      const grid = el('div', 'wf-lab-grid');
      const controls = el('div', 'wf-dedup-controls');

      const sliderWrap = el('div');
      const sRow = el('div', 'wf-slider-row');
      const sVal = el('strong', '', state.lab.dedupSim.toFixed(2));
      sRow.append(el('span', '', 'Cosine Similarity (text-embedding-004)'), sVal);
      const slider = el('input', 'wf-range');
      slider.type = 'range';
      slider.min = '0.50';
      slider.max = '0.98';
      slider.step = '0.01';
      slider.value = String(state.lab.dedupSim);
      sliderWrap.append(sRow, slider);

      const checkLabel = el('label', 'wf-check-row');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = state.lab.dedupGpsMatch;
      checkLabel.append(check, el('span', '', 'GPS Proximity Match (same civic zone)'));
      controls.append(sliderWrap, checkLabel);

      const out = el('div', 'wf-lab-output');
      function updateDedupOutput() {
        const merged = state.lab.dedupSim >= 0.82 && state.lab.dedupGpsMatch;
        sVal.textContent = state.lab.dedupSim.toFixed(2);
        out.innerHTML = '';
        const top = el('div');
        top.append(
          el(
            'span',
            `wf-lab-verdict ${merged ? 'allow' : 'block'}`,
            merged ? 'Auto-Merge & Elevate Urgency' : 'Create New Municipal Ticket'
          ),
          el(
            'p',
            'wf-insp-detail',
            merged
              ? `Similarity ${state.lab.dedupSim.toFixed(2)} ≥ 0.82 AND GPS matches existing cluster. Ticket is auto-merged and priority is boosted without manual triage.`
              : state.lab.dedupSim < 0.82
              ? `Similarity ${state.lab.dedupSim.toFixed(2)} is below the 0.82 threshold — routed as a distinct civic incident.`
              : 'Semantic similarity is high, but GPS coordinates fall outside the same ward — kept separate to prevent false merging.'
          )
        );
        const formula = el('div', 'wf-insp-box');
        formula.append(
          el('span', 'wf-io-label', 'Gate Rule'),
          el('span', 'wf-io-val', `merge = (cos >= 0.82) && gps_match  →  ${merged}`)
        );
        out.append(top, formula);
      }

      slider.addEventListener('input', () => {
        stopAutoPlay();
        state.lab.dedupSim = parseFloat(slider.value);
        state.wfModal.stepIndex = 1;
        renderWorkflowStageOnly();
        updateDedupOutput();
      });
      check.addEventListener('change', () => {
        stopAutoPlay();
        state.lab.dedupGpsMatch = check.checked;
        state.wfModal.stepIndex = 1;
        renderWorkflowStageOnly();
        updateDedupOutput();
      });

      updateDedupOutput();
      grid.append(controls, out);
      pane.append(header, grid);
      return;
    }

    // 3. Perfectbase Crew — Wage & Payroll Live Calculator
    if (item.id === 'perfectbase-crew' && state.wfModal.subTabIndex === 2) {
      pane.hidden = false;
      pane.innerHTML = '';
      const header = el('div', 'wf-lab-header');
      const hLeft = el('div');
      hLeft.append(
        el('span', 'wf-lab-kicker', 'Interactive Lab · AttendanceModel.earnings() Calculator'),
        el('p', 'wf-lab-sub', 'Test the exact wage formula powering Perfectbase Crew PDF invoices & payroll summaries.')
      );
      header.appendChild(hLeft);

      const grid = el('div', 'wf-lab-grid');
      const controls = el('div', 'wf-dedup-controls');
      const typeRow = el('div', 'filter-tabs');
      [
        { k: 'full', l: 'Full Day' },
        { k: 'half', l: 'Half Day' },
        { k: 'absent', l: 'Absent' }
      ].forEach((opt) => {
        const b = el('button', 'filter-tab', opt.l);
        b.type = 'button';
        b.classList.toggle('active', state.lab.wageType === opt.k);
        b.addEventListener('click', () => {
          stopAutoPlay();
          state.lab.wageType = opt.k;
          renderInteractiveLab(item);
        });
        typeRow.appendChild(b);
      });

      const fields = el('div', 'wf-wage-grid');
      function makeNumField(label, key) {
        const wrap = el('label', 'field-label');
        const input = el('input', 'field-input');
        input.type = 'number';
        input.min = '0';
        input.value = String(state.lab[key]);
        input.addEventListener('input', () => {
          state.lab[key] = Math.max(0, Number(input.value) || 0);
          updateWageOutput();
        });
        wrap.append(el('span', '', label), input);
        return wrap;
      }
      fields.append(
        makeNumField('Daily Rate (AUD)', 'dailyRate'),
        makeNumField('Overtime Hours', 'otHours'),
        makeNumField('OT Rate / Hr', 'otRate'),
        makeNumField('Allowance − Deductions', 'allowance')
      );
      controls.append(typeRow, fields);

      const out = el('div', 'wf-lab-output');
      function updateWageOutput() {
        const base = state.lab.wageType === 'full' ? state.lab.dailyRate : state.lab.wageType === 'half' ? state.lab.dailyRate / 2 : 0;
        const ot = state.lab.otHours * state.lab.otRate;
        const total = base + ot + state.lab.allowance - state.lab.deductions;
        out.innerHTML = '';
        const top = el('div');
        top.append(
          el('span', 'wf-io-label', 'Computed Daily Net Pay'),
          el('div', 'wf-wage-total', `$${total.toFixed(2)} AUD`),
          el('p', 'wf-insp-detail', `Base Pay ($${base.toFixed(2)}) + Overtime ($${ot.toFixed(2)}) + Net Allowance ($${state.lab.allowance.toFixed(2)})`)
        );
        const formula = el('div', 'wf-insp-box');
        formula.append(
          el('span', 'wf-io-label', 'Source Formula'),
          el('span', 'wf-io-val', 'Base + (overtimeHours * overtimeHourlyRate) + allowance - deductions')
        );
        out.append(top, formula);
      }
      updateWageOutput();
      grid.append(controls, out);
      pane.append(header, grid);
      return;
    }

    pane.hidden = true;
    pane.innerHTML = '';
  }

  function renderBenchmark(wf) {
    const box = $('wf-benchmark');
    if (!wf.benchmark) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    box.hidden = false;
    box.innerHTML = '';
    const bm = wf.benchmark;
    const activeMetric = bm.metrics.find((m) => m.id === state.wfModal.benchmarkMetricId) || bm.metrics[0];

    const head = el('div', 'bm-head');
    const titleWrap = el('div');
    titleWrap.append(
      el('div', 'mini-pipeline-label', `Interactive Benchmark · ${activeMetric.highlight}`),
      el('div', 'section-sub', bm.note)
    );

    const tabs = el('div', 'bm-tabs');
    bm.metrics.forEach((m) => {
      const btn = el('button', 'filter-tab', m.label);
      btn.type = 'button';
      btn.classList.toggle('active', m.id === activeMetric.id);
      btn.addEventListener('click', () => {
        state.wfModal.benchmarkMetricId = m.id;
        renderBenchmark(wf);
      });
      tabs.appendChild(btn);
    });
    head.append(titleWrap, tabs);

    const bars = el('div', 'bm-bars');
    const maxVal = Math.max(...activeMetric.values);
    bm.strategies.forEach((strat, idx) => {
      const val = activeMetric.values[idx];
      const pct = Math.max(8, (val / maxVal) * 100);
      const row = el('div', 'bm-row');
      row.appendChild(el('span', '', strat));
      const track = el('div', 'bm-track');
      const fill = el('div', `bm-fill ${idx === 3 ? 'qlearn' : ''}`);
      fill.style.width = `${pct.toFixed(1)}%`;
      track.appendChild(fill);
      row.append(track, el('strong', '', `${val} ${activeMetric.unit}`));
      bars.appendChild(row);
    });

    box.append(head, bars);
  }

  function renderPillars(wf) {
    const box = $('wf-pillars');
    if (!wf.techPillars || !wf.techPillars.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = '';
    wf.techPillars.forEach((p) => {
      const card = el('div', 'pillar-box');
      card.append(el('span', 'pillar-k', p.label), el('span', 'pillar-v', p.value));
      box.appendChild(card);
    });
  }

  /* ==================== Contact Me Modal ==================== */
  function openContactModal() {
    if (!state.data) return;
    const b = state.data.basics;
    const grid = $('contact-quick-links');
    grid.innerHTML = '';

    const emailLink = el('a', 'contact-quick-card');
    emailLink.href = `mailto:${b.email}`;
    emailLink.append(el('span', 'contact-label', 'Email Direct'), el('span', '', b.email));
    grid.appendChild(emailLink);

    const phoneLink = el('a', 'contact-quick-card');
    phoneLink.href = `tel:${b.phone.replace(/\s+/g, '')}`;
    phoneLink.append(el('span', 'contact-label', 'Phone / Call'), el('span', '', b.phone));
    grid.appendChild(phoneLink);

    (b.links || []).slice(0, 2).forEach((lnk) => {
      if (!lnk.url) return;
      const card = el('a', 'contact-quick-card');
      card.href = lnk.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.append(el('span', 'contact-label', lnk.label), el('span', '', `${lnk.value} ↗`));
      grid.appendChild(card);
    });

    $('contact-modal').hidden = false;
    document.body.style.overflow = 'hidden';
    $('contact-name').focus();
  }

  function closeContactModal() {
    $('contact-modal').hidden = true;
    document.body.style.overflow = '';
  }

  /* ==================== Command Palette (Ctrl + K) ==================== */
  function getCommands() {
    const cmds = [
      { label: 'Jump to Experience', cat: 'Section', run: () => location.hash = '#experience' },
      { label: 'Jump to Projects', cat: 'Section', run: () => location.hash = '#projects' },
      { label: 'Jump to Skills', cat: 'Section', run: () => location.hash = '#skills' },
      { label: 'Jump to Education', cat: 'Section', run: () => location.hash = '#education' },
      { label: 'Jump to Leadership & Extracurriculars', cat: 'Section', run: () => location.hash = '#leadership' },
      { label: 'Contact Me (Email / Phone / LinkedIn)', cat: 'Action', run: () => openContactModal() },
      { label: 'Download Resume PDF', cat: 'Action', run: () => $('download-resume-btn').click() },
      { label: 'Copy Email (kapoorkrish0711@gmail.com)', cat: 'Action', run: () => copyText(state.data.basics.email, 'Email') },
      { label: 'Toggle Light / Dark Theme', cat: 'Action', run: () => applyTheme(state.theme === 'dark' ? 'light' : 'dark') },
      { label: 'Print / Save Resume as PDF', cat: 'Action', run: () => window.print() }
    ];

    state.allWorkflowItems.forEach((item, idx) => {
      const title = item.projectTitle || item.name;
      cmds.push({
        label: `Workflow: ${title}`,
        cat: 'Workflow',
        run: () => openWorkflowModal(idx)
      });
    });
    return cmds;
  }

  function openCmdPalette() {
    $('cmd-backdrop').hidden = false;
    $('cmd-input').value = '';
    state.cmdSelected = 0;
    renderCmdList('');
    $('cmd-input').focus();
  }

  function closeCmdPalette() {
    $('cmd-backdrop').hidden = true;
  }

  function renderCmdList(query) {
    const q = query.trim().toLowerCase();
    const list = $('cmd-list');
    list.innerHTML = '';
    const cmds = getCommands().filter((c) => c.label.toLowerCase().includes(q) || c.cat.toLowerCase().includes(q));
    state.cmdFiltered = cmds;
    state.cmdSelected = Math.min(state.cmdSelected, Math.max(0, cmds.length - 1));

    cmds.forEach((c, idx) => {
      const li = el('li', 'cmd-item');
      li.classList.toggle('selected', idx === state.cmdSelected);
      li.append(el('span', '', c.label), el('span', 'cmd-cat', c.cat));
      li.addEventListener('click', () => {
        closeCmdPalette();
        c.run();
      });
      list.appendChild(li);
    });
  }

  function initScrollReveal() {
    const targets = document.querySelectorAll('.entry-card, .skill-group, .edu-card, .leadership-card');
    if (!targets.length) return;

    if (!('IntersectionObserver' in window)) {
      targets.forEach((t) => t.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    targets.forEach((node, idx) => {
      node.classList.add('reveal');
      node.style.transitionDelay = `${(idx % 4) * 55}ms`;
      observer.observe(node);
    });
  }

  async function init() {
    applyTheme(state.theme);

    try {
      const res = await fetch('./data/resume.json?v=3', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.data = data;
      state.allWorkflowItems = [...data.experience, ...data.projects];

      renderHero(data);
      openWorkflowModal(0, false);
      renderExperience(data);
      renderProjectFilters(data);
      renderProjects(data);
      renderSkills(data);
      renderEducationAndLeadership(data);
      initScrollReveal();
    } catch (err) {
      showToast('Failed to load data/resume.json — serve over HTTP to preview.');
      console.error(err);
    }

    $('theme-toggle-btn').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      renderWorkflowStageOnly();
    });
    $('print-resume-btn').addEventListener('click', () => window.print());
    $('clear-skill-filter').addEventListener('click', () => {
      state.activeSkillFilter = null;
      applySkillHighlightState();
    });

    $('open-workflows-btn').addEventListener('click', () => openWorkflowModal(state.wfModal.itemIndex, true));
    $('hero-workflow-cta').addEventListener('click', () => openWorkflowModal(0, true));

    $('wf-play-btn').addEventListener('click', toggleAutoPlay);
    $('wf-prev-btn').addEventListener('click', () => {
      stopAutoPlay();
      const item = state.allWorkflowItems[state.wfModal.itemIndex];
      const steps = getStepsForItem(item, state.wfModal.subTabIndex);
      state.wfModal.stepIndex = (state.wfModal.stepIndex - 1 + steps.length) % steps.length;
      renderWorkflowStageOnly();
    });
    $('wf-next-btn').addEventListener('click', () => {
      stopAutoPlay();
      const item = state.allWorkflowItems[state.wfModal.itemIndex];
      const steps = getStepsForItem(item, state.wfModal.subTabIndex);
      state.wfModal.stepIndex = (state.wfModal.stepIndex + 1) % steps.length;
      renderWorkflowStageOnly();
    });
    $('wf-reset-btn').addEventListener('click', () => {
      stopAutoPlay();
      state.wfModal.stepIndex = 0;
      renderWorkflowStageOnly();
    });

    $('cmd-open-btn').addEventListener('click', openCmdPalette);
    $('cmd-backdrop').addEventListener('click', (e) => {
      if (e.target === $('cmd-backdrop')) closeCmdPalette();
    });

    $('contact-me-btn').addEventListener('click', openContactModal);
    $('contact-close-btn').addEventListener('click', closeContactModal);
    $('contact-modal').addEventListener('click', (e) => {
      if (e.target === $('contact-modal')) closeContactModal();
    });
    $('contact-copy-email-btn').addEventListener('click', () => {
      if (state.data) copyText(state.data.basics.email, 'Email');
    });
    $('contact-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.data) return;
      const name = $('contact-name').value.trim();
      const subject = $('contact-subject').value.trim();
      const message = $('contact-message').value.trim();
      const body = `Hi Krish,\n\n${message}\n\nBest regards,\n${name}`;
      const mailto = `mailto:${state.data.basics.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailto;
      showToast('Opening your email app with pre-filled message...');
    });
    $('cmd-input').addEventListener('input', (e) => {
      state.cmdSelected = 0;
      renderCmdList(e.target.value);
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if ($('cmd-backdrop').hidden) openCmdPalette();
        else closeCmdPalette();
        return;
      }

      if (e.key === 'Escape') {
        if (!$('cmd-backdrop').hidden) closeCmdPalette();
        else if (!$('contact-modal').hidden) closeContactModal();
        return;
      }

      if (!$('cmd-backdrop').hidden) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          state.cmdSelected = (state.cmdSelected + 1) % Math.max(1, state.cmdFiltered.length);
          renderCmdList($('cmd-input').value);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          state.cmdSelected = (state.cmdSelected - 1 + state.cmdFiltered.length) % Math.max(1, state.cmdFiltered.length);
          renderCmdList($('cmd-input').value);
        } else if (e.key === 'Enter' && state.cmdFiltered[state.cmdSelected]) {
          e.preventDefault();
          const cmd = state.cmdFiltered[state.cmdSelected];
          closeCmdPalette();
          cmd.run();
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
