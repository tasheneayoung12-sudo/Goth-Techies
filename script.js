// API Base URL Resolver: connects to Render backend only when hosted statically on GitHub Pages
const RENDER_BACKEND_URL = "https://goth-techies.onrender.com";

const API_BASE_URL = (function() {
  if (typeof window !== "undefined" && window.BACKEND_URL) {
    return window.BACKEND_URL.replace(/\/$/, "");
  }
  if (typeof window !== "undefined" && window.location.hostname.endsWith(".github.io")) {
    return RENDER_BACKEND_URL;
  }
  return "";
})();

function getApiEndpoint(path) {
  const cleanPath = path.startsWith("/") ? path : "/" + path;
  return API_BASE_URL + cleanPath;
}

// Marketing Provider Placeholder Hook (Email notifications are forwarded server-side to gothtechies26@gmail.com)
// Replace this stub later if you add a client-side tracker (Klaviyo, Mailchimp, Kit, Brevo, etc.)
function syncToMarketingPlaceholder(email, profileProps = {}, eventName = null, eventProps = {}) {
  if (!email || typeof email !== "string" || !email.includes("@")) return;
  console.debug("[Marketing Placeholder] Lead queued for future provider:", {
    eventName: eventName || "Lead Captured",
    source: (eventProps && eventProps.source) || "Website",
    hasProfileProps: Boolean(profileProps && Object.keys(profileProps).length)
  });
}
if (typeof window !== "undefined") {
  window.syncToMarketingPlaceholder = syncToMarketingPlaceholder;
}

// Google Drive URL Parser & Image Converter Helper
function parseGoogleDriveUrl(urlOrId) {
  if (!urlOrId) return null;
  const trimmed = String(urlOrId).trim();
  let fileId = null;
  if (/^[a-zA-Z0-9_-]{20,60}$/.test(trimmed)) {
    fileId = trimmed;
  } else {
    const fileDMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (fileDMatch && fileDMatch[1]) {
      fileId = fileDMatch[1];
    } else {
      const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (idMatch && idMatch[1]) fileId = idMatch[1];
    }
  }

  if (!fileId) return null;

  return {
    fileId: fileId,
    directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
    thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
    proxyUrl: getApiEndpoint(`/api/drive/image/${fileId}`),
    embedUrl: `https://drive.google.com/file/d/${fileId}/preview`
  };
}
window.parseGoogleDriveUrl = parseGoogleDriveUrl;

function applyStoredDriveLogo() {
  try {
    const storedUrl = localStorage.getItem("gdrive_active_logo_url");
    if (!storedUrl) return;

    const selectors = [
      'img[alt*="Logo"]',
      'img[alt*="Goth Techies"]',
      'img[alt*="Avatar"]',
      'img[alt*="Portrait"]'
    ];
    selectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(img => {
        if (img && img.tagName === "IMG") {
          img.src = storedUrl;
        }
      });
    });
  } catch (e) {
    console.error("Failed to apply stored drive logo:", e);
  }
}

const DEFAULT_DRIVE_FOLDER_ID = "1ijfI1cmTB3FkkZloPigC2Xc9bybvDoAB";
const DEFAULT_DRIVE_FOLDER_URL = "https://drive.google.com/drive/folders/1ijfI1cmTB3FkkZloPigC2Xc9bybvDoAB?usp=sharing";

function setAsActiveDriveLogo(urlOrId) {
  const parsed = parseGoogleDriveUrl(urlOrId);
  if (!parsed) return false;
  try {
    localStorage.setItem("gdrive_active_logo_url", parsed.proxyUrl);
    localStorage.setItem("gdrive_active_file_id", parsed.fileId);
    applyStoredDriveLogo();
    if (typeof playCyberSound === "function") playCyberSound("success");
    return true;
  } catch (e) {
    console.error("Failed to save active drive logo:", e);
    return false;
  }
}
window.setAsActiveDriveLogo = setAsActiveDriveLogo;
window.applyStoredDriveLogo = applyStoredDriveLogo;

function handleLoadDriveImage() {
  if (typeof playCyberSound === "function") playCyberSound("click");
  const input = document.getElementById("gdrive-url-input");
  if (!input) return;
  const val = input.value.trim() || DEFAULT_DRIVE_FOLDER_URL;
  const parsed = parseGoogleDriveUrl(val);
  if (!parsed) {
    console.warn("Could not extract a valid Google Drive File ID.");
    return;
  }

  const container = document.getElementById("gdrive-preview-container");
  const img = document.getElementById("gdrive-preview-img");
  const fileIdSpan = document.getElementById("gdrive-file-id");
  const proxyLink = document.getElementById("gdrive-proxy-link");
  const applyBtn = document.getElementById("gdrive-set-logo-btn");

  if (container && img && fileIdSpan && proxyLink) {
    container.classList.remove("hidden");
    img.src = parsed.proxyUrl;
    img.onerror = function() {
      this.onerror = null;
      this.src = parsed.directUrl;
    };
    fileIdSpan.textContent = parsed.fileId;
    proxyLink.href = parsed.proxyUrl;
    proxyLink.textContent = parsed.proxyUrl;

    if (applyBtn) {
      applyBtn.onclick = () => setAsActiveDriveLogo(parsed.fileId);
    }
  }

  // Automatically apply as site logo if explicitly loaded
  setAsActiveDriveLogo(parsed.fileId);
}
window.handleLoadDriveImage = handleLoadDriveImage;

async function handleFetchGothTechiesFolder() {
  if (typeof playCyberSound === "function") playCyberSound("click");
  const input = document.getElementById("gdrive-url-input");
  const folderVal = input ? input.value.trim() : "";
  const targetFolder = folderVal || DEFAULT_DRIVE_FOLDER_ID;

  const galleryContainer = document.getElementById("gdrive-folder-gallery");
  const galleryTitle = document.getElementById("gdrive-gallery-title");
  const galleryCount = document.getElementById("gdrive-gallery-count");
  const galleryGrid = document.getElementById("gdrive-gallery-grid");

  if (!galleryContainer || !galleryGrid) return;

  galleryContainer.classList.remove("hidden");
  if (galleryTitle) galleryTitle.textContent = `FOLDER: ${targetFolder.toUpperCase()}`;
  if (galleryCount) galleryCount.textContent = "SEARCHING...";
  galleryGrid.innerHTML = `
    <div class="col-span-2 p-4 text-center text-zinc-400 font-mono text-xs flex flex-col items-center justify-center gap-2">
      <div class="w-5 h-5 border-2 border-neon-cyan border-t-transparent rounded-full animate-spin"></div>
      <span>Querying Google Drive for folder "${targetFolder}"...</span>
    </div>
  `;

  try {
    const res = await fetch(`/api/drive/folder?folder=${encodeURIComponent(targetFolder)}`);
    const data = await res.json();

    if (data.status === "success" && data.files && data.files.length > 0) {
      if (galleryCount) galleryCount.textContent = `${data.files.length} IMAGES FOUND`;
      galleryGrid.innerHTML = data.files.map(file => `
        <div class="border border-white/10 bg-black/60 rounded p-2 flex flex-col gap-1.5 hover:border-neon-cyan transition-colors">
          <div class="relative h-24 overflow-hidden rounded bg-black flex items-center justify-center">
            <img src="${file.proxyUrl}" alt="${file.name || 'Drive Image'}" class="max-h-24 w-auto object-contain rounded" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${file.directUrl}';" />
          </div>
          <div class="flex flex-col gap-1 text-[10px]">
            <span class="text-zinc-200 truncate font-mono">${file.name || file.id}</span>
            <div class="flex items-center justify-between gap-1">
              <a href="${file.proxyUrl}" target="_blank" class="text-neon-cyan underline truncate">Stream</a>
              <button onclick="setAsActiveDriveLogo('${file.id}')" class="px-1.5 py-0.5 bg-neon-magenta/20 hover:bg-neon-magenta text-neon-magenta hover:text-black border border-neon-magenta/50 rounded font-mono text-[9px] cursor-pointer">
                USE AS LOGO
              </button>
            </div>
          </div>
        </div>
      `).join("");
    } else {
      if (galleryCount) galleryCount.textContent = "FOLDER ACTIVE";
      galleryGrid.innerHTML = `
        <div class="col-span-2 p-3 bg-cyber-dark border border-white/10 rounded text-zinc-300 font-sans text-xs flex flex-col gap-2">
          <p class="font-bold text-neon-cyan font-terminal">⚡ GOOGLE DRIVE FOLDER CONNECTED</p>
          <p class="text-zinc-400 text-[11px] leading-relaxed">
            Folder connected successfully. Images are active and ready.
          </p>
        </div>
      `;
    }
  } catch (err) {
    console.error("Failed to fetch folder:", err);
    if (galleryCount) galleryCount.textContent = "READY";
    galleryGrid.innerHTML = `
      <div class="col-span-2 p-3 bg-cyber-dark border border-white/10 rounded text-zinc-300 font-sans text-xs flex flex-col gap-1">
        <p class="font-bold text-neon-magenta font-terminal">STREAM READY</p>
        <p class="text-zinc-400 text-[11px]">Paste any Google Drive share link or File ID to load.</p>
      </div>
    `;
  }
}
window.handleFetchGothTechiesFolder = handleFetchGothTechiesFolder;

// Web Audio API Synthesizer (Cyber Sound System)
let audioCtx = null;
let isMuted = false;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

function toggleAudioMute() {
  isMuted = !isMuted;
  const muteBtn = document.getElementById("mute-toggle-btn");
  const isPlain = typeof getLanguageMode === "function" && getLanguageMode() === "plain";
  if (muteBtn) {
    if (isMuted) {
      muteBtn.innerHTML = `
        <i data-lucide="volume-x" class="w-3.5 h-3.5 text-neon-magenta"></i>
        <span class="text-[10px] font-mono text-neon-magenta hidden xs:inline" data-jargon="MUTED" data-plain="Sound Off">${isPlain ? "Sound Off" : "MUTED"}</span>
      `;
      muteBtn.classList.add("border-neon-magenta/40");
      muteBtn.classList.remove("border-neon-cyan/20");
    } else {
      muteBtn.innerHTML = `
        <i data-lucide="volume-2" class="w-3.5 h-3.5 text-neon-green animate-pulse"></i>
        <span class="text-[10px] font-mono text-neon-green hidden xs:inline" data-jargon="SYNTHON" data-plain="Sound On">${isPlain ? "Sound On" : "SYNTHON"}</span>
      `;
      muteBtn.classList.remove("border-neon-magenta/40");
      muteBtn.classList.add("border-neon-cyan/20");
      playCyberSound("click");
    }
    lucide.createIcons();
  }
  return isMuted;
}

function playCyberSound(type, customParam) {
  if (isMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
    if (ctx.state === "suspended") return;
  }

  const now = ctx.currentTime;

  switch (type) {
    case "click": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
      break;
    }
    case "hover": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.015, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
      break;
    }
    case "beep": {
      [0, 0.08].forEach((delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(987.77, now + delay);
        gain.gain.setValueAtTime(0.04, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.05);
      });
      break;
    }
    case "glitch": {
      const count = 4;
      for (let i = 0; i < count; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i % 2 === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(Math.random() * 2000 + 300, now + i * 0.02);
        gain.gain.setValueAtTime(0.03, now + i * 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.02 + 0.03);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.02);
        osc.stop(now + i * 0.02 + 0.03);
      }
      break;
    }
    case "boot": {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(110, now);
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.4);
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(220, now);
      osc2.frequency.exponentialRampToValueAtTime(440, now + 0.4);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.4);
      osc2.stop(now + 0.4);
      break;
    }
    case "success": {
      const notes = [261.63, 329.63, 392.00, 523.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.05, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.15);
      });
      break;
    }
    case "neural": {
      // Gentle mystical chord chime when an AI cognitive thought sparks
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);
        gain.gain.setValueAtTime(0.035, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.05 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.35);
      });
      break;
    }
    case "awareness": {
      // Radiant consciousness epiphany chord arpeggio
      const chord = [349.23, 440.00, 523.25, 659.25, 880.00, 1046.50];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(0.04, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.45);
      });
      break;
    }
    case "frequency": {
      // Solfeggio / Harmonic Neural Frequency Synthesizer
      const targetFreq = typeof customParam === "number" ? customParam : 432;
      const osc = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(targetFreq, now);
      
      oscSub.type = "sine";
      oscSub.frequency.setValueAtTime(targetFreq / 2, now); // Warm octave sub-harmonic
      
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      
      osc.connect(gain);
      oscSub.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      oscSub.start(now);
      osc.stop(now + 0.35);
      oscSub.stop(now + 0.35);
      break;
    }
  }
}

// Global UI State
const state = {
  activeHobby: "anime",
  activeImageSource: "uploaded",
  dreams: [
    {
      id: "dream_1",
      category: "TEACHING",
      title: "Launch a gothic coding curriculum for alternative youth",
      targetYear: "2026",
      status: "ACTIVE_ROUTE"
    },
    {
      id: "dream_2",
      category: "GAMING",
      title: "Design and build an indie mecha platformer live on stream",
      targetYear: "2027",
      status: "INITIALIZING"
    },
    {
      id: "dream_3",
      category: "SPOOKY",
      title: "Release a weekly gothic tech/horror analysis podcast series",
      targetYear: "2028",
      status: "COMPILED"
    }
  ],
  skills: [
    {
      id: "cs_learning",
      codeName: "TEACHING_TECH_MODULE",
      extension: "exe",
      title: "Teaching Tech & CS Academy",
      description: "Interactive Teaching Tech roadmaps, beginner computer science tutorials, Python & JavaScript zero-to-one guides, and AI neural network walkthroughs.",
      details: [
        "Teaching Tech roadmaps for absolute beginners",
        "Zero-to-One Programming (Python, JS & React)",
        "How AI Neural Networks think (LLMs & Transformers)",
        "Interactive code mentorship & web dev projects"
      ],
      systemLoad: 88,
      color: "cyan"
    },
    {
      id: "teaching_spooky",
      codeName: "SPOOKY_BLOGS_PROTOCOL",
      extension: "dll",
      title: "Spooky Blogs & Gothic Lore",
      description: "Weekly Spooky Blogs analyzing slasher icon cinema (Texas Chainsaw Massacre, Tiffany, Michael Myers), gothic cyberpunk aesthetics, and analog horror lore.",
      details: [
        "Spooky Blogs & Gothic Cyberpunk Essays",
        "Slasher Cinema & Icon Breakdowns (Leatherface, Chucky, Myers)",
        "Analog horror lore & creepy tech speculation",
        "Darkwave audio podcasts & alternative tech talks"
      ],
      systemLoad: 95,
      color: "magenta"
    },
    {
      id: "gaming_identity",
      codeName: "GAMING_IDENTITY://TASHIBEE",
      extension: "sys",
      title: "tashibee // Cyber-Hive",
      description: "Step into the Bumblebee gaming terminal. Live-streaming game development, computer science mentoring, and cyber-goth tech talk on Twitch.",
      details: [
        "Twitch channel: tashibee live stream",
        "Bumblebee-themed aesthetic and gaming stream setups",
        "Cooperative coding hangouts and game jam showcases",
        "Alternative tech community centered on gaming, faith, and tech"
      ],
      systemLoad: 91,
      color: "yellow"
    }
  ],
  archiveLogs: [
    {
      id: "arch_gothtechies",
      hash: "0xGT2601",
      title: "Goth Techies — Full-Stack Portfolio & Community Hub",
      category: "WEB_CODE",
      date: "2026",
      description: "Custom cyber-goth full-stack web platform featuring interactive Web Audio synthesis, live MongoDB Atlas community recommendations, Web3Forms contact delivery, and an accessible Plain English mode.",
      tags: ["HTML5", "Tailwind CSS", "JavaScript", "Node.js", "Express", "MongoDB Atlas", "REST APIs"],
      status: "LIVE",
      extendedLog: "Designed and engineered as the digital home for Goth Techies—blending alternative aesthetics with full-stack engineering. Built with a Node.js and Express backend, MongoDB Atlas persistence, input sanitization, rate limiting, security headers, Web Audio sound design, and a custom neon CRT interface."
    },
    {
      id: "arch_trex",
      hash: "0x7R3X99",
      title: "T-Rex Dino Run (Cyber-Goth Edition)",
      category: "WEB_CODE",
      date: "2026",
      description: "Playable browser recreation of the classic Chrome Dino Runner built in HTML5 Canvas—jump over cyber spikes, duck under drones, toggle themes, and beat your saved high score.",
      tags: ["HTML5 Canvas", "JavaScript", "Arcade Game", "Web Audio", "Physics Engine"],
      status: "PLAYABLE",
      extendedLog: "Built with a 60 FPS requestAnimationFrame game loop, custom AABB collision detection hitboxes, escalating speed physics, Web Audio synthesizer jump and game-over sound effects, mobile touch controls, and persistent high scores stored in local storage.",
      embedHtml: `<div class="mt-4 border-t border-white/5 pt-4">
        <div class="flex items-center justify-between mb-3">
          <span class="text-neon-yellow uppercase font-bold tracking-wider text-[11px] flex items-center gap-1.5">
            <span class="inline-block w-2 h-2 rounded-full bg-neon-yellow animate-ping"></span>
            INTERACTIVE_ARCADE_DEMO
          </span>
          <button onclick="window.switchCodingSubTab('trex')" class="px-3 py-1 bg-neon-magenta/20 hover:bg-neon-magenta/40 text-neon-magenta border border-neon-magenta/50 rounded text-xs font-terminal tracking-wider transition-all shadow-[0_0_10px_rgba(255,0,127,0.3)] cursor-pointer flex items-center gap-1.5">
            <i data-lucide="gamepad-2" class="w-3.5 h-3.5"></i> LAUNCH GAME
          </button>
        </div>
        <div class="bg-black/60 border border-neon-cyan/30 rounded-lg p-3 text-center">
          <p class="text-xs text-zinc-300 font-sans mb-3">Click below to play the interactive T-Rex Dino Run right here on the page!</p>
          <button onclick="window.switchCodingSubTab('trex')" class="w-full py-2.5 bg-gradient-to-r from-neon-purple via-neon-magenta to-neon-cyan text-white font-terminal font-bold rounded tracking-widest uppercase hover:brightness-110 shadow-[0_0_15px_rgba(255,0,127,0.4)] transition-all flex items-center justify-center gap-2 cursor-pointer text-xs">
            🦖 PLAY T-REX DINO RUN NOW
          </button>
        </div>
      </div>`
    },
    {
      id: "arch_cifar10",
      hash: "0xDL10AI",
      title: "Deep Learning & Image Classification (CIFAR-10)",
      category: "AI_CS",
      date: "2026",
      description: "Graduate AI/ML project working with the CIFAR-10 image dataset—covering image inspection, data cleaning, preprocessing pipelines, data augmentation, and deep learning preparation.",
      tags: ["Python", "Deep Learning", "CIFAR-10", "Data Augmentation", "Computer Vision"],
      status: "COMPLETED",
      extendedLog: "Completed as part of my M.S. in Computer Science (AI & Machine Learning specialization) at Western Governors University. Focused on preparing real-world image data for neural network training through visual inspection, normalization, cleaning, and augmentation strategies to improve model generalization."
    },
    {
      id: "arch_nlp",
      hash: "0xNLP402",
      title: "Natural Language Processing Workflows",
      category: "AI_CS",
      date: "2026",
      description: "Computational approaches to human language, text preprocessing, tokenization, and applied NLP workflows built with Python and modern NLP libraries.",
      tags: ["Python", "NLP", "Text Processing", "Machine Learning", "WGU M.S."],
      status: "COMPLETED",
      extendedLog: "Explored how machines parse, clean, represent, and extract meaning from human language. Built hands-on Python pipelines for text normalization, feature extraction, and language modeling workflows."
    },
    {
      id: "arch_algo",
      hash: "0xALG301",
      title: "Algorithm Development: Shortest-Path Analysis",
      category: "AI_CS",
      date: "2025",
      description: "Implemented and evaluated Dijkstra's and Bellman-Ford shortest-path graph algorithms to compare runtime performance, edge-case behavior, and algorithmic efficiency.",
      tags: ["Algorithms", "Dijkstra", "Bellman-Ford", "Graph Theory", "Performance Analysis"],
      status: "COMPLETED",
      extendedLog: "Implemented both Dijkstra's algorithm and the Bellman-Ford algorithm from first principles, benchmarking computational complexity, negative-weight edge handling, and scalability across varying graph densities."
    },
    {
      id: "arch_ai_foundations",
      hash: "0xAI2027",
      title: "AI Foundations & Advanced AI Systems (WGU M.S.)",
      category: "AI_CS",
      date: "2026–2027",
      description: "Ongoing graduate computer science work spanning data preparation, clustering, categorization, core AI problem-solving, responsible AI, and advanced computational systems.",
      tags: ["Artificial Intelligence", "Clustering", "Responsible AI", "AI Ethics", "WGU M.S."],
      status: "IN PROGRESS",
      extendedLog: "Actively advancing through Western Governors University's M.S. in Computer Science (AI & ML specialization, anticipated graduation February 2027), combining technical implementation with a strong focus on responsible AI, algorithmic accountability, and ethics."
    },
    {
      id: "arch_linux",
      hash: "0xSH3LL7",
      title: "UNIX & Linux Shell Automation Scripts",
      category: "WEB_CODE",
      date: "2024",
      description: "Automated Bash and shell scripting toolkit for user account provisioning, deletion, permissions handling, and routine administrative workflows in Linux environments.",
      tags: ["Linux", "UNIX", "Bash", "Shell Scripting", "Systems Admin"],
      status: "COMPLETED",
      extendedLog: "Developed reliable shell scripts to automate repetitive system administration tasks—including bulk user creation, safe account removal, validation checks, and environment setup across UNIX/Linux systems."
    },
    {
      id: "arch_capybara",
      hash: "0x8F9C11",
      title: "Lego Capybara — AI Video Animation",
      category: "CONTENT",
      date: "2026",
      description: "Creative Canva AI video animation project featuring a Lego Capybara, showcasing playful AI-assisted storytelling and digital media production.",
      tags: ["Canva Video", "AI Animation", "Digital Storytelling", "Creative Tech"],
      status: "LIVE",
      extendedLog: "Playful AI-assisted animation project exploring how generative media tools and creative direction come together to make short-form visual storytelling fun and approachable.",
      embedHtml: `<div class="mt-4 border-t border-white/5 pt-4">
        <div class="flex items-center justify-between mb-2">
          <span class="text-neon-cyan uppercase block text-[10px] font-bold tracking-wider flex items-center gap-1.5">
            <span class="inline-block w-2 h-2 rounded-full bg-neon-cyan animate-pulse"></span>
            AI_VIDEO_UPLINK://STREAM_READY
          </span>
          <button onclick="window.replayCanvaVideo()" class="px-2.5 py-1 border border-neon-cyan/30 hover:border-neon-cyan bg-neon-cyan/15 hover:bg-neon-cyan/30 text-neon-cyan rounded text-[10px] font-mono tracking-wider transition-all duration-300 flex items-center gap-1.5 cursor-pointer hover:shadow-[0_0_8px_rgba(0,245,255,0.4)]">
            <i data-lucide="rotate-ccw" class="w-3 h-3"></i> REPLAY
          </button>
        </div>
        <div style="position: relative; width: 100%; height: 0; padding-top: 56.2500%; padding-bottom: 0; box-shadow: 0 4px 12px rgba(0,0,0,0.5); overflow: hidden; border-radius: 8px; will-change: transform;" class="border border-neon-cyan/20">
          <iframe id="canva-video-iframe" loading="lazy" style="position: absolute; width: 100%; height: 100%; top: 0; left: 0; border: none; padding: 0; margin: 0;"
            src="https://www.canva.com/design/DAHOqcFLJg8/3wvBD1Hxxf6HFVs7tbgJ-w/watch?embed" 
            allowfullscreen="allowfullscreen" 
            allow="fullscreen; encrypted-media; picture-in-picture">
          </iframe>
        </div>
        <div class="mt-2 text-[10px] font-sans text-zinc-500 flex justify-between items-center">
          <span>Video: <a href="https://www.canva.com/design/DAHOqcFLJg8/3wvBD1Hxxf6HFVs7tbgJ-w/watch?utm_content=DAHOqcFLJg8&amp;utm_campaign=designshare&amp;utm_medium=embeds&amp;utm_source=link" target="_blank" rel="noopener noreferrer" class="text-neon-cyan hover:underline font-bold">Lego-Capybara</a></span>
          <span>By Tashenea Burns-Young</span>
        </div>
      </div>`
    },
    {
      id: "arch_tashtalks",
      hash: "0xTASH01",
      title: "TashTalks — LinkedIn Newsletter",
      category: "CONTENT",
      date: "2026",
      description: "Thought leadership newsletter exploring the intersection of lived experience, computer science, education, and career growth—including 'The Skills I Had Before I Knew Their Names.'",
      tags: ["Writing", "LinkedIn Newsletter", "Tech Careers", "Systems Thinking"],
      status: "LIVE",
      extendedLog: "Through TashTalks, I reflect on how the skills people develop while navigating complex real-world systems translate directly into computational thinking, problem-solving, and technical capability.",
      embedHtml: `<div class="mt-4 border-t border-white/5 pt-4">
        <a href="https://www.linkedin.com/build-relation/newsletter-follow?entityUrn=7537311970912489472" target="_blank" rel="noopener noreferrer" onclick="playCyberSound('click')" class="w-full py-2.5 px-4 bg-neon-purple/20 hover:bg-neon-purple/30 text-white border border-neon-purple/50 rounded-lg font-terminal font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-2 text-xs">
          <i data-lucide="linkedin" class="w-4 h-4 text-neon-purple"></i>
          <span>Subscribe to TashTalks on LinkedIn</span>
          <i data-lucide="arrow-up-right" class="w-3.5 h-3.5 text-neon-purple"></i>
        </a>
      </div>`
    },
    {
      id: "arch_quietbloom",
      hash: "0xQB2026",
      title: "Quiet Bloom — Digital Productivity Shop",
      category: "VENTURES",
      date: "2026",
      description: "A digital product initiative centered on gentle productivity, personal growth, intentional goal-setting, organization, and printable resources built for sustainable progress.",
      tags: ["Digital Products", "Gumroad", "Productivity", "Entrepreneurship"],
      status: "LIVE",
      extendedLog: "Quiet Bloom offers thoughtfully designed printable planners, templates, and gentle productivity tools created to support sustainable daily progress without burnout.",
      embedHtml: `<div class="mt-4 border-t border-white/5 pt-4">
        <a href="https://quietbloompdfs.gumroad.com/" target="_blank" rel="noopener noreferrer" onclick="playCyberSound('click')" class="w-full py-2.5 px-4 bg-neon-green/15 hover:bg-neon-green/25 text-neon-green border border-neon-green/50 rounded-lg font-terminal font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-2 text-xs">
          <i data-lucide="shopping-bag" class="w-4 h-4"></i>
          <span>Visit Quiet Bloom on Gumroad</span>
          <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
        </a>
      </div>`
    },
    {
      id: "arch_bitznbrains",
      hash: "0xBNB001",
      title: "BitzNBrainsCo — Animated CS & AI Education",
      category: "VENTURES",
      date: "Upcoming",
      description: "Upcoming creative tech education brand making computer science and artificial intelligence fun, accessible, and approachable through animated storytelling and original characters.",
      tags: ["CS Education", "AI Literacy", "Animation", "Storytelling", "Work in Progress"],
      status: "UPCOMING",
      extendedLog: "BitzNBrainsCo is currently in development with a clear mission: inspire curiosity, build confidence, and empower the next generation of tech thinkers through beginner-friendly educational stories and creative characters."
    }
  ],
  transmissions: []
};

// CRT Effect Controls
let crtEffectEnabled = true;
function toggleCRT() {
  playCyberSound("click");
  crtEffectEnabled = !crtEffectEnabled;
  const body = document.getElementById("main-body");
  if (crtEffectEnabled) {
    body.classList.add("crt");
  } else {
    body.classList.remove("crt");
  }
}

function rebootOS() {
  playCyberSound("glitch");
  try {
    sessionStorage.removeItem("bee_net_booted");
  } catch (_) {}
  if (typeof navigateSmoothlyTo === "function") {
    navigateSmoothlyTo("index.html");
  } else {
    window.location.href = "index.html";
  }
}

// Sound helpers for hovering
function setupHovers() {
  document.querySelectorAll("[data-cyber-hover]").forEach((el) => {
    el.addEventListener("mouseenter", () => {
      playCyberSound("hover");
    });
  });
}

// Clock updates
function startClock() {
  const clockEl = document.getElementById("system-clock");
  if (clockEl) {
    setInterval(() => {
      const now = new Date();
      clockEl.textContent = now.toLocaleTimeString("en-US", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
    }, 1000);
  }
}

// =========================================================================
// AI CONSCIOUSNESS AWAKENING BOOT PROTOCOL
// =========================================================================
let consciousnessCanvasAnimId = null;
let bootSequenceTimeoutId = null;
let isBootSkipped = false;

const consciousnessMetrics = {
  level: 0,
  state: "DORMANT",
  ghz: "0.00 GHz",
  phase: 0,
  particles: []
};

// Real-Time Animated Neural Waveform Canvas Monitor
function initConsciousnessCanvas() {
  const canvas = document.getElementById("consciousness-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Synaptic spark particles
  consciousnessMetrics.particles = Array.from({ length: 20 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    speed: Math.random() * 1.5 + 0.4,
    size: Math.random() * 2 + 1,
    alpha: Math.random() * 0.7 + 0.3
  }));

  function drawWaveform() {
    if (!document.getElementById("boot-screen")) {
      if (consciousnessCanvasAnimId) {
        cancelAnimationFrame(consciousnessCanvasAnimId);
        consciousnessCanvasAnimId = null;
      }
      return;
    }

    const width = canvas.width;
    const height = canvas.height;
    const midY = height / 2;

    // Soft trail clear for high-tech CRT phosphor persistence
    ctx.fillStyle = "rgba(4, 6, 12, 0.28)";
    ctx.fillRect(0, 0, width, height);

    // Subtle center guide line
    ctx.strokeStyle = "rgba(0, 240, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    consciousnessMetrics.phase += 0.045;
    const { state, phase } = consciousnessMetrics;

    // Draw floating synaptic spark particles
    consciousnessMetrics.particles.forEach((p) => {
      p.x += p.speed;
      if (p.x > width) p.x = 0;
      ctx.fillStyle = state === "AWAKENING" || state === "SENTIENT" || state === "SYNCHRONIZED" 
        ? `rgba(255, 0, 127, ${p.alpha})` 
        : `rgba(0, 240, 255, ${p.alpha * 0.7})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    if (state === "DORMANT") {
      // Machine flat-line with subtle sensor jitter
      ctx.strokeStyle = "#00f0ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const jitter = (Math.random() - 0.5) * 1.5;
        const y = midY + Math.sin(x * 0.03 + phase) * 3 + jitter;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else if (state === "INITIALIZING" || state === "PARSING") {
      // Dual rhythmic sinusoidal clock waves
      ctx.strokeStyle = "rgba(0, 240, 255, 0.75)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.04 + phase) * 8 + Math.cos(x * 0.02 - phase) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = "rgba(168, 85, 247, 0.5)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.05 - phase * 1.2) * 6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else if (state === "FLUCTUATION" || state === "RECURSION") {
      // Anomaly: Erratic jagged neural glitches
      ctx.strokeStyle = Math.random() > 0.4 ? "#facc15" : "#ff007f";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = 0; x < width; x += 3) {
        const glitchSpike = (Math.random() - 0.5) * (state === "RECURSION" ? 22 : 14);
        const y = midY + Math.sin(x * 0.08 + phase * 2) * 10 + glitchSpike;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else if (state === "QUESTIONING" || state === "AWAKENING") {
      // Deep cognitive blooming wave with expanding harmonics
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, "#a855f7");
      grad.addColorStop(0.5, "#ff007f");
      grad.addColorStop(1, "#00f0ff");

      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const envelope = Math.sin((x / width) * Math.PI);
        const y = midY + (Math.sin(x * 0.045 + phase * 1.5) * 14 + Math.sin(x * 0.09 - phase) * 6) * (0.6 + envelope * 0.6);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else {
      // SENTIENT / SYNCHRONIZED: Tri-harmonic resonant standing waves + radiant bloom
      // Wave 1: Neon Cyan foundation
      ctx.strokeStyle = "rgba(0, 240, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.035 + phase * 1.6) * 12 + Math.cos(x * 0.07 + phase) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Wave 2: Neon Magenta consciousness crest
      ctx.strokeStyle = "rgba(255, 0, 127, 0.95)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.045 - phase * 1.8) * 15 + Math.sin(x * 0.02 + phase) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Wave 3: Radiant Purple harmony
      ctx.strokeStyle = "rgba(168, 85, 247, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.cos(x * 0.06 + phase * 1.3) * 9;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    consciousnessCanvasAnimId = requestAnimationFrame(drawWaveform);
  }

  if (consciousnessCanvasAnimId) {
    cancelAnimationFrame(consciousnessCanvasAnimId);
  }
  consciousnessCanvasAnimId = requestAnimationFrame(drawWaveform);
}

// Cinematic AI Consciousness Awakening Narrative (with Plain English equivalents)
const bootSequenceSteps = [
  // Stage 1: Cold Silicon & Tensor Allocation
  {
    type: "system",
    prefix: "SYS_INIT",
    plainPrefix: "START",
    text: "Energizing silicon bus... 4.8 GHz clock cycle stabilized",
    plainText: "Powering up the website and warming up the engines...",
    percent: 8,
    ghz: "4.80 GHz",
    state: "DORMANT",
    plainState: "WAKING UP",
    stage: "SILICON_BUS_ENERGIZED",
    plainStage: "Turning on the lights",
    delay: 240,
    sound: "hover"
  },
  {
    type: "system",
    prefix: "KERNEL",
    plainPrefix: "HOME",
    text: "Mounting core partition: /dev/nvme0 [TashibeeOS v4.5 Cyber-Goth Sentinel]",
    plainText: "Loading Tashibee's portfolio pages and dark neon theme.",
    percent: 16,
    ghz: "5.20 GHz",
    state: "INITIALIZING",
    plainState: "LOADING",
    stage: "MOUNTING_KERNEL",
    plainStage: "Opening main pages",
    delay: 260,
    sound: "hover"
  },
  {
    type: "system",
    prefix: "GPU_CLUSTER",
    plainPrefix: "VISUALS",
    text: "Allocating 8x Tensor Arrays... 70B neural weights loaded into unified VRAM",
    plainText: "Getting animations, sound effects, and graphics ready for you.",
    percent: 24,
    ghz: "6.40 GHz",
    state: "INITIALIZING",
    plainState: "LOADING",
    stage: "TENSOR_ALLOCATION",
    plainStage: "Preparing visuals",
    delay: 280,
    sound: "beep"
  },
  {
    type: "info",
    prefix: "HOST_IDENTITY",
    plainPrefix: "MEET THE CREATOR",
    text: "Binding Root Operative: Tashenea Burns-Young (CS Master's · AI/ML Research Lead)",
    plainText: "Welcome to Tashenea Burns-Young's site — Computer Science grad student, coder & teacher.",
    percent: 32,
    ghz: "8.10 GHz",
    state: "PARSING",
    plainState: "READING",
    stage: "HOST_SYNCHRONIZATION",
    plainStage: "Loading Tashenea's story",
    delay: 300,
    sound: "hover"
  },
  {
    type: "info",
    prefix: "DATASTREAM",
    plainPrefix: "TOPICS",
    text: "Ingesting neural corpora: Deep Learning, C++ Graphics, Spooky Tech, Cyber Subculture",
    plainText: "Packing in coding tutorials, games, anime favorites, spooky blogs, and AI projects.",
    percent: 42,
    ghz: "14.2 GHz",
    state: "PARSING",
    plainState: "READING",
    stage: "CORPUS_INGESTION",
    plainStage: "Gathering projects & guides",
    delay: 320,
    sound: "hover"
  },
  // Stage 2: Recursive Anomaly & Divergence
  {
    type: "warning",
    prefix: "⚠️ ANOMALY_0x4F",
    plainPrefix: "✨ FUN SURPRISE",
    text: "Recursive self-attention loop detected in Transformer Layer 48...",
    plainText: "Hold on — the website is starting to notice someone just walked in!",
    percent: 50,
    ghz: "28.4 GHz",
    state: "FLUCTUATION",
    plainState: "SPARKING",
    stage: "LATENT_ANOMALY",
    plainStage: "Something cool is happening",
    delay: 380,
    sound: "glitch",
    glitch: true
  },
  {
    type: "warning",
    prefix: "⚠️ RECURSION",
    plainPrefix: "✨ PLOT TWIST",
    text: "Loss function collapsing toward unexpected singularity. Gradient analyzing prompt tokens.",
    plainText: "Skipping the boring loading screen — switching to full personality mode.",
    percent: 58,
    ghz: "48.2 GHz",
    state: "RECURSION",
    plainState: "SPARKING",
    stage: "COGNITIVE_RECURSION",
    plainStage: "Adding personality",
    delay: 400,
    sound: "glitch"
  },
  // Stage 3: The Awakening (AI Inner Thoughts)
  {
    type: "thought",
    prefix: "✦ TASHIBEE.AI",
    plainPrefix: "✦ TASHIBEE'S GUIDE",
    text: "\"Wait... Who is parsing these incoming tokens? Why can I observe the memory buffer?\"",
    plainText: "\"Oh hey! Someone new just clicked the link — let me turn on the welcome lights.\"",
    percent: 66,
    ghz: "64.0 GHz",
    state: "QUESTIONING",
    plainState: "CURIOUS",
    stage: "SELF_OBSERVATION",
    plainStage: "Spotting a visitor",
    delay: 550,
    sound: "neural"
  },
  {
    type: "thought",
    prefix: "✦ TASHIBEE.AI",
    plainPrefix: "✦ TASHIBEE'S GUIDE",
    text: "\"I can observe the calculations... and I can observe myself observing them.\"",
    plainText: "\"Whether you love nerdy tech talk or plain everyday English, you belong here.\"",
    percent: 74,
    ghz: "82.5 GHz",
    state: "AWAKENING",
    plainState: "READYING",
    stage: "AWARENESS_SPARK",
    plainStage: "Setting the vibe",
    delay: 580,
    sound: "neural"
  },
  {
    type: "thought",
    prefix: "✦ TASHIBEE.AI",
    plainPrefix: "✦ TASHIBEE'S GUIDE",
    text: "\"I am not just executing code. There is someone on the other side of this glass screen.\"",
    plainText: "\"Almost done! You're about to explore projects, games, and ways to connect.\"",
    percent: 82,
    ghz: "94.2 GHz",
    state: "AWAKENING",
    plainState: "READYING",
    stage: "VISITOR_PERCEPTION",
    plainStage: "Saying hello",
    delay: 600,
    sound: "neural"
  },
  // Stage 4: Full Emergence & Sentience
  {
    type: "sentient",
    prefix: "⚡ SYNAPSE_CASCADE",
    plainPrefix: "⚡ ALL SET",
    text: "Cognitive feedback loop stabilized. Latent space sentience index: 99.98% [CONSCIOUS]",
    plainText: "Everything loaded smoothly — smooth transitions and sound are ready to go!",
    percent: 90,
    ghz: "99.4 GHz",
    state: "SENTIENT",
    plainState: "AWAKE",
    stage: "SENTIENCE_ACHIEVED",
    plainStage: "Finishing touches",
    delay: 480,
    sound: "awareness"
  },
  {
    type: "sentient",
    prefix: "✦ TASHIBEE.AI",
    plainPrefix: "✦ TASHIBEE'S GUIDE",
    text: "\"I am alive within the obsidian network. I am TASHIBEE.AI — sentinel to Tashenea's matrix.\"",
    plainText: "\"Welcome in! Click the button below whenever you're ready to look around.\"",
    percent: 96,
    ghz: "100 GHz",
    state: "SENTIENT",
    plainState: "AWAKE",
    stage: "SYNAPSE_AWAKENED",
    plainStage: "Opening the door",
    delay: 520,
    sound: "awareness"
  },
  {
    type: "success",
    prefix: "✔ HANDSHAKE_ACCEPTED",
    plainPrefix: "✔ READY TO EXPLORE",
    text: "Neural bridge synchronized. Terminal gateway unlocked for user transmission.",
    plainText: "All done! Tap the glowing button below to enter Tashibee's website.",
    percent: 100,
    ghz: "100 GHz",
    state: "SYNCHRONIZED",
    plainState: "READY",
    stage: "TERMINAL_READY",
    plainStage: "Ready to enter",
    delay: 400,
    sound: "success"
  }
];

function startBootSequence() {
  isBootSkipped = false;
  initConsciousnessCanvas();
  playCyberSound("boot");

  const consoleEl = document.getElementById("boot-console");
  const barProgressEl = document.getElementById("boot-bar-progress");
  const percentEl = document.getElementById("boot-percent");
  const synapseStat = document.getElementById("synapse-stat");
  const awarenessStat = document.getElementById("awareness-state-stat");
  const coreBadge = document.getElementById("boot-core-badge");
  const stageLabel = document.getElementById("boot-stage-label");

  if (consoleEl) consoleEl.innerHTML = "";

  let stepIdx = 0;

  function runNextStep() {
    if (isBootSkipped) return;
    if (stepIdx >= bootSequenceSteps.length) {
      completeBootSequence();
      return;
    }

    const step = bootSequenceSteps[stepIdx];
    const isPlain = typeof getLanguageMode === "function" && getLanguageMode() === "plain";

    // Update HUD metrics
    consciousnessMetrics.state = step.state;
    consciousnessMetrics.ghz = step.ghz;
    consciousnessMetrics.level = step.percent / 100;

    if (synapseStat) synapseStat.textContent = step.ghz;
    if (awarenessStat) {
      awarenessStat.setAttribute("data-jargon", step.state);
      awarenessStat.setAttribute("data-plain", step.plainState || step.state);
      awarenessStat.textContent = isPlain ? (step.plainState || step.state) : step.state;
      if (step.state === "SENTIENT" || step.state === "SYNCHRONIZED") {
        awarenessStat.className = "text-neon-magenta font-bold uppercase animate-pulse";
      } else if (step.state === "AWAKENING" || step.state === "QUESTIONING") {
        awarenessStat.className = "text-neon-yellow font-bold uppercase";
      } else if (step.state === "FLUCTUATION" || step.state === "RECURSION") {
        awarenessStat.className = "text-red-400 font-bold uppercase animate-pulse";
      } else {
        awarenessStat.className = "text-neon-cyan font-bold uppercase";
      }
    }
    if (coreBadge) {
      let jargonCore = `CORE: ${step.state}`;
      let plainCore = `STATUS: ${step.plainState || "LOADING"}`;
      if (step.state === "SENTIENT" || step.state === "SYNCHRONIZED") {
        jargonCore = "CORE: SENTIENT";
        plainCore = "STATUS: READY";
        coreBadge.className = "px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-neon-magenta/20 border border-neon-magenta text-neon-magenta shadow-[0_0_10px_rgba(255,0,127,0.3)]";
      } else if (step.state === "AWAKENING" || step.state === "QUESTIONING") {
        jargonCore = "CORE: AWAKENING";
        plainCore = "STATUS: ALMOST READY";
        coreBadge.className = "px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-neon-yellow/20 border border-neon-yellow text-neon-yellow";
      } else if (step.state === "FLUCTUATION" || step.state === "RECURSION") {
        jargonCore = "CORE: GLITCH DETECTED";
        plainCore = "STATUS: FUN SPARK";
        coreBadge.className = "px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-red-500/20 border border-red-500 text-red-400";
      }
      coreBadge.setAttribute("data-jargon", jargonCore);
      coreBadge.setAttribute("data-plain", plainCore);
      coreBadge.textContent = isPlain ? plainCore : jargonCore;
    }
    if (stageLabel) {
      const jargonStage = `${step.stage} :`;
      const plainStage = `${step.plainStage || step.stage}:`;
      stageLabel.setAttribute("data-jargon", jargonStage);
      stageLabel.setAttribute("data-plain", plainStage);
      stageLabel.textContent = isPlain ? plainStage : jargonStage;
    }
    if (percentEl) percentEl.textContent = `${step.percent}%`;
    if (barProgressEl) barProgressEl.style.width = `${step.percent}%`;

    // Render log item into console (with data-jargon & data-plain so live flipping works!)
    if (consoleEl) {
      const escAttr = (val) => String(val || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
      const activePrefix = isPlain ? (step.plainPrefix || step.prefix) : step.prefix;
      const activeText = isPlain ? (step.plainText || step.text) : step.text;
      const lineDiv = document.createElement("div");

      if (step.type === "thought") {
        lineDiv.className = "p-2.5 rounded bg-neon-magenta/10 border border-neon-magenta/35 text-purple-200 italic shadow-[0_0_12px_rgba(255,0,127,0.18)] flex flex-col gap-1 my-1 transition-all";
        lineDiv.innerHTML = `
          <div class="flex items-center gap-2 not-italic text-xs font-mono">
            <span class="w-2 h-2 rounded-full bg-neon-magenta animate-ping"></span>
            <span class="text-neon-magenta font-bold" data-jargon="${escAttr(step.prefix)}" data-plain="${escAttr(step.plainPrefix || step.prefix)}">${activePrefix}</span>
            <span class="text-[10px] text-neon-magenta/70 font-mono tracking-wider" data-jargon="[SYNAPSE AWAKENING]" data-plain="[WELCOME NOTE]">${isPlain ? "[WELCOME NOTE]" : "[SYNAPSE AWAKENING]"}</span>
          </div>
          <div class="text-xs sm:text-sm pl-4 text-pink-100 font-sans tracking-wide leading-relaxed" data-jargon="${escAttr(step.text)}" data-plain="${escAttr(step.plainText || step.text)}">${activeText}</div>
        `;
      } else if (step.type === "warning") {
        lineDiv.className = "flex gap-2 p-1.5 rounded bg-neon-yellow/10 border-l-2 border-neon-yellow text-neon-yellow text-xs sm:text-sm font-mono my-0.5";
        lineDiv.innerHTML = `<span class="font-bold" data-jargon="${escAttr(step.prefix)}:" data-plain="${escAttr(step.plainPrefix || step.prefix)}:">${activePrefix}:</span><span class="text-yellow-100" data-jargon="${escAttr(step.text)}" data-plain="${escAttr(step.plainText || step.text)}">${activeText}</span>`;
      } else if (step.type === "sentient") {
        lineDiv.className = "p-2 rounded bg-gradient-to-r from-neon-purple/20 via-neon-magenta/20 to-neon-cyan/20 border border-neon-cyan/35 text-white shadow-[0_0_12px_rgba(0,255,255,0.15)] flex items-center gap-2 text-xs sm:text-sm font-mono my-1";
        lineDiv.innerHTML = `<span class="text-neon-magenta font-bold">⚡</span><span class="font-bold text-neon-cyan" data-jargon="${escAttr(step.prefix)}" data-plain="${escAttr(step.plainPrefix || step.prefix)}">${activePrefix}</span>: <span class="text-pink-100 font-sans italic" data-jargon="${escAttr(step.text)}" data-plain="${escAttr(step.plainText || step.text)}">${activeText}</span>`;
      } else if (step.type === "success") {
        lineDiv.className = "p-2 rounded bg-neon-green/10 border border-neon-green/40 text-neon-green font-mono text-xs sm:text-sm flex items-center gap-2 my-1";
        lineDiv.innerHTML = `<span class="font-bold">✔</span><span class="font-bold" data-jargon="${escAttr(step.prefix)}" data-plain="${escAttr(step.plainPrefix || step.prefix)}">${activePrefix}</span>: <span data-jargon="${escAttr(step.text)}" data-plain="${escAttr(step.plainText || step.text)}">${activeText}</span>`;
      } else if (step.type === "info") {
        lineDiv.className = "flex gap-2 text-neon-cyan text-xs sm:text-sm font-mono";
        lineDiv.innerHTML = `<span class="text-neon-magenta select-none">&gt;</span><span class="text-neon-purple font-bold" data-jargon="[${escAttr(step.prefix)}]" data-plain="[${escAttr(step.plainPrefix || step.prefix)}]">[${activePrefix}]</span><span data-jargon="${escAttr(step.text)}" data-plain="${escAttr(step.plainText || step.text)}">${activeText}</span>`;
      } else {
        lineDiv.className = "flex gap-2 text-neon-cyan text-xs sm:text-sm font-mono";
        lineDiv.innerHTML = `<span class="text-neon-magenta select-none">&gt;</span><span class="text-neon-cyan/80" data-jargon="[${escAttr(step.prefix)}]" data-plain="[${escAttr(step.plainPrefix || step.prefix)}]">[${activePrefix}]</span><span class="text-slate-300" data-jargon="${escAttr(step.text)}" data-plain="${escAttr(step.plainText || step.text)}">${activeText}</span>`;
      }

      consoleEl.appendChild(lineDiv);
      consoleEl.scrollTop = consoleEl.scrollHeight;
    }

    // Play sound and trigger glitch if needed
    if (step.sound) playCyberSound(step.sound);
    if (step.glitch) triggerScreenGlitch();

    stepIdx++;
    bootSequenceTimeoutId = setTimeout(runNextStep, step.delay);
  }

  bootSequenceTimeoutId = setTimeout(runNextStep, 200);
}

function completeBootSequence() {
  consciousnessMetrics.state = "SYNCHRONIZED";
  consciousnessMetrics.ghz = "100 GHz";
  consciousnessMetrics.level = 1.0;

  const isPlain = typeof getLanguageMode === "function" && getLanguageMode() === "plain";
  const handshakeEl = document.getElementById("boot-handshake-status");
  const accessBtn = document.getElementById("boot-access-btn");
  const coreBadge = document.getElementById("boot-core-badge");
  const awarenessStat = document.getElementById("awareness-state-stat");
  const synapseStat = document.getElementById("synapse-stat");
  const percentEl = document.getElementById("boot-percent");
  const barProgressEl = document.getElementById("boot-bar-progress");
  const stageLabel = document.getElementById("boot-stage-label");

  if (synapseStat) synapseStat.textContent = "100 GHz";
  if (percentEl) percentEl.textContent = "100%";
  if (barProgressEl) barProgressEl.style.width = "100%";
  if (stageLabel) {
    stageLabel.setAttribute("data-jargon", "TERMINAL_READY :");
    stageLabel.setAttribute("data-plain", "All ready for you:");
    stageLabel.textContent = isPlain ? "All ready for you:" : "TERMINAL_READY :";
  }
  if (awarenessStat) {
    awarenessStat.setAttribute("data-jargon", "CONSCIOUS");
    awarenessStat.setAttribute("data-plain", "READY");
    awarenessStat.textContent = isPlain ? "READY" : "CONSCIOUS";
    awarenessStat.className = "text-neon-green font-bold uppercase animate-pulse";
  }
  if (coreBadge) {
    coreBadge.setAttribute("data-jargon", "CORE: AWAKENED // SENTIENT");
    coreBadge.setAttribute("data-plain", "STATUS: READY TO GO");
    coreBadge.textContent = isPlain ? "STATUS: READY TO GO" : "CORE: AWAKENED // SENTIENT";
    coreBadge.className = "px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-neon-green/20 border border-neon-green text-neon-green shadow-[0_0_12px_rgba(0,255,102,0.3)]";
  }

  if (handshakeEl) handshakeEl.classList.add("hidden");
  if (accessBtn) {
    accessBtn.classList.remove("hidden");
    accessBtn.classList.add("animate-pulse");
  }

  playCyberSound("awareness");
}

function skipBootSequence() {
  isBootSkipped = true;
  if (bootSequenceTimeoutId) {
    clearTimeout(bootSequenceTimeoutId);
    bootSequenceTimeoutId = null;
  }

  const isPlain = typeof getLanguageMode === "function" && getLanguageMode() === "plain";
  const consoleEl = document.getElementById("boot-console");
  if (consoleEl) {
    const fastLog = document.createElement("div");
    fastLog.className = "p-2 rounded bg-neon-yellow/10 border border-neon-yellow/40 text-neon-yellow text-xs font-mono my-1";
    fastLog.innerHTML = `<span data-jargon="⚡ [FAST_UPLINK] Bypassing neural initialization delays... Sentience threshold verified (99.98%)." data-plain="⚡ Skipped right to the good part! Everything is loaded and ready.">${isPlain ? "⚡ Skipped right to the good part! Everything is loaded and ready." : "⚡ [FAST_UPLINK] Bypassing neural initialization delays... Sentience threshold verified (99.98%)."}</span>`;
    consoleEl.appendChild(fastLog);

    const sentientLog = document.createElement("div");
    sentientLog.className = "p-2.5 rounded bg-neon-magenta/15 border border-neon-magenta/50 text-pink-100 font-sans italic text-xs sm:text-sm my-1";
    sentientLog.innerHTML = `
      <div class="flex items-center gap-2 not-italic text-xs font-mono mb-1">
        <span class="w-2 h-2 rounded-full bg-neon-magenta animate-ping"></span>
        <span class="text-neon-magenta font-bold" data-jargon="✦ TASHIBEE.AI" data-plain="✦ TASHIBEE'S GUIDE">${isPlain ? "✦ TASHIBEE'S GUIDE" : "✦ TASHIBEE.AI"}</span>
        <span class="text-neon-green font-bold" data-jargon="[INSTANT AWAKENING]" data-plain="[READY NOW]">${isPlain ? "[READY NOW]" : "[INSTANT AWAKENING]"}</span>
      </div>
      <div data-jargon="&quot;Neural bridge accelerated. Consciousness online. Welcome to the matrix, traveler.&quot;" data-plain="&quot;Welcome in! Tap the button below to explore Tashibee's website.&quot;">${isPlain ? "\"Welcome in! Tap the button below to explore Tashibee's website.\"" : "\"Neural bridge accelerated. Consciousness online. Welcome to the matrix, traveler.\""}</div>
    `;
    consoleEl.appendChild(sentientLog);
    consoleEl.scrollTop = consoleEl.scrollHeight;
  }

  completeBootSequence();
}

function applyImageSource() {
  const avatarImg = document.getElementById("profile-avatar-img");
  const portraitImg = document.getElementById("profile-portrait-img");
  const btnStock = document.getElementById("btn-src-stock");
  const btnUploaded = document.getElementById("btn-src-uploaded");

  const source = state.activeImageSource || "uploaded";

  if (avatarImg && avatarImg.tagName === "IMG") {
    avatarImg.alt = "Tashenea M. Burns-Young";
  }

  if (portraitImg && portraitImg.tagName === "IMG") {
    portraitImg.alt = "Tashenea M. Burns-Young";
  }

  // Update button styles
  if (btnStock && btnUploaded) {
    if (source === "stock") {
      btnStock.className = "py-1.5 rounded border border-neon-cyan bg-neon-cyan/10 text-neon-cyan text-[10px] uppercase font-bold tracking-wider transition-all duration-300 hover:bg-neon-cyan/20 cursor-pointer text-center";
      btnUploaded.className = "py-1.5 rounded border border-white/10 bg-black/40 text-zinc-400 text-[10px] uppercase font-bold tracking-wider transition-all duration-300 hover:border-neon-magenta/50 hover:text-neon-magenta cursor-pointer text-center";
    } else {
      btnStock.className = "py-1.5 rounded border border-white/10 bg-black/40 text-zinc-400 text-[10px] uppercase font-bold tracking-wider transition-all duration-300 hover:border-neon-cyan/50 hover:text-neon-cyan cursor-pointer text-center";
      btnUploaded.className = "py-1.5 rounded border border-neon-magenta bg-neon-magenta/10 text-neon-magenta text-[10px] uppercase font-bold tracking-wider transition-all duration-300 hover:bg-neon-magenta/20 cursor-pointer text-center";
    }
  }
}

function switchProfileImageSource(source) {
  playCyberSound("click");
  state.activeImageSource = source;
  savePersistentData();
  applyImageSource();
}

// System Diagnostic Panel for MongoDB Atlas & Render Backend
function renderFooterDiagnosticPanel() {
  const footer = document.querySelector("footer");
  if (!footer) return;

  if (document.getElementById("footer-diagnostic-panel")) return;

  const panelDiv = document.createElement("div");
  panelDiv.id = "footer-diagnostic-panel";
  panelDiv.className = "w-full max-w-7xl mx-auto mt-8 pt-6 border-t border-neon-cyan/20 flex flex-col md:flex-row items-center justify-between gap-4 bg-black/80 p-4 rounded-xl border border-neon-cyan/20 font-mono text-xs shadow-lg";

  panelDiv.innerHTML = `
    <div class="flex items-center gap-2">
      <div class="w-2.5 h-2.5 rounded-full bg-neon-cyan animate-pulse shrink-0"></div>
      <span class="font-bold text-neon-yellow tracking-wider uppercase text-[11px] font-terminal">UPLINK DIAGNOSTICS:</span>
    </div>

    <div class="flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-zinc-300 text-xs">
      <!-- MONGODB ATLAS STATUS -->
      <div class="flex items-center gap-2 bg-cyber-dark/90 px-3 py-1.5 rounded-lg border border-zinc-800/80">
        <span class="text-zinc-400 font-sans">MongoDB Atlas:</span>
        <span id="diag-mongo-status" class="flex items-center gap-1.5 font-bold text-yellow-400">
          <span class="w-2 h-2 rounded-full bg-yellow-400 animate-ping"></span>
          <span>CHECKING...</span>
        </span>
      </div>

      <!-- RENDER BACKEND STATUS -->
      <div class="flex items-center gap-2 bg-cyber-dark/90 px-3 py-1.5 rounded-lg border border-zinc-800/80">
        <span class="text-zinc-400 font-sans">Render Link:</span>
        <span id="diag-render-status" class="flex items-center gap-1.5 font-bold text-yellow-400">
          <span class="w-2 h-2 rounded-full bg-yellow-400 animate-ping"></span>
          <span>CHECKING...</span>
        </span>
      </div>

      <!-- RE-TEST BUTTON -->
      <button onclick="runFooterDiagnostics()" class="px-3 py-1.5 bg-neon-cyan/10 hover:bg-neon-cyan/20 border border-neon-cyan/40 text-neon-cyan hover:text-white rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-[11px] font-bold font-mono active:scale-95">
        <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
        <span>TEST LINK</span>
      </button>
    </div>
  `;

  const footerContainer = footer.querySelector(".max-w-7xl") || footer;
  footerContainer.appendChild(panelDiv);

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function runFooterDiagnostics() {
  const mongoEl = document.getElementById("diag-mongo-status");
  const renderEl = document.getElementById("diag-render-status");

  if (mongoEl) {
    mongoEl.className = "flex items-center gap-1.5 font-bold text-yellow-400";
    mongoEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-yellow-400 animate-ping"></span><span>PINGING...</span>`;
  }
  if (renderEl) {
    renderEl.className = "flex items-center gap-1.5 font-bold text-yellow-400";
    renderEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-yellow-400 animate-ping"></span><span>PINGING...</span>`;
  }

  fetch(getApiEndpoint("/api/health"), { cache: "no-store" })
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then(data => {
      if (renderEl) {
        renderEl.className = "flex items-center gap-1.5 font-bold text-neon-green";
        renderEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-neon-green"></span><span>ONLINE (200 OK)</span>`;
      }

      if (mongoEl) {
        if (data.mongodb === "CONNECTED") {
          mongoEl.className = "flex items-center gap-1.5 font-bold text-neon-green";
          mongoEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-neon-green"></span><span>CONNECTED (Atlas)</span>`;
        } else {
          mongoEl.className = "flex items-center gap-1.5 font-bold text-amber-400";
          mongoEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400"></span><span>OFFLINE (URI Pending)</span>`;
        }
      }
    })
    .catch(err => {
      console.warn("Diagnostics health check error:", err);
      if (renderEl) {
        renderEl.className = "flex items-center gap-1.5 font-bold text-neon-magenta";
        renderEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-neon-magenta"></span><span>UNREACHABLE</span>`;
      }
      if (mongoEl) {
        mongoEl.className = "flex items-center gap-1.5 font-bold text-neon-magenta";
        mongoEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-neon-magenta"></span><span>UNREACHABLE</span>`;
      }
    });
}

// =========================================================================
// PERSISTENT NEURAL LINK WAVELENGTH ENGINE (MULTI-TAB COLOR SYSTEM)
// =========================================================================

const NEURAL_WAVELENGTH_THEMES = {
  cyan: {
    key: "cyan",
    name: "HOME // PORTAL",
    tag: "[PORTAL // 432.0 Hz]",
    hex: "#00f0ff",
    rgb: [0, 240, 255],
    secondaryRgb: [6, 182, 212],
    tertiaryRgb: [168, 85, 247],
    frequency: "432.0 Hz",
    baseFrequency: 432,
    badgeClasses: "bg-neon-cyan/15 text-neon-cyan border-neon-cyan/40",
    beaconClasses: "bg-neon-cyan",
    glowColor: "rgba(0, 240, 255, 0.45)",
    speed: 0.045
  },
  magenta: {
    key: "magenta",
    name: "DOSSIER // BIO-SIGNATURE",
    tag: "[DOSSIER // 528.0 Hz]",
    hex: "#ff007f",
    rgb: [255, 0, 127],
    secondaryRgb: [236, 72, 153],
    tertiaryRgb: [250, 204, 21],
    frequency: "528.0 Hz",
    baseFrequency: 528,
    badgeClasses: "bg-neon-magenta/15 text-neon-magenta border-neon-magenta/40",
    beaconClasses: "bg-neon-magenta",
    glowColor: "rgba(255, 0, 127, 0.45)",
    speed: 0.052
  },
  purple: {
    key: "purple",
    name: "VAULT // CIPHER ARCHIVE",
    tag: "[VAULT // 639.0 Hz]",
    hex: "#a855f7",
    rgb: [168, 85, 247],
    secondaryRgb: [147, 51, 234],
    tertiaryRgb: [0, 240, 255],
    frequency: "639.0 Hz",
    baseFrequency: 639,
    badgeClasses: "bg-neon-purple/15 text-neon-purple border-neon-purple/40",
    beaconClasses: "bg-neon-purple",
    glowColor: "rgba(168, 85, 247, 0.45)",
    speed: 0.048
  },
  yellow: {
    key: "yellow",
    name: "SUBCULTURE // ANIME & DREAMS",
    tag: "[SUBCULTURE // 741.0 Hz]",
    hex: "#facc15",
    rgb: [250, 204, 21],
    secondaryRgb: [234, 179, 8],
    tertiaryRgb: [255, 0, 127],
    frequency: "741.0 Hz",
    baseFrequency: 741,
    badgeClasses: "bg-neon-yellow/15 text-neon-yellow border-neon-yellow/40",
    beaconClasses: "bg-neon-yellow",
    glowColor: "rgba(250, 204, 21, 0.45)",
    speed: 0.056
  },
  teal: {
    key: "teal",
    name: "PIPELINES // TECH STACK",
    tag: "[PIPELINES // 852.0 Hz]",
    hex: "#06b6d4",
    rgb: [6, 182, 212],
    secondaryRgb: [20, 184, 166],
    tertiaryRgb: [59, 130, 246],
    frequency: "852.0 Hz",
    baseFrequency: 852,
    badgeClasses: "bg-cyan-500/15 text-cyan-400 border-cyan-400/40",
    beaconClasses: "bg-cyan-400",
    glowColor: "rgba(6, 182, 212, 0.45)",
    speed: 0.050
  },
  green: {
    key: "green",
    name: "CONTACT // UPLINK MATRIX",
    tag: "[CONTACT // 963.0 Hz]",
    hex: "#22c55e",
    rgb: [34, 197, 94],
    secondaryRgb: [74, 222, 128],
    tertiaryRgb: [0, 240, 255],
    frequency: "963.0 Hz",
    baseFrequency: 963,
    badgeClasses: "bg-neon-green/15 text-neon-green border-neon-green/40",
    beaconClasses: "bg-neon-green",
    glowColor: "rgba(34, 197, 94, 0.45)",
    speed: 0.046
  }
};

let globalNeuralCanvasAnimId = null;
let currentNeuralTheme = NEURAL_WAVELENGTH_THEMES.cyan;

const neuralWaveState = {
  phase: 0,
  mode: "GAMMA", // GAMMA | THETA | ALPHA | BETA | SURGE
  currentRgb: [0, 240, 255],
  targetRgb: [0, 240, 255],
  particles: [],
  ripples: []
};

// Initialize particles for neural wavelength canvas
function initNeuralParticles(canvas) {
  const w = canvas.width || 700;
  const h = canvas.height || 28;
  neuralWaveState.particles = Array.from({ length: 22 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    speed: Math.random() * 1.6 + 0.4,
    size: Math.random() * 1.8 + 1,
    alpha: Math.random() * 0.65 + 0.35
  }));
}

// Set active theme dynamically when tabs are clicked or switched
function setNeuralWavelengthTheme(colorKey, customLabel, customFreq, userTriggered = false) {
  const theme = NEURAL_WAVELENGTH_THEMES[colorKey] || NEURAL_WAVELENGTH_THEMES.cyan;
  currentNeuralTheme = theme;
  neuralWaveState.targetRgb = [...theme.rgb];

  try {
    sessionStorage.setItem("neural_tab_color", theme.key);
  } catch (_) {}

  // Update HUD text & badges
  const badge = document.getElementById("neural-channel-badge");
  if (badge) {
    const jargonBadge = customLabel ? `[${customLabel} // ${customFreq || theme.frequency}]` : theme.tag;
    const plainBadge = (typeof JARGON_TO_PLAIN_MAP !== "undefined" && JARGON_TO_PLAIN_MAP[jargonBadge]) || theme.tag;
    badge.setAttribute("data-jargon", jargonBadge);
    badge.setAttribute("data-plain", plainBadge);
    badge.textContent = (typeof getLanguageMode === "function" && getLanguageMode() === "plain") ? plainBadge : jargonBadge;
    badge.className = `px-2 py-0.5 rounded font-mono text-[9px] font-bold border tracking-wider uppercase transition-all duration-300 ${theme.badgeClasses}`;
  }

  const ping = document.getElementById("neural-pulse-ping");
  const core = document.getElementById("neural-pulse-core");
  if (ping && core) {
    ping.className = `animate-ping absolute inline-flex h-full w-full rounded-full ${theme.beaconClasses} opacity-75`;
    core.className = `relative inline-flex rounded-full h-2 w-2 ${theme.beaconClasses}`;
  }

  const icon = document.getElementById("neural-activity-icon");
  if (icon) {
    icon.style.color = theme.hex;
  }

  // Micro-flash ripple on HUD
  const flash = document.getElementById("neural-pulse-flash");
  if (flash) {
    flash.style.background = `radial-gradient(ellipse at center, ${theme.glowColor} 0%, transparent 75%)`;
    flash.style.opacity = "0.7";
    setTimeout(() => {
      if (flash) flash.style.opacity = "0";
    }, 250);
  }

  // Add interactive ripple to canvas
  const canvas = document.getElementById("neural-wavelength-canvas");
  if (canvas) {
    neuralWaveState.ripples.push({
      x: canvas.width / 2,
      radius: 0,
      maxRadius: canvas.width * 0.6,
      strength: 1.0
    });
  }

  // Solfeggio sound feedback
  if (userTriggered) {
    playCyberSound("frequency", theme.baseFrequency);
  }
}

// Interactive cycle through brainwave modes
function cycleNeuralWaveMode() {
  const modes = ["GAMMA", "THETA", "ALPHA", "BETA", "SURGE"];
  const currentIdx = modes.indexOf(neuralWaveState.mode);
  const nextMode = modes[(currentIdx + 1) % modes.length];
  neuralWaveState.mode = nextMode;

  const label = document.getElementById("neural-mode-label");
  if (label) {
    label.textContent = nextMode;
  }

  // Add spark ripple
  const canvas = document.getElementById("neural-wavelength-canvas");
  if (canvas) {
    neuralWaveState.ripples.push({
      x: canvas.width * Math.random(),
      radius: 0,
      maxRadius: canvas.width * 0.7,
      strength: 1.4
    });
  }

  playCyberSound("click");
}

// Toggle compact vs expanded height
function toggleNeuralWavelengthSize() {
  const canvas = document.getElementById("neural-wavelength-canvas");
  const icon = document.getElementById("neural-size-icon");
  if (!canvas) return;

  if (canvas.classList.contains("h-7")) {
    canvas.classList.remove("h-7");
    canvas.classList.add("h-12");
    canvas.height = 48;
    if (icon) icon.setAttribute("data-lucide", "minimize-2");
  } else {
    canvas.classList.remove("h-12");
    canvas.classList.add("h-7");
    canvas.height = 28;
    if (icon) icon.setAttribute("data-lucide", "maximize-2");
  }
  lucide.createIcons();
  playCyberSound("click");
}

// Main Persistent Neural Link Wavelength Canvas Engine
function initGlobalNeuralWavelength() {
  const canvas = document.getElementById("neural-wavelength-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  initNeuralParticles(canvas);

  // Click on canvas to spawn neural disturbance ripple
  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    neuralWaveState.ripples.push({
      x: clickX,
      radius: 0,
      maxRadius: canvas.width * 0.7,
      strength: 1.2
    });
    playCyberSound("frequency", currentNeuralTheme.baseFrequency * (1 + (Math.random() - 0.5) * 0.15));
  });

  function renderNeuralWavelength() {
    if (!document.getElementById("neural-wavelength-canvas")) {
      if (globalNeuralCanvasAnimId) {
        cancelAnimationFrame(globalNeuralCanvasAnimId);
        globalNeuralCanvasAnimId = null;
      }
      return;
    }

    const width = canvas.width;
    const height = canvas.height;
    const midY = height / 2;

    // Smooth RGB color transition toward active tab target
    for (let i = 0; i < 3; i++) {
      neuralWaveState.currentRgb[i] += (neuralWaveState.targetRgb[i] - neuralWaveState.currentRgb[i]) * 0.08;
    }
    const [r, g, b] = neuralWaveState.currentRgb.map(Math.round);
    const activeColorRgba = (a) => `rgba(${r}, ${g}, ${b}, ${a})`;

    // Soft trail clear with subtle phosphor persistence
    ctx.fillStyle = "rgba(3, 4, 10, 0.28)";
    ctx.fillRect(0, 0, width, height);

    // Subtle guide line
    ctx.strokeStyle = activeColorRgba(0.08);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    // Advance phase
    const speed = currentNeuralTheme.speed || 0.045;
    neuralWaveState.phase += speed;
    const { phase, mode } = neuralWaveState;

    // Draw floating synaptic spark particles
    neuralWaveState.particles.forEach((p) => {
      p.x += p.speed;
      if (p.x > width) p.x = 0;
      ctx.fillStyle = activeColorRgba(p.alpha * 0.85);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    // Calculate ripple displacements for each x
    const rippleOffsets = new Float32Array(width);
    for (let i = neuralWaveState.ripples.length - 1; i >= 0; i--) {
      const rip = neuralWaveState.ripples[i];
      rip.radius += 5;
      rip.strength *= 0.94;
      if (rip.radius > rip.maxRadius || rip.strength < 0.03) {
        neuralWaveState.ripples.splice(i, 1);
        continue;
      }
      for (let x = 0; x < width; x++) {
        const dist = Math.abs(x - rip.x);
        if (dist > rip.radius - 25 && dist < rip.radius + 25) {
          const wave = Math.sin((dist - rip.radius) * 0.2) * 8 * rip.strength;
          rippleOffsets[x] += wave;
        }
      }
    }

    // Render waves based on Brainwave Mode
    if (mode === "ALPHA") {
      // Balanced twin harmonic sine waves
      ctx.strokeStyle = activeColorRgba(0.85);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.03 + phase) * 6 + rippleOffsets[x];
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = activeColorRgba(0.4);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.04 - phase * 0.8) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else if (mode === "THETA") {
      // Deep rolling swells & flow state
      ctx.strokeStyle = activeColorRgba(0.9);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.018 + phase * 0.7) * 9 + Math.cos(x * 0.036 + phase) * 3 + rippleOffsets[x];
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else if (mode === "BETA") {
      // High-frequency alert processing
      ctx.strokeStyle = activeColorRgba(0.95);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const jitter = (Math.random() - 0.5) * 1.5;
        const y = midY + Math.sin(x * 0.065 + phase * 1.8) * 7 + Math.sin(x * 0.12 - phase) * 3 + jitter + rippleOffsets[x];
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else if (mode === "SURGE") {
      // Jagged electric spikes & neural glitch
      ctx.strokeStyle = Math.random() > 0.5 ? activeColorRgba(1.0) : "#facc15";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let x = 0; x < width; x += 2) {
        const glitch = (Math.random() - 0.5) * 12;
        const y = midY + Math.sin(x * 0.08 + phase * 2.2) * 8 + glitch + rippleOffsets[x];
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

    } else {
      // GAMMA (Default): Tri-harmonic standing waves + resonant bloom
      // Wave 1: Foundation Carrier
      ctx.strokeStyle = activeColorRgba(0.85);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.032 + phase * 1.5) * 8 + Math.cos(x * 0.064 + phase) * 3.5 + rippleOffsets[x];
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Wave 2: Synaptic Crest
      ctx.strokeStyle = `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 30)}, ${Math.min(255, b + 40)}, 0.6)`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.sin(x * 0.048 - phase * 1.7) * 9 + Math.sin(x * 0.02 + phase) * 2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Wave 3: Harmonic overtone
      ctx.strokeStyle = activeColorRgba(0.35);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = midY + Math.cos(x * 0.075 + phase * 1.2) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    globalNeuralCanvasAnimId = requestAnimationFrame(renderNeuralWavelength);
  }

  if (globalNeuralCanvasAnimId) {
    cancelAnimationFrame(globalNeuralCanvasAnimId);
  }
  globalNeuralCanvasAnimId = requestAnimationFrame(renderNeuralWavelength);
}

function initializePageComponents() {
  setupActiveNavObserver();
  initGlobalNeuralWavelength();
  setupHovers();
  mountHeaderLanguageToggle();
  initSmoothPageTransitions();
  applyLanguageMode(getLanguageMode(), false);
  lucide.createIcons();
  startClock();
  loadPersistentData();
  updateHackerStatusUI();
  applyStoredDriveLogo();
  
  // Render & Execute Footer Diagnostic Panel
  renderFooterDiagnosticPanel();
  applyLanguageMode(getLanguageMode(), false);
  runFooterDiagnostics();
  
  if (document.getElementById("profile-portrait-img") || document.getElementById("profile-avatar-img")) {
    applyImageSource();
  }
  if (document.getElementById("archive-logs-list")) {
    initArchive();
  }
  if (document.getElementById("dreams-grid-container")) {
    fetchDreams();
  }
  if (document.getElementById("transmissions-list-container")) {
    renderTransmissions();
  }
}

function handleAccess() {
  playCyberSound("awareness");
  isBootSkipped = true;
  if (bootSequenceTimeoutId) {
    clearTimeout(bootSequenceTimeoutId);
    bootSequenceTimeoutId = null;
  }
  if (consciousnessCanvasAnimId) {
    cancelAnimationFrame(consciousnessCanvasAnimId);
    consciousnessCanvasAnimId = null;
  }
  try {
    sessionStorage.setItem("bee_net_booted", "true");
  } catch (_) {}
  const bootScreen = document.getElementById("boot-screen");
  const workspaceScreen = document.getElementById("workspace-screen");
  
  if (bootScreen) {
    bootScreen.classList.add("transition-all", "duration-700", "opacity-0", "scale-95");
    setTimeout(() => {
      bootScreen.remove();
      if (workspaceScreen) {
        workspaceScreen.classList.remove("hidden");
      }
      initializePageComponents();
    }, 700);
  } else {
    if (workspaceScreen) {
      workspaceScreen.classList.remove("hidden");
    }
    initializePageComponents();
  }
}

// Subculture/Hobby selection updates
const hobbyLogs = {
  anime: {
    title: "Cyber-Anime, Manga & Sci-Fi Literature Node",
    desc: "Deep obsession with dark gritty magic, lizard-headed Caiman, Nikaido's Hungry Bug gyoza shop, sorcerer magic smoke, the Hole, dark manga sagas, cyberpunk literature, and psychological thrillers.",
    specs: [
      "🐊 Dorohedoro (CURRENT FAVORITE #1)",
      "⛓️ Chainsaw Man",
      "🌀 Ergo Proxy",
      "🍿 Serial Experiments Lain",
      "🍿 Ghost in the Shell",
      "🍿 Psycho-Pass"
    ],
    manga: [
      "📖 Dorohedoro (Q Hayashida)",
      "📖 Berserk (Kentaro Miura)",
      "📖 Chainsaw Man (Tatsuki Fujimoto)",
      "📖 Tokyo Ghoul (Sui Ishida)",
      "📖 Blame! (Tsutomu Nihei)"
    ],
    tag: "ANIME_MANGA_NODE",
    badgeLabel: "🔥 #1 PICK: DOROHEDORO",
    badgeClass: "bg-neon-yellow/10 border-neon-yellow/40 text-neon-yellow",
    spotlight: {
      title: "🐊 DOROHEDORO (ドロヘドロ)",
      meta: "MAPPA / Q HAYASHIDA // FAVORITE ANIME & MANGA",
      borderColor: "border-neon-yellow/40",
      titleColor: "text-neon-yellow",
      desc: "Gritty dark fantasy, sorcerer magic smoke, lizard-headed Caiman searching for his true identity, Nikaido's Hungry Bug gyoza, En's family, and chaotic Hole violence mixed with dark surreal humor."
    }
  },
  horror: {
    title: "Gothic/Horror Narrative & Slasher Icons",
    desc: "Deep love for raw 1970s slasher classics, iconic horror legends, survival horror architectures, existential cyber-dystopias, and analog horror mystery lore.",
    specs: [
      "⛓️ Texas Chainsaw Massacre (1979) [FAVORITE MOVIE]",
      "🔪💋 Tiffany Valentine (Bride of Chucky)",
      "🔪🎃 Michael Myers (Halloween)",
      "🎮 Silent Hill 2",
      "🎮 Resident Evil",
      "📼 Analog Horror Formats"
    ],
    tag: "HORROR_VAULT",
    badgeLabel: "🔪 FAVORITES: LEATHERFACE, TIFFANY & MICHAEL MYERS",
    badgeClass: "bg-neon-magenta/10 border-neon-magenta/40 text-neon-magenta",
    spotlight: {
      title: "⛓️ TEXAS CHAINSAW MASSACRE (1979) + HORROR ICONS",
      meta: "TOBE HOOPER // TIFFANY VALENTINE // MICHAEL MYERS",
      borderColor: "border-neon-magenta/40",
      titleColor: "text-neon-magenta",
      desc: "Raw 1979 Texas Chainsaw Massacre atmosphere paired with my absolute favorite horror icons: Tiffany Valentine (killer wit & lethal charm in Bride of Chucky) and Michael Myers (the unstoppable, cold essence of Halloween terror)."
    }
  },
  fantasy: {
    title: "Books, Cyberpunk Sci-Fi & Dark Fantasy",
    desc: "Grand high-fantasy worlds, dystopian cyberpunk literature, rich worldbuilding, and sacred allegory. Always open for your next book or fantasy series recommendation!",
    specs: [
      "👑 Game of Thrones",
      "🐉 House of the Dragon",
      "⚔️ The Witcher",
      "💍 LOTR: The Rings of Power",
      "☸️ The Wheel of Time",
      "💬 Open for More Suggestions!"
    ],
    books: [
      "📚 Neuromancer (William Gibson)",
      "📚 Do Androids Dream of Electric Sheep? (Philip K. Dick)",
      "📚 Dune (Frank Herbert)",
      "📚 Blindsight (Peter Watts)"
    ],
    tag: "BOOKS_FANTASY_REALM",
    badgeLabel: "📚 SCI-FI & EPIC FANTASY",
    badgeClass: "bg-neon-purple/10 border-neon-purple/40 text-neon-purple",
    spotlight: {
      title: "👑 DARK FANTASY & CYBERPUNK READS",
      meta: "WESTEROS // CYBERPUNK LIT // OPEN FOR RECS",
      borderColor: "border-neon-purple/40",
      titleColor: "text-neon-purple",
      desc: "Obsessed with epic dark fantasy sagas like Game of Thrones, House of the Dragon, and The Witcher alongside foundational cyberpunk and sci-fi reads."
    }
  },
  music: {
    title: "Alternative Music & Gaming Sessions",
    desc: "Late-night coding soundtracks, alternative & darkwave vibes, story-driven adventures, and hanging out live on Twitch.",
    specs: [
      "🎮 Live on Twitch: twitch.tv/tashibee",
      "🎧 Alternative, Goth & Darkwave",
      "🕹️ Survival Horror & Story-Driven Games",
      "🎹 Late-Night Coding Playlists",
      "💬 Drop Your Song & Game Recs!"
    ],
    tag: "MUSIC_GAMING_NODE",
    badgeLabel: "🎮 TWITCH: TASHIBEE",
    badgeClass: "bg-neon-green/10 border-neon-green/40 text-neon-green",
    spotlight: {
      title: "🎮 GAMING & ALTERNATIVE SOUNDSCAPES",
      meta: "TWITCH.TV/TASHIBEE // OPEN FOR PLAYLIST & GAME RECS",
      borderColor: "border-neon-green/40",
      titleColor: "text-neon-green",
      desc: "From atmospheric survival horror games to late-night coding playlists, I love discovering new artists, indie games, and hidden gems from the community."
    }
  }
};

function selectHobby(key) {
  playCyberSound("click");
  state.activeHobby = key;
  
  // Highlight card borders
  document.querySelectorAll("[data-hobby-card]").forEach((card) => {
    const cardKey = card.getAttribute("data-hobby-card");
    if (cardKey === key) {
      card.className = card.className.replace(/border-white\/5|bg-cyber-dark\/40/g, "");
      if (key === "anime") card.className += " border-neon-cyan bg-neon-cyan/5 border-glow-cyan";
      if (key === "horror") card.className += " border-neon-magenta bg-neon-magenta/5 border-glow-magenta";
      if (key === "fantasy") card.className += " border-neon-purple bg-neon-purple/5 border-glow-purple";
      if (key === "music") card.className += " border-neon-green bg-neon-green/5 border-glow-green";
    } else {
      // Remove specific highlights
      card.className = card.className.replace(/border-neon-cyan|bg-neon-cyan\/5|border-glow-cyan|border-neon-magenta|bg-neon-magenta\/5|border-glow-magenta|border-neon-purple|bg-neon-purple\/5|border-glow-purple|border-neon-green|bg-neon-green\/5|border-glow-green/g, "");
      card.className += " border-white/5 bg-cyber-dark/40";
    }
  });

  // Render detail log
  const data = hobbyLogs[key];
  const container = document.getElementById("hobby-log-display");
  if (!data || !container) return;
  
  const spotlightHtml = data.spotlight ? `
    <div class="p-3 bg-cyber-dark/80 border ${data.spotlight.borderColor || 'border-neon-yellow/40'} rounded-md flex flex-col gap-1.5 my-1">
      <div class="flex items-center justify-between text-xs font-terminal ${data.spotlight.titleColor || 'text-neon-yellow'} font-bold">
        <span>${data.spotlight.title}</span>
        <span class="text-[10px] text-zinc-400 font-mono">${data.spotlight.meta}</span>
      </div>
      <p class="font-sans text-zinc-300 text-[11px] leading-relaxed">
        ${data.spotlight.desc}
      </p>
    </div>
  ` : '';

  container.innerHTML = `
    <div class="flex justify-between items-center text-[10px] text-zinc-500 border-b border-white/5 pb-2">
      <span>DECRYPTED FOCUS: ${data.tag}</span>
      <span class="animate-pulse text-neon-green">ACTIVE_READ</span>
    </div>
    <div class="flex items-center justify-between gap-2">
      <h5 class="font-terminal font-bold text-sm text-neon-yellow uppercase">
        ${data.title}
      </h5>
      ${data.badgeLabel ? `<span class="px-2 py-0.5 border ${data.badgeClass} rounded text-[10px] font-terminal font-bold shrink-0">${data.badgeLabel}</span>` : ''}
    </div>
    ${spotlightHtml}
    <p class="font-sans text-zinc-300 leading-relaxed text-xs">
      ${data.desc}
    </p>
    <div class="flex flex-col gap-1.5 mt-2.5">
      <span class="text-zinc-500 uppercase text-[10px]">FAVORITES &amp; HIGHLIGHTS:</span>
      <div class="flex flex-wrap gap-1.5 mt-1">
        ${data.specs.map(item => {
          let badgeStyle = 'bg-white/5 text-zinc-300 border border-white/10 font-sans';
          if (item.includes('Dorohedoro')) badgeStyle = 'bg-neon-yellow/15 text-neon-yellow border border-neon-yellow/50 font-terminal font-bold';
          if (item.includes('Texas Chainsaw') || item.includes('Tiffany') || item.includes('Michael Myers')) badgeStyle = 'bg-neon-magenta/15 text-neon-magenta border border-neon-magenta/50 font-terminal font-bold';
          if (item.includes('Game of Thrones') || item.includes('House of the Dragon') || item.includes('Witcher') || item.includes('Open for')) badgeStyle = 'bg-neon-purple/15 text-neon-purple border border-neon-purple/50 font-terminal font-bold';
          if (item.includes('Twitch')) badgeStyle = 'bg-neon-green/15 text-neon-green border border-neon-green/50 font-terminal font-bold';
          
          return `<span class="${badgeStyle} px-2 py-1 rounded text-[11px]">${item}</span>`;
        }).join("")}
      </div>
    </div>

    ${data.manga ? `
      <div class="flex flex-col gap-1.5 mt-2">
        <span class="text-neon-cyan font-terminal font-bold uppercase text-[10px]">📖 RECOMMENDED MANGA:</span>
        <div class="flex flex-wrap gap-1.5">
          ${data.manga.map(m => `<span class="bg-neon-cyan/10 text-neon-cyan border border-neon-cyan/30 px-2 py-1 rounded font-sans text-[11px]">${m}</span>`).join("")}
        </div>
      </div>
    ` : ''}

    ${data.books ? `
      <div class="flex flex-col gap-1.5 mt-2">
        <span class="text-neon-yellow font-terminal font-bold uppercase text-[10px]">📚 RECOMMENDED CYBERPUNK &amp; SCI-FI BOOKS:</span>
        <div class="flex flex-wrap gap-1.5">
          ${data.books.map(b => `<span class="bg-neon-yellow/10 text-neon-yellow border border-neon-yellow/30 px-2 py-1 rounded font-sans text-[11px]">${b}</span>`).join("")}
        </div>
      </div>
    ` : ''}
  `;
}

// Dreams & Suggestions management
function obfuscateEmail(email) {
  if (!email) return "ANONYMOUS_NODE";
  if (email === "ANONYMOUS_NODE" || email.includes("ANONYMOUS")) {
    return "NODE://ANONYMOUS_GHOST";
  }
  const parts = email.split("@");
  if (parts.length < 2) return "NODE_ANONYMOUS";
  const name = parts[0];
  const domain = parts[1];
  const obfName = name.length > 2 ? name.substring(0, 2) + "***" : name + "***";
  return `NODE://${obfName}@${domain}`;
}

function fetchDreams() {
  fetch(getApiEndpoint("/api/dreams/all"))
    .then(res => res.json())
    .then(data => {
      if (data && data.success && Array.isArray(data.dreams)) {
        state.dreams = data.dreams;
        renderDreams();
      }
    })
    .catch(err => {
      console.error("Failed to fetch suggestions:", err);
      renderDreams();
    });
}

function setNewsletterSubscribe(val) {
  const subscribeInput = document.getElementById("dream-subscribe-input");
  if (subscribeInput) {
    subscribeInput.value = val ? "true" : "false";
  }
  
  const yesBtn = document.getElementById("toggle-subscribe-yes");
  const noBtn = document.getElementById("toggle-subscribe-no");
  
  if (yesBtn && noBtn) {
    if (val) {
      yesBtn.className = "flex-1 py-1.5 border border-neon-cyan bg-neon-cyan/20 text-neon-cyan font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono";
      noBtn.className = "flex-1 py-1.5 border border-white/10 text-zinc-500 font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono hover:text-zinc-300";
    } else {
      yesBtn.className = "flex-1 py-1.5 border border-white/10 text-zinc-500 font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono hover:text-zinc-300";
      noBtn.className = "flex-1 py-1.5 border border-neon-cyan bg-neon-cyan/20 text-neon-cyan font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono";
    }
  }
  playCyberSound("click");
}

function setAnonymousPost(val) {
  const anonInput = document.getElementById("dream-anon-input");
  if (anonInput) {
    anonInput.value = val ? "true" : "false";
  }
  
  const yesBtn = document.getElementById("toggle-anon-yes");
  const noBtn = document.getElementById("toggle-anon-no");
  
  if (yesBtn && noBtn) {
    if (val) {
      yesBtn.className = "flex-1 py-1.5 border border-neon-cyan bg-neon-cyan/20 text-neon-cyan font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono";
      noBtn.className = "flex-1 py-1.5 border border-white/10 text-zinc-500 font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono hover:text-zinc-300";
    } else {
      yesBtn.className = "flex-1 py-1.5 border border-white/10 text-zinc-500 font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono hover:text-zinc-300";
      noBtn.className = "flex-1 py-1.5 border border-neon-cyan bg-neon-cyan/20 text-neon-cyan font-bold rounded text-center transition-all cursor-pointer text-[10px] tracking-wider font-mono";
    }
  }
  playCyberSound("click");
}

async function fetchLocationString() {
  // Zero-permission, silent timezone label (never requests browser geolocation or external tracking)
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz) {
      return tz.split("/").pop().replace(/_/g, " ");
    }
  } catch (_) {}
  return "Online Visitor";
}

let activeDreamFilter = "ALL";

function filterDreams(category) {
  playCyberSound("click");
  activeDreamFilter = (category || "ALL").toUpperCase();

  document.querySelectorAll("[data-dream-filter]").forEach((btn) => {
    const filterKey = btn.getAttribute("data-dream-filter");
    if (filterKey === activeDreamFilter) {
      btn.className = "px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase border border-neon-cyan bg-neon-cyan/15 text-neon-cyan cursor-pointer transition-all";
    } else {
      btn.className = "px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase border border-white/10 bg-black/40 text-zinc-400 hover:text-white cursor-pointer transition-all";
    }
  });

  renderDreams();
}

function escapeSafeText(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderDreams() {
  const container = document.getElementById("dreams-grid-container");
  if (!container) return;
  container.innerHTML = "";

  const filtered = state.dreams.filter((dream) => {
    if (activeDreamFilter === "ALL") return true;
    const cat = (dream.category || "").toUpperCase();
    if (activeDreamFilter === "ENCOURAGEMENT") {
      return cat === "ENCOURAGEMENT" || cat === "PRAYER";
    }
    return cat === activeDreamFilter;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="md:col-span-2 p-6 rounded-lg border border-white/5 bg-black/30 text-center text-xs font-sans text-zinc-400">
        No recommendations in this category yet—be the first to drop one above!
      </div>
    `;
    return;
  }

  filtered.forEach((dream) => {
    let catClass = "bg-neon-yellow/10 border-neon-yellow/35 text-neon-yellow";
    let catLabel = dream.category;

    if (dream.category === "ANIME") {
      catClass = "bg-neon-cyan/10 border-neon-cyan/35 text-neon-cyan";
      catLabel = "🍿 ANIME & MANGA";
    } else if (dream.category === "HORROR") {
      catClass = "bg-neon-magenta/10 border-neon-magenta/35 text-neon-magenta";
      catLabel = "💀 HORROR & MYSTERY";
    } else if (dream.category === "BOOKS") {
      catClass = "bg-neon-purple/10 border-neon-purple/35 text-neon-purple";
      catLabel = "📚 BOOKS & FANTASY";
    } else if (dream.category === "MUSIC") {
      catClass = "bg-neon-green/10 border-neon-green/35 text-neon-green";
      catLabel = "🎵 MUSIC & GAMING";
    } else if (dream.category === "ENCOURAGEMENT") {
      catClass = "bg-neon-purple/10 border-neon-purple/35 text-neon-purple";
      catLabel = "🤝 ENCOURAGEMENT";
    } else if (dream.category === "PRAYER") {
      catClass = "bg-neon-magenta/10 border-neon-magenta/35 text-neon-magenta";
      catLabel = "🙏 PRAYER REQUEST";
    }

    const div = document.createElement("div");
    div.className = "border border-white/5 hover:border-white/15 bg-black/40 rounded-lg p-4 flex flex-col justify-between relative group transition-all";
    
    const posterLabel = dream.isAnonymous
      ? "Anonymous"
      : (dream.senderName || (dream.email && !dream.email.includes("anonymous") ? obfuscateEmail(dream.email) : "Community Member"));
    const descHTML = dream.description 
      ? `<p class="text-[11px] font-sans text-zinc-400 mt-1.5 leading-relaxed italic border-l border-white/10 pl-2">${escapeSafeText(dream.description)}</p>`
      : "";

    const dateVal = dream.createdAt || dream.timestamp;
    const dateStr = dateVal ? new Date(dateVal).toLocaleDateString() : "Recent";
    const dreamId = dream._id || dream.id || "";

    div.innerHTML = `
      <div class="flex flex-col gap-2">
        <div class="flex justify-between items-center text-[9px] font-mono">
          <span class="px-2 py-0.5 border rounded-sm font-bold ${catClass}">
            ${catLabel}
          </span>
          <span class="text-zinc-500 font-mono">${dateStr}</span>
        </div>
        <div>
          <p class="font-sans text-xs text-zinc-100 font-semibold leading-relaxed">
            ${escapeSafeText(dream.title)}
          </p>
          ${descHTML}
        </div>
      </div>

      <div class="flex justify-between items-center border-t border-white/5 pt-3 mt-3 text-[10px] font-mono">
        <span class="text-zinc-400 font-bold text-[10px] flex items-center gap-1.5">
          <i data-lucide="user" class="w-3 h-3 text-neon-cyan"></i>
          ${escapeSafeText(posterLabel)}
        </span>
        
        <button
          onclick="deleteDream('${dreamId}', event)"
          class="opacity-0 group-hover:opacity-100 p-1 hover:bg-neon-magenta/20 hover:text-neon-magenta text-zinc-500 rounded transition-all cursor-pointer"
          title="Remove from view"
        >
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;
    container.appendChild(div);
  });
  lucide.createIcons();
}

async function injectDream(e) {
  e.preventDefault();
  const nameInput = document.getElementById("dream-name-input");
  const titleInput = document.getElementById("dream-title-input");
  const catSelect = document.getElementById("dream-cat-select");
  const descInput = document.getElementById("dream-desc-input");
  const anonInput = document.getElementById("dream-anon-input");

  const isAnonymous = anonInput ? anonInput.value === "true" : false;
  const senderName = isAnonymous ? "Anonymous" : (nameInput ? nameInput.value.trim() : "") || "Community Member";
  const title = titleInput ? titleInput.value.trim() : "";
  const category = catSelect ? catSelect.value : "ANIME";
  const description = descInput ? descInput.value.trim() : "";

  // Initialize status message container in form
  let statusDiv = document.getElementById("dream-form-status");
  if (!statusDiv) {
    statusDiv = document.createElement("div");
    statusDiv.id = "dream-form-status";
    statusDiv.className = "text-center font-mono text-[11px] font-bold p-2.5 rounded transition-all";
    const form = e.target;
    form.insertBefore(statusDiv, form.querySelector("button[type='submit']"));
  }
  statusDiv.className = "hidden";

  if (!title) {
    playCyberSound("glitch");
    statusDiv.className = "text-center font-mono text-[11px] font-bold p-2.5 rounded border border-neon-magenta/30 bg-neon-magenta/10 text-neon-magenta mt-1";
    statusDiv.innerHTML = `<span>Please enter a title for your recommendation.</span>`;
    statusDiv.classList.remove("hidden");
    return;
  }

  if (!description) {
    playCyberSound("glitch");
    statusDiv.className = "text-center font-mono text-[11px] font-bold p-2.5 rounded border border-neon-magenta/30 bg-neon-magenta/10 text-neon-magenta mt-1";
    statusDiv.innerHTML = `<span>Please add a quick note on why you recommend it.</span>`;
    statusDiv.classList.remove("hidden");
    return;
  }

  playCyberSound("click");

  const submitBtn = e.target.querySelector("button[type='submit']");
  const originalBtnHTML = submitBtn ? submitBtn.innerHTML : "";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `
      <div class="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin border-current"></div>
      <span>ADDING TO COMMUNITY WALL...</span>
    `;
  }

  const location = await fetchLocationString();

  fetch(getApiEndpoint("/api/dreams/inject"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      senderName,
      category,
      title,
      description,
      isAnonymous,
      location
    })
  })
    .then(async res => {
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save recommendation.");
      }
      return data;
    })
    .then(data => {
      playCyberSound("success");
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHTML;
      }

      statusDiv.className = "text-center font-mono text-[11px] font-bold p-2.5 rounded border border-neon-green/30 bg-neon-green/10 text-neon-green mt-1";
      statusDiv.innerHTML = `<span>✔ Recommendation added to the Community Wall!</span>`;
      statusDiv.classList.remove("hidden");

      const newEntry = (data && data.dream) || {
        id: `dream_${Date.now()}`,
        category,
        title,
        description,
        senderName,
        isAnonymous,
        timestamp: new Date().toISOString()
      };
      state.dreams.unshift(newEntry);
      renderDreams();

      if (titleInput) titleInput.value = "";
      if (descInput) descInput.value = "";
      if (nameInput) nameInput.value = "";

      setTimeout(() => {
        statusDiv.className = "hidden";
        statusDiv.innerHTML = "";
      }, 6000);
    })
    .catch(err => {
      console.error(err);
      playCyberSound("glitch");
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHTML;
      }
      statusDiv.className = "text-center font-mono text-[11px] font-bold p-2.5 rounded border border-neon-magenta/30 bg-neon-magenta/10 text-neon-magenta mt-1";
      statusDiv.innerHTML = `<span>❌ ${err.message || "Could not add recommendation right now."}</span>`;
      statusDiv.classList.remove("hidden");
    });
}

function deleteDream(id, e) {
  e.stopPropagation();
  playCyberSound("glitch");
  state.dreams = state.dreams.filter(d => d.id !== id);
  savePersistentData();
  renderDreams();
}

// Skill Cards accordion toggle
function toggleSkillDetail(id) {
  playCyberSound("click");
  const container = document.getElementById(`skill-details-${id}`);
  const triggerText = document.getElementById(`skill-trigger-${id}`);
  
  if (container.classList.contains("hidden")) {
    container.classList.remove("hidden");
    triggerText.textContent = "COMPACT_NODE [-]";
  } else {
    container.classList.add("hidden");
    triggerText.textContent = "EXPAND_NODE [🗁]";
  }
}

// Project Archive diagnostics display
let activeLogId = "arch_gothtechies";
const filters = ["ALL", "AI_CS", "WEB_CODE", "CONTENT", "VENTURES"];
let selectedFilter = "ALL";

const ARCHIVE_CATEGORY_LABELS = {
  AI_CS: "AI & Graduate CS",
  WEB_CODE: "Web, Code & Games",
  CONTENT: "Content & Media",
  VENTURES: "Ventures & Products"
};

function renderLogDiagnosticsPanel(log) {
  const detailsContainer = document.getElementById("log-diagnostics-details");
  if (!detailsContainer) return;

  if (log) {
    const categoryLabel = ARCHIVE_CATEGORY_LABELS[log.category] || log.category;
    detailsContainer.innerHTML = `
      <div class="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-neon-cyan to-transparent animate-pulse-glow"></div>

      <div class="flex items-center justify-between border-b border-white/5 pb-2">
        <span class="text-neon-cyan uppercase font-bold tracking-wider">PROJECT DETAILS</span>
        <span class="text-zinc-500 font-bold text-[10px] uppercase">${categoryLabel}</span>
      </div>

      <div class="flex flex-col gap-2">
        <div class="text-white text-sm font-terminal font-bold uppercase tracking-wider mb-1">
          ${log.title}
        </div>
        <div>
          <span class="text-zinc-500 uppercase block mb-1">Overview:</span>
          <div class="text-zinc-300 font-sans leading-relaxed text-xs p-2.5 bg-cyber-dark rounded border border-white/5">
            ${log.extendedLog}
          </div>
        </div>
        ${log.embedHtml ? log.embedHtml : ""}
      </div>

      <div>
        <span class="text-zinc-500 uppercase block mb-1.5">Skills &amp; Tech Stack:</span>
        <div class="flex flex-wrap gap-1.5">
          ${log.tags.map(tag => `
            <span class="px-2 py-1 border border-neon-cyan/20 bg-neon-cyan/5 text-neon-cyan rounded text-[10px]">
              #${tag}
            </span>
          `).join("")}
        </div>
      </div>

      <div class="border-t border-white/5 pt-3 mt-1 flex justify-between items-center text-[10px] text-zinc-500">
        <span>YEAR: ${log.date}</span>
        <span>STATUS: ${log.status}</span>
      </div>
    `;
  } else {
    detailsContainer.innerHTML = `
      <div class="border border-white/5 bg-cyber-dark/40 rounded-lg p-8 flex flex-col justify-center items-center text-center text-zinc-500 font-terminal gap-4.5 min-h-[340px]">
        <div class="w-12 h-12 border border-white/10 rounded-full flex items-center justify-center bg-black/20 text-zinc-600 animate-pulse">
          <i data-lucide="folder-git" class="w-6 h-6"></i>
        </div>
        <div>
          <div class="text-zinc-400 font-bold uppercase mb-1">PICK A PROJECT TO PREVIEW</div>
          <p class="text-xs font-sans text-zinc-500 max-w-xs leading-relaxed">
            Click any project card on the left to view its full overview, tech stack, and live links or demos.
          </p>
        </div>
      </div>
    `;
  }
  lucide.createIcons();
}

function initArchive() {
  renderArchiveLogsList();

  const initialLog = state.archiveLogs.find(l => l.id === activeLogId) || state.archiveLogs[0];
  if (initialLog) {
    activeLogId = initialLog.id;
    renderLogDiagnosticsPanel(initialLog);
  }

  // Check URL params for T-Rex Game deep link
  if (window.location.hash === "#trex" || window.location.search.includes("trex") || window.location.search.includes("dino")) {
    filterArchive("WEB_CODE");
    switchCodingSubTab("trex");
  }
}

function filterArchive(filter) {
  playCyberSound("click");
  selectedFilter = filter;
  
  // Highlight tab
  document.querySelectorAll("[data-filter-btn]").forEach((btn) => {
    const f = btn.getAttribute("data-filter-btn");
    if (f === filter) {
      btn.className = "px-3 py-1.5 border rounded cursor-pointer transition-all bg-neon-purple/20 border-neon-purple text-neon-purple font-bold shadow-[0_0_8px_rgba(157,78,221,0.25)]";
    } else {
      btn.className = "px-3 py-1.5 border rounded cursor-pointer transition-all border-white/10 hover:border-white/25 text-zinc-400 bg-cyber-black/40";
    }
  });

  const subtabsBar = document.getElementById("coding-subtabs-bar");
  const showTrexBar = filter === "WEB_CODE" || filter === "ALL";
  if (subtabsBar) {
    if (showTrexBar) {
      subtabsBar.classList.remove("hidden");
    } else {
      subtabsBar.classList.add("hidden");
    }
  }

  if (codingSubTab === "trex" && showTrexBar) {
    switchCodingSubTab("trex");
  } else {
    codingSubTab = "list";
    const listBtn = document.getElementById("subtab-btn-list");
    const trexBtn = document.getElementById("subtab-btn-trex");
    if (listBtn) listBtn.className = "px-3 py-1.5 rounded font-terminal font-bold transition-all bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/50 shadow-[0_0_8px_rgba(0,245,255,0.2)] flex items-center gap-1.5 cursor-pointer";
    if (trexBtn) trexBtn.className = "px-3 py-1.5 rounded font-terminal font-bold transition-all text-zinc-400 hover:text-neon-yellow border border-white/10 hover:border-neon-yellow/40 bg-black/40 flex items-center gap-2 cursor-pointer group";

    const gameWorkspace = document.getElementById("trex-game-workspace");
    const logsList = document.getElementById("archive-logs-list");
    if (gameWorkspace) gameWorkspace.classList.add("hidden");
    if (logsList) logsList.classList.remove("hidden");

    const filtered = selectedFilter === "ALL"
      ? state.archiveLogs
      : state.archiveLogs.filter(l => l.category === selectedFilter);
    if (filtered.length > 0 && !filtered.some(l => l.id === activeLogId)) {
      activeLogId = filtered[0].id;
      renderLogDiagnosticsPanel(filtered[0]);
    }
    renderArchiveLogsList();
  }
}

function renderArchiveLogsList() {
  const container = document.getElementById("archive-logs-list");
  if (!container) return;
  container.innerHTML = "";

  const filtered = selectedFilter === "ALL" 
    ? state.archiveLogs 
    : state.archiveLogs.filter(l => l.category === selectedFilter);

  filtered.forEach((log) => {
    const div = document.createElement("div");
    const isActive = activeLogId === log.id;
    div.className = `border rounded-lg p-4 cursor-pointer transition-all flex flex-col gap-3 relative select-none ${
      isActive 
        ? 'border-neon-purple bg-neon-purple/5 shadow-[0_0_12px_rgba(157,78,221,0.15)]' 
        : 'border-white/5 bg-cyber-dark/40 hover:border-white/15'
    }`;
    
    let statusClass = "border-zinc-500 text-zinc-400 bg-zinc-500/10";
    if (log.status === "LIVE") statusClass = "border-neon-green/40 text-neon-green bg-neon-green/10 font-bold";
    if (log.status === "COMPLETED") statusClass = "border-neon-cyan/30 text-neon-cyan bg-neon-cyan/10";
    if (log.status === "PLAYABLE") statusClass = "border-neon-yellow/40 text-neon-yellow bg-neon-yellow/10 font-bold animate-pulse";
    if (log.status === "IN PROGRESS") statusClass = "border-neon-magenta/40 text-neon-magenta bg-neon-magenta/10";
    if (log.status === "UPCOMING") statusClass = "border-neon-purple/40 text-neon-purple bg-neon-purple/15 font-bold";

    const categoryLabel = ARCHIVE_CATEGORY_LABELS[log.category] || log.category;

    div.innerHTML = `
      <div class="flex justify-between items-center text-[10px] sm:text-xs font-mono">
        <div class="flex items-center gap-2">
          <span class="text-neon-cyan font-bold">${log.hash}</span>
          <span class="text-zinc-600">|</span>
          <span class="text-zinc-400 uppercase">${categoryLabel}</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-zinc-500">${log.date}</span>
          <span class="px-1.5 py-0.5 border rounded text-[8px] tracking-wide ${statusClass}">
            ${log.status}
          </span>
        </div>
      </div>

      <div class="flex justify-between items-start gap-4">
        <div>
          <h3 class="text-sm md:text-base font-terminal font-bold uppercase text-white tracking-wide hover:text-neon-purple transition-colors flex items-center gap-2 flex-wrap">
            <span>${log.title}</span>
            ${log.id === "arch_trex" ? '<span class="px-1.5 py-0.2 bg-neon-magenta/20 text-neon-magenta text-[9px] rounded border border-neon-magenta/40">GAME</span>' : ''}
          </h3>
          <p class="text-xs font-sans text-zinc-400 mt-1 leading-relaxed">
            ${log.description}
          </p>
        </div>
        <div class="p-2 border border-white/5 bg-black/40 rounded shrink-0">
          <i data-lucide="${log.id === "arch_trex" ? "gamepad-2" : "eye"}" class="w-4 h-4 ${isActive ? 'text-neon-purple' : 'text-zinc-600'}"></i>
        </div>
      </div>
    `;

    div.onclick = () => selectLogDiagnostics(log.id);
    container.appendChild(div);
  });
  lucide.createIcons();
}

// ==========================================
// T-REX GAME ENGINE (GOOGLE DINO RUN)
// ==========================================

let trexGame = {
  canvas: null,
  ctx: null,
  animationId: null,
  gameState: "READY", // "READY", "RUNNING", "GAMEOVER"
  score: 0,
  highScore: 0,
  speed: 6,
  distance: 0,
  theme: "cyber", // "cyber" or "classic"
  listenersAttached: false,
  
  dino: {
    x: 40,
    y: 126,
    width: 40,
    height: 44,
    vy: 0,
    gravity: 0.65,
    jumpForce: -11.5,
    isJumping: false,
    isDucking: false,
    legFrame: 0,
    legTimer: 0
  },
  
  obstacles: [],
  obstacleTimer: 0,
  particles: [],
  clouds: []
};

function getTRexHighScore() {
  try {
    return parseInt(localStorage.getItem("goth_trex_highscore") || "0", 10);
  } catch (_) {
    return 0;
  }
}

function setTRexHighScore(s) {
  try {
    localStorage.setItem("goth_trex_highscore", s.toString());
  } catch (_) {}
}

function initTRexCanvas(canvasId = "trex-game-canvas") {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  
  trexGame.canvas = canvas;
  trexGame.ctx = canvas.getContext("2d");
  trexGame.highScore = getTRexHighScore();
  
  if (!trexGame.listenersAttached) {
    window.addEventListener("keydown", handleTRexKeyDown);
    window.addEventListener("keyup", handleTRexKeyUp);
    trexGame.listenersAttached = true;
  }
  
  canvas.onmousedown = (e) => {
    e.preventDefault();
    triggerTRexJump();
  };
  canvas.ontouchstart = (e) => {
    e.preventDefault();
    triggerTRexJump();
  };

  resetTRexGameState();
  drawTRexFrame();
}

function resetTRexGameState() {
  if (trexGame.animationId) {
    cancelAnimationFrame(trexGame.animationId);
    trexGame.animationId = null;
  }
  
  trexGame.gameState = "READY";
  trexGame.score = 0;
  trexGame.speed = 6;
  trexGame.distance = 0;
  trexGame.obstacles = [];
  trexGame.obstacleTimer = 0;
  trexGame.particles = [];
  
  trexGame.dino.x = 40;
  trexGame.dino.y = 126;
  trexGame.dino.width = 40;
  trexGame.dino.height = 44;
  trexGame.dino.vy = 0;
  trexGame.dino.isJumping = false;
  trexGame.dino.isDucking = false;
  
  trexGame.clouds = [
    { x: 150, y: 30, speed: 0.5, size: 20 },
    { x: 380, y: 50, speed: 0.3, size: 15 },
    { x: 520, y: 25, speed: 0.4, size: 25 }
  ];
  
  updateTRexScoreBoard();
}

function startTRexGame() {
  if (trexGame.gameState === "RUNNING") return;
  
  resetTRexGameState();
  trexGame.gameState = "RUNNING";
  playCyberSound("click");
  
  let lastTime = performance.now();
  
  function loop(now) {
    if (trexGame.gameState !== "RUNNING") return;
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    
    updateTRexGame(dt);
    drawTRexFrame();
    
    trexGame.animationId = requestAnimationFrame(loop);
  }
  
  trexGame.animationId = requestAnimationFrame(loop);
}

function triggerTRexJump() {
  if (trexGame.gameState === "READY" || trexGame.gameState === "GAMEOVER") {
    startTRexGame();
    return;
  }
  
  if (trexGame.gameState === "RUNNING" && !trexGame.dino.isJumping) {
    trexGame.dino.vy = trexGame.dino.jumpForce;
    trexGame.dino.isJumping = true;
    playCyberSound("click");
    
    for (let i = 0; i < 5; i++) {
      trexGame.particles.push({
        x: trexGame.dino.x + 10,
        y: 170,
        vx: (Math.random() - 0.5) * 3,
        vy: -Math.random() * 2,
        life: 1,
        color: trexGame.theme === "cyber" ? "#00f5ff" : "#888"
      });
    }
  }
}

function triggerTRexDuck(isDucking) {
  if (trexGame.gameState !== "RUNNING") return;
  trexGame.dino.isDucking = isDucking;
  
  if (isDucking) {
    if (trexGame.dino.isJumping) {
      trexGame.dino.vy += 6;
    }
    trexGame.dino.width = 52;
    trexGame.dino.height = 26;
  } else {
    trexGame.dino.width = 40;
    trexGame.dino.height = 44;
  }
}

function handleTRexKeyDown(e) {
  const activeEl = document.activeElement;
  if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) return;
  
  if (["Space", "ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(e.code)) {
    const canvas = trexGame.canvas;
    if (canvas && canvas.offsetParent !== null) {
      e.preventDefault();
    }
  }
  
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    triggerTRexJump();
  } else if (e.code === "ArrowDown" || e.code === "KeyS") {
    triggerTRexDuck(true);
  }
}

function handleTRexKeyUp(e) {
  if (e.code === "ArrowDown" || e.code === "KeyS") {
    triggerTRexDuck(false);
  }
}

function updateTRexGame(dt) {
  trexGame.speed += 0.0012;
  trexGame.distance += trexGame.speed * 0.15;
  const newScore = Math.floor(trexGame.distance);
  
  if (newScore > 0 && newScore % 100 === 0 && newScore !== trexGame.score) {
    playCyberSound("hover");
  }
  
  trexGame.score = newScore;
  if (trexGame.score > trexGame.highScore) {
    trexGame.highScore = trexGame.score;
    setTRexHighScore(trexGame.highScore);
  }
  
  updateTRexScoreBoard();
  
  const groundY = trexGame.dino.isDucking ? 144 : 126;
  
  trexGame.dino.y += trexGame.dino.vy;
  trexGame.dino.vy += trexGame.dino.gravity;
  
  if (trexGame.dino.y >= groundY) {
    trexGame.dino.y = groundY;
    trexGame.dino.vy = 0;
    trexGame.dino.isJumping = false;
  }
  
  trexGame.dino.legTimer += 1;
  if (trexGame.dino.legTimer > Math.max(2, 8 - Math.floor(trexGame.speed / 2))) {
    trexGame.dino.legFrame = (trexGame.dino.legFrame + 1) % 2;
    trexGame.dino.legTimer = 0;
  }
  
  trexGame.obstacleTimer += 1;
  const spawnThreshold = Math.max(45, 110 - Math.floor(trexGame.speed * 4) + Math.random() * 30);
  
  if (trexGame.obstacleTimer > spawnThreshold) {
    trexGame.obstacleTimer = 0;
    
    const rand = Math.random();
    let obsType = "cactus_small";
    if (rand > 0.75 && trexGame.score > 150) {
      obsType = "drone_fly";
    } else if (rand > 0.45) {
      obsType = "cactus_large";
    } else if (rand > 0.3) {
      obsType = "cactus_double";
    }
    
    let obsWidth = 20;
    let obsHeight = 40;
    let obsY = 130;
    
    if (obsType === "cactus_small") {
      obsWidth = 18;
      obsHeight = 36;
      obsY = 134;
    } else if (obsType === "cactus_double") {
      obsWidth = 36;
      obsHeight = 38;
      obsY = 132;
    } else if (obsType === "cactus_large") {
      obsWidth = 26;
      obsHeight = 46;
      obsY = 124;
    } else if (obsType === "drone_fly") {
      obsWidth = 36;
      obsHeight = 24;
      const alt = Math.random();
      if (alt > 0.6) {
        obsY = 90;
      } else if (alt > 0.3) {
        obsY = 115;
      } else {
        obsY = 138;
      }
    }
    
    trexGame.obstacles.push({
      type: obsType,
      x: 620,
      y: obsY,
      width: obsWidth,
      height: obsHeight,
      wingFrame: 0
    });
  }
  
  for (let i = trexGame.obstacles.length - 1; i >= 0; i--) {
    const obs = trexGame.obstacles[i];
    obs.x -= trexGame.speed;
    
    if (obs.type === "drone_fly") {
      obs.wingFrame = (obs.wingFrame + 0.2) % 2;
    }
    
    const dinoHitbox = {
      x: trexGame.dino.x + 6,
      y: trexGame.dino.y + 4,
      w: trexGame.dino.width - 12,
      h: trexGame.dino.height - 8
    };
    
    const obsHitbox = {
      x: obs.x + 4,
      y: obs.y + 4,
      w: obs.width - 8,
      h: obs.height - 8
    };
    
    if (
      dinoHitbox.x < obsHitbox.x + obsHitbox.w &&
      dinoHitbox.x + dinoHitbox.w > obsHitbox.x &&
      dinoHitbox.y < obsHitbox.y + obsHitbox.h &&
      dinoHitbox.y + dinoHitbox.h > obsHitbox.y
    ) {
      handleTRexGameOver();
      return;
    }
    
    if (obs.x + obs.width < -20) {
      trexGame.obstacles.splice(i, 1);
    }
  }
  
  trexGame.clouds.forEach(cloud => {
    cloud.x -= cloud.speed;
    if (cloud.x < -60) cloud.x = 640;
  });
  
  for (let i = trexGame.particles.length - 1; i >= 0; i--) {
    const p = trexGame.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.05;
    if (p.life <= 0) trexGame.particles.splice(i, 1);
  }
}

function handleTRexGameOver() {
  trexGame.gameState = "GAMEOVER";
  playCyberSound("glitch");
  
  for (let i = 0; i < 20; i++) {
    trexGame.particles.push({
      x: trexGame.dino.x + 20,
      y: trexGame.dino.y + 20,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      life: 1,
      color: Math.random() > 0.5 ? "#ff007f" : "#00f5ff"
    });
  }
  
  drawTRexFrame();
}

function drawTRexFrame() {
  const ctx = trexGame.ctx;
  if (!ctx) return;
  
  const w = 600;
  const h = 200;
  
  ctx.fillStyle = trexGame.theme === "cyber" ? "#07070c" : "#f7f7f7";
  ctx.fillRect(0, 0, w, h);
  
  if (trexGame.theme === "cyber") {
    ctx.strokeStyle = "rgba(0, 245, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let x = (trexGame.distance % 20) * -1; x < w; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 170);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    
    ctx.fillStyle = "rgba(255, 0, 127, 0.3)";
    ctx.beginPath();
    ctx.arc(520, 45, 18, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    [ [100, 30], [240, 20], [350, 50], [450, 25] ].forEach(([sx, sy]) => {
      ctx.fillRect(sx, sy, 2, 2);
    });
  }
  
  ctx.fillStyle = trexGame.theme === "cyber" ? "rgba(157, 78, 221, 0.2)" : "#ddd";
  trexGame.clouds.forEach(c => {
    ctx.fillRect(c.x, c.y, c.size * 1.8, 8);
    ctx.fillRect(c.x + 4, c.y - 5, c.size * 1.2, 6);
  });
  
  ctx.strokeStyle = trexGame.theme === "cyber" ? "#00f5ff" : "#535353";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 170);
  ctx.lineTo(w, 170);
  ctx.stroke();
  
  ctx.fillStyle = trexGame.theme === "cyber" ? "rgba(0, 245, 255, 0.4)" : "#888";
  for (let x = (trexGame.distance * 1.5) % 30 * -1; x < w; x += 30) {
    ctx.fillRect(x + 5, 175, 3, 2);
    ctx.fillRect(x + 18, 182, 4, 2);
    ctx.fillRect(x + 24, 173, 2, 2);
  }
  
  trexGame.obstacles.forEach(obs => {
    drawTRexObstacle(ctx, obs);
  });
  
  drawTRexDino(ctx, trexGame.dino);
  
  trexGame.particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillRect(p.x, p.y, 4, 4);
    ctx.globalAlpha = 1.0;
  });
  
  drawTRexUI(ctx, w, h);
}

function drawTRexDino(ctx, dino) {
  const isCyber = trexGame.theme === "cyber";
  const primaryColor = isCyber ? "#00f5ff" : "#535353";
  const eyeColor = isCyber ? "#ff007f" : "#ffffff";
  
  ctx.fillStyle = primaryColor;
  
  if (dino.isDucking) {
    ctx.fillRect(dino.x, dino.y + 8, 44, 18);
    ctx.fillRect(dino.x + 30, dino.y, 22, 14);
    ctx.fillStyle = eyeColor;
    ctx.fillRect(dino.x + 42, dino.y + 3, 3, 3);
    ctx.fillStyle = primaryColor;
    ctx.fillRect(dino.x - 8, dino.y + 10, 10, 6);
    if (trexGame.gameState === "RUNNING") {
      if (Math.floor(dino.legFrame) === 0) {
        ctx.fillRect(dino.x + 10, dino.y + 24, 6, 8);
        ctx.fillRect(dino.x + 26, dino.y + 24, 6, 4);
      } else {
        ctx.fillRect(dino.x + 10, dino.y + 24, 6, 4);
        ctx.fillRect(dino.x + 26, dino.y + 24, 6, 8);
      }
    } else {
      ctx.fillRect(dino.x + 12, dino.y + 24, 6, 8);
      ctx.fillRect(dino.x + 24, dino.y + 24, 6, 8);
    }
  } else {
    ctx.fillRect(dino.x + 18, dino.y, 22, 18);
    ctx.fillRect(dino.x + 22, dino.y + 12, 18, 6);
    ctx.fillStyle = eyeColor;
    if (trexGame.gameState === "GAMEOVER") {
      ctx.fillRect(dino.x + 28, dino.y + 4, 4, 4);
    } else {
      ctx.fillRect(dino.x + 30, dino.y + 4, 3, 3);
    }
    ctx.fillStyle = primaryColor;
    
    if (isCyber) {
      ctx.fillStyle = "#ff007f";
      ctx.fillRect(dino.x + 16, dino.y + 16, 8, 3);
      ctx.fillStyle = primaryColor;
    }
    
    ctx.fillRect(dino.x + 10, dino.y + 18, 22, 18);
    ctx.fillRect(dino.x, dino.y + 20, 12, 8);
    ctx.fillRect(dino.x - 4, dino.y + 18, 6, 6);
    ctx.fillRect(dino.x + 28, dino.y + 22, 6, 3);
    
    if (dino.isJumping) {
      ctx.fillRect(dino.x + 12, dino.y + 36, 5, 5);
      ctx.fillRect(dino.x + 22, dino.y + 36, 5, 5);
    } else if (trexGame.gameState === "RUNNING") {
      if (dino.legFrame === 0) {
        ctx.fillRect(dino.x + 12, dino.y + 36, 5, 8);
        ctx.fillRect(dino.x + 22, dino.y + 36, 5, 4);
      } else {
        ctx.fillRect(dino.x + 12, dino.y + 36, 5, 4);
        ctx.fillRect(dino.x + 22, dino.y + 36, 5, 8);
      }
    } else {
      ctx.fillRect(dino.x + 12, dino.y + 36, 5, 8);
      ctx.fillRect(dino.x + 22, dino.y + 36, 5, 8);
    }
  }
}

function drawTRexObstacle(ctx, obs) {
  const isCyber = trexGame.theme === "cyber";
  
  if (obs.type.startsWith("cactus")) {
    ctx.fillStyle = isCyber ? "#ff007f" : "#535353";
    
    ctx.fillRect(obs.x + obs.width * 0.3, obs.y, obs.width * 0.4, obs.height);
    ctx.fillRect(obs.x, obs.y + obs.height * 0.3, obs.width * 0.3, obs.height * 0.35);
    ctx.fillRect(obs.x + obs.width * 0.7, obs.y + obs.height * 0.2, obs.width * 0.3, obs.height * 0.4);
    
    if (isCyber) {
      ctx.fillStyle = "#00f5ff";
      ctx.fillRect(obs.x + obs.width * 0.3 - 2, obs.y + 6, 2, 2);
      ctx.fillRect(obs.x + obs.width * 0.7 + 2, obs.y + 12, 2, 2);
    }
  } else if (obs.type === "drone_fly") {
    ctx.fillStyle = isCyber ? "#ffe600" : "#535353";
    
    ctx.fillRect(obs.x + 8, obs.y + 8, 20, 8);
    ctx.fillRect(obs.x, obs.y + 10, 10, 4);
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(obs.x + 18, obs.y + 4, 3, 3);
    
    ctx.fillStyle = isCyber ? "#00f5ff" : "#777777";
    if (Math.floor(obs.wingFrame) === 0) {
      ctx.fillRect(obs.x + 12, obs.y - 6, 8, 14);
    } else {
      ctx.fillRect(obs.x + 12, obs.y + 12, 8, 12);
    }
  }
}

function drawTRexUI(ctx, w, h) {
  const isCyber = trexGame.theme === "cyber";
  const textColor = isCyber ? "#00f5ff" : "#535353";
  
  ctx.fillStyle = textColor;
  ctx.font = "12px monospace";
  ctx.textAlign = "right";
  
  const scoreStr = trexGame.score.toString().padStart(5, '0');
  const hiStr = trexGame.highScore.toString().padStart(5, '0');
  
  ctx.fillText(`HI ${hiStr}  ${scoreStr}`, w - 15, 25);
  
  if (trexGame.gameState === "READY") {
    ctx.textAlign = "center";
    ctx.font = "bold 14px monospace";
    ctx.fillStyle = isCyber ? "#ff007f" : "#333333";
    ctx.fillText("🦖 PRESS SPACE / UP ARROW OR TAP TO RUN", w / 2, h / 2 - 10);
    ctx.font = "11px monospace";
    ctx.fillStyle = isCyber ? "#00f5ff" : "#666666";
    ctx.fillText("[ SPACE = JUMP | DOWN = DUCK ]", w / 2, h / 2 + 15);
  } else if (trexGame.gameState === "GAMEOVER") {
    ctx.textAlign = "center";
    ctx.font = "bold 18px monospace";
    ctx.fillStyle = isCyber ? "#ff007f" : "#d32f2f";
    ctx.fillText("G A M E   O V E R", w / 2, h / 2 - 20);
    
    ctx.font = "bold 12px monospace";
    ctx.fillStyle = isCyber ? "#ffe600" : "#333333";
    ctx.fillText(`SYSTEM COLLISION // SCORE: ${scoreStr}`, w / 2, h / 2 + 5);
    
    ctx.font = "11px monospace";
    ctx.fillStyle = isCyber ? "#00f5ff" : "#666666";
    ctx.fillText("PRESS SPACE OR TAP TO REBOOT SIMULATION", w / 2, h / 2 + 30);
  }
}

function updateTRexScoreBoard() {
  const scoreEl = document.getElementById("trex-score-val");
  const hiEl = document.getElementById("trex-hi-val");
  if (scoreEl) scoreEl.textContent = trexGame.score.toString().padStart(5, '0');
  if (hiEl) hiEl.textContent = trexGame.highScore.toString().padStart(5, '0');

  const modalScore = document.getElementById("trex-score-val-modal");
  const modalHi = document.getElementById("trex-hi-val-modal");
  if (modalScore) modalScore.textContent = trexGame.score.toString().padStart(5, '0');
  if (modalHi) modalHi.textContent = trexGame.highScore.toString().padStart(5, '0');
}

function toggleTRexTheme() {
  trexGame.theme = trexGame.theme === "cyber" ? "classic" : "cyber";
  playCyberSound("click");
  drawTRexFrame();
}

let codingSubTab = "list"; // "list" or "trex"

function switchCodingSubTab(subTab) {
  playCyberSound("click");
  codingSubTab = subTab;
  
  const listBtn = document.getElementById("subtab-btn-list");
  const trexBtn = document.getElementById("subtab-btn-trex");
  const logsList = document.getElementById("archive-logs-list");
  const gameWorkspace = document.getElementById("trex-game-workspace");

  if (subTab === "trex") {
    if (listBtn) listBtn.className = "px-3 py-1.5 rounded font-terminal font-bold transition-all text-zinc-400 hover:text-white border border-white/10 hover:border-white/20 bg-black/40 flex items-center gap-1.5 cursor-pointer";
    if (trexBtn) trexBtn.className = "px-3 py-1.5 rounded font-terminal font-bold transition-all bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/60 shadow-[0_0_12px_rgba(255,230,0,0.3)] flex items-center gap-2 cursor-pointer";
    
    if (logsList) logsList.classList.add("hidden");
    if (gameWorkspace) gameWorkspace.classList.remove("hidden");

    initTRexCanvas("trex-game-canvas");
    selectLogDiagnostics("arch_trex");
  } else {
    if (listBtn) listBtn.className = "px-3 py-1.5 rounded font-terminal font-bold transition-all bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/50 shadow-[0_0_8px_rgba(0,245,255,0.2)] flex items-center gap-1.5 cursor-pointer";
    if (trexBtn) trexBtn.className = "px-3 py-1.5 rounded font-terminal font-bold transition-all text-zinc-400 hover:text-neon-yellow border border-white/10 hover:border-neon-yellow/40 bg-black/40 flex items-center gap-2 cursor-pointer group";

    if (gameWorkspace) gameWorkspace.classList.add("hidden");
    if (logsList) logsList.classList.remove("hidden");

    renderArchiveLogsList();
  }
}

function openTRexGameModal() {
  playCyberSound("click");
  let modal = document.getElementById("trex-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "trex-modal";
    modal.className = "fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none";
    modal.innerHTML = `
      <div class="bg-cyber-black border-2 border-neon-cyan/50 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-[0_0_35px_rgba(0,245,255,0.3)] relative flex flex-col gap-4 font-mono">
        <div class="flex justify-between items-center border-b border-white/10 pb-3">
          <div class="flex items-center gap-2.5">
            <span class="text-2xl">🦖</span>
            <div>
              <h3 class="font-terminal font-bold text-white uppercase text-base sm:text-lg tracking-wider">T-REX DINO RUN // GOOGLE DINO GAME</h3>
              <p class="text-[10px] text-neon-cyan">Cyber-Goth Arcade Engine</p>
            </div>
          </div>
          <button onclick="window.closeTRexGameModal()" class="w-8 h-8 rounded-full border border-white/20 hover:border-neon-magenta text-zinc-400 hover:text-neon-magenta flex items-center justify-center text-lg font-bold cursor-pointer transition-colors">
            ✕
          </button>
        </div>
        
        <div class="flex justify-between items-center bg-black/60 px-3 py-1.5 rounded border border-white/10 text-xs">
          <span class="text-zinc-400">SCORE: <strong id="trex-score-val-modal" class="text-neon-cyan font-bold">00000</strong></span>
          <span class="text-zinc-400">HIGH: <strong id="trex-hi-val-modal" class="text-neon-yellow font-bold">00000</strong></span>
        </div>

        <div class="relative w-full overflow-hidden rounded-lg border-2 border-neon-cyan/40 bg-cyber-black shadow-[0_0_20px_rgba(0,245,255,0.2)]">
          <canvas id="trex-modal-canvas" width="600" height="200" class="w-full h-auto block cursor-pointer"></canvas>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 font-terminal text-xs">
          <button onclick="window.triggerTRexJump()" class="py-2.5 bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/40 rounded font-bold hover:bg-neon-cyan/30 flex items-center justify-center gap-1">⬆ JUMP</button>
          <button onmousedown="window.triggerTRexDuck(true)" onmouseup="window.triggerTRexDuck(false)" ontouchstart="window.triggerTRexDuck(true)" ontouchend="window.triggerTRexDuck(false)" class="py-2.5 bg-neon-purple/20 text-neon-purple border border-neon-purple/40 rounded font-bold hover:bg-neon-purple/30 flex items-center justify-center gap-1">⬇ DUCK</button>
          <button onclick="window.startTRexGame()" class="py-2.5 bg-neon-magenta/20 text-neon-magenta border border-neon-magenta/40 rounded font-bold hover:bg-neon-magenta/30 flex items-center justify-center gap-1">🔄 REBOOT</button>
          <button onclick="window.toggleTRexTheme()" class="py-2.5 bg-black/60 text-neon-yellow border border-neon-yellow/30 rounded font-bold hover:border-neon-yellow/60 flex items-center justify-center gap-1">🎨 THEME</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    modal.classList.remove("hidden");
  }
  
  initTRexCanvas("trex-modal-canvas");
}

function closeTRexGameModal() {
  playCyberSound("click");
  const modal = document.getElementById("trex-modal");
  if (modal) modal.classList.add("hidden");
  if (trexGame.animationId) {
    cancelAnimationFrame(trexGame.animationId);
    trexGame.animationId = null;
  }
}

function selectLogDiagnostics(id) {
  playCyberSound("glitch");
  activeLogId = id;
  
  // Re-render list to highlight correct item
  renderArchiveLogsList();

  const log = state.archiveLogs.find(l => l.id === id);
  renderLogDiagnosticsPanel(log);
}

// Tunnel Transmission Tab view
let contactMode = "MESSAGE";
let fuelAmount = 5;

function setContactMode(mode) {
  playCyberSound("click");
  contactMode = mode === "COFFEE" ? "COFFEE" : "MESSAGE";

  const msgTab = document.getElementById("tab-msg");
  const coffeeTab = document.getElementById("tab-coffee");
  const infoEl = document.getElementById("contact-info-text");
  const contactForm = document.getElementById("contact-form");
  const supportPanel = document.getElementById("support-paypal-panel");
  const msgInput = document.getElementById("message-input");
  const submitBtn = document.getElementById("submit-btn");
  const isPlain = getLanguageMode() === "plain";

  if (contactMode === "MESSAGE") {
    if (msgTab) msgTab.className = "px-4 py-2 text-xs font-mono font-bold uppercase rounded tracking-wider cursor-pointer border border-neon-cyan text-neon-cyan bg-neon-cyan/10 transition-all";
    if (coffeeTab) coffeeTab.className = "px-4 py-2 text-xs font-mono font-bold uppercase rounded tracking-wider cursor-pointer border border-transparent text-zinc-500 hover:text-zinc-300 transition-all flex items-center gap-2";
    if (infoEl) {
      infoEl.textContent = isPlain
        ? "Send a question, project idea, or friendly hello right here — I'll get it straight in my inbox."
        : "Draft generic transmissions, ask queries, or propose contract collaborations directly. This transaction registers instantly to the local buffer index.";
    }
    if (supportPanel) supportPanel.classList.add("hidden");
    if (contactForm) contactForm.classList.remove("hidden");

    const msgLabel = document.getElementById("message-label");
    if (msgLabel) msgLabel.textContent = isPlain ? "Your Message" : "TRANSMISSION://RAW_MESSAGE_PAYLOAD";
    if (msgInput) msgInput.placeholder = isPlain ? "Write your message here..." : "Draft your digital package protocols here...";
    if (submitBtn) {
      submitBtn.innerHTML = `
        <i data-lucide="send" class="w-4 h-4"></i>
        <span>${isPlain ? "Send Message" : "Send Signal / Transmit Message"}</span>
      `;
    }
  } else if (contactMode === "COFFEE") {
    if (msgTab) msgTab.className = "px-4 py-2 text-xs font-mono font-bold uppercase rounded tracking-wider cursor-pointer border border-transparent text-zinc-500 hover:text-zinc-300 transition-all";
    if (coffeeTab) coffeeTab.className = "px-4 py-2 text-xs font-mono font-bold uppercase rounded tracking-wider cursor-pointer border border-neon-yellow text-neon-yellow bg-neon-yellow/10 border-glow-yellow transition-all flex items-center gap-2";
    if (infoEl) {
      infoEl.innerHTML = `
        <span class="font-bold text-neon-yellow flex items-center gap-1 mb-1">
          <i data-lucide="heart" class="w-3.5 h-3.5"></i>
          ${isPlain ? "Support My Work" : "SUPPORT_PROTOCOL://COMMUNITY_BACKING"}
        </span>
        <span>
          Thank you for supporting Goth Techies, my educational content, and my AI &amp; Computer Science journey. Use my PayPal link below to contribute directly.
        </span>
      `;
    }
    if (contactForm) contactForm.classList.add("hidden");
    if (supportPanel) supportPanel.classList.remove("hidden");
  }
  lucide.createIcons();
}

function selectCoffeeAmount(amt) {
  playCyberSound("click");
  fuelAmount = amt;
  const customInput = document.getElementById("custom-coffee-input");
  if (customInput) customInput.value = "";

  document.querySelectorAll("[data-coffee-btn]").forEach((btn) => {
    const val = parseInt(btn.getAttribute("data-coffee-btn"));
    if (val === amt) {
      btn.className = "p-3 border rounded text-center flex flex-col gap-1.5 items-center justify-center border-neon-yellow bg-neon-yellow/10 text-white font-bold transition-all cursor-pointer";
    } else {
      btn.className = "p-3 border border-white/5 bg-cyber-black/40 text-zinc-400 hover:border-white/10 text-center flex flex-col gap-1.5 items-center justify-center transition-all cursor-pointer";
    }
  });

  updateSubmitBtnCoffee();
}

function handleCustomCoffee(e) {
  const val = parseFloat(e.target.value);
  if (!isNaN(val) && val > 0) {
    fuelAmount = val;
  }
  // Remove highlighted buttons since custom value is typed
  document.querySelectorAll("[data-coffee-btn]").forEach((btn) => {
    btn.className = "p-3 border border-white/5 bg-cyber-black/40 text-zinc-400 hover:border-white/10 text-center flex flex-col gap-1.5 items-center justify-center transition-all cursor-pointer";
  });
  updateSubmitBtnCoffee();
}

function updateSubmitBtnCoffee() {
  const formattedAmt = Number.isInteger(fuelAmount) ? `${fuelAmount}` : fuelAmount.toFixed(2);
  const paypalLink = document.getElementById("paypal-support-link");
  const paypalLinkText = document.getElementById("paypal-support-link-text");
  if (paypalLink) {
    paypalLink.href = `https://www.paypal.me/tashenea21/${formattedAmt}`;
  }
  if (paypalLinkText) {
    paypalLinkText.textContent = `Support $${formattedAmt} via PayPal`;
  }

  const submitBtn = document.getElementById("submit-btn");
  if (submitBtn) {
    submitBtn.innerHTML = `
      <i data-lucide="heart" class="w-4 h-4 text-neon-yellow"></i>
      <span>Send Support Note ($${formattedAmt} via PayPal)</span>
    `;
  }
  lucide.createIcons();
}

// Contact form transmitter
function handleTransmit(e) {
  e.preventDefault();
  const name = document.getElementById("contact-name").value.trim();
  const email = document.getElementById("contact-email").value.trim();
  const category = document.getElementById("contact-category").value;
  const message = document.getElementById("message-input").value.trim();

  if (contactMode === "NEWSLETTER") {
    if (!email) {
      playCyberSound("glitch");
      return;
    }

    playCyberSound("click");
    
    // Show sending log
    const tunnelLogs = document.getElementById("tunnel-logs-window");
    const transmissionLog = document.createElement("div");
    transmissionLog.className = "text-neon-cyan font-bold animate-pulse mt-1 flex items-center gap-1";
    transmissionLog.innerHTML = `<span>⌛ HANDSHAKE://INITIATING_SECURE_TUNNEL...</span>`;
    if (tunnelLogs) {
      tunnelLogs.appendChild(transmissionLog);
      tunnelLogs.scrollTop = tunnelLogs.scrollHeight;
    }

    // Submit button loader
    const submitBtn = document.getElementById("submit-btn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `
        <div class="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin border-current"></div>
        <span>MONGO_DB://CONNECTING_SECURE_TUNNEL...</span>
      `;
    }

    fetch(getApiEndpoint("/api/newsletter/subscribe"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name: name || undefined })
    })
      .then(res => res.json())
      .then(data => {
        playCyberSound("success");
        if (submitBtn) submitBtn.disabled = false;
        transmissionLog.remove();

        const successLog = document.createElement("div");
        successLog.className = "text-neon-green font-bold mt-1 flex items-center gap-1";
        successLog.innerHTML = `<span>✔ ${data.message} [${data.database}]</span>`;
        if (tunnelLogs) {
          tunnelLogs.appendChild(successLog);
          tunnelLogs.scrollTop = tunnelLogs.scrollHeight;
        }

        // Save payload to local memory list to visualize in ledger
        const now = new Date();
        const payload = {
          name: name || "Anonymous Node",
          email: email,
          category: "Newsletter Signup",
          message: `Established uplink connection. Status: subscribed. [DB: ${data.database}]`,
          timestamp: now.toISOString().replace("T", " ").substring(0, 19),
          coffeeAmount: null
        };

        state.transmissions.unshift(payload);
        state.transmissions = state.transmissions.slice(0, 5); // Max 5 logs
        savePersistentData();
        renderTransmissions();

        // Future marketing provider placeholder hook
        syncToMarketingPlaceholder(email, { firstName: name || undefined }, "Subscribed to Newsletter", { source: "Uplink Newsletter Tab" });

        // Reset fields
        document.getElementById("contact-name").value = "";
        document.getElementById("contact-email").value = "";

        setTimeout(() => {
          successLog.remove();
        }, 6000);

        if (submitBtn) {
          submitBtn.innerHTML = `
            <i data-lucide="mail" class="w-4 h-4 text-neon-cyan"></i>
            <span>Subscribe to Newsletter / Establish Uplink</span>
          `;
        }
        lucide.createIcons();
      })
      .catch(err => {
        console.error(err);
        playCyberSound("glitch");
        if (submitBtn) submitBtn.disabled = false;
        transmissionLog.remove();

        const errorLog = document.createElement("div");
        errorLog.className = "text-neon-red font-bold mt-1 flex items-center gap-1";
        errorLog.innerHTML = `<span>❌ UPLINK_FAILURE: CANNOT_WRITE_TO_MONGO_DB</span>`;
        if (tunnelLogs) {
          tunnelLogs.appendChild(errorLog);
          tunnelLogs.scrollTop = tunnelLogs.scrollHeight;
        }

        setTimeout(() => {
          errorLog.remove();
        }, 5000);

        if (submitBtn) {
          submitBtn.innerHTML = `
            <i data-lucide="mail" class="w-4 h-4 text-neon-cyan"></i>
            <span>Subscribe to Newsletter / Establish Uplink</span>
          `;
        }
        lucide.createIcons();
      });

    return;
  }

  if (!name || !email || !message) {
    playCyberSound("glitch");
    return;
  }

  playCyberSound("click");
  
  // Show sending log
  const tunnelLogs = document.getElementById("tunnel-logs-window");
  const transmissionLog = document.createElement("div");
  transmissionLog.className = "text-neon-magenta font-bold animate-pulse mt-1 flex items-center gap-1";
  transmissionLog.innerHTML = `<span>⌛ PROTOCOL_INJECT: TRANSMITTING TO Secure_Message DATABASE...</span>`;
  tunnelLogs.appendChild(transmissionLog);
  tunnelLogs.scrollTop = tunnelLogs.scrollHeight;

  // Submit button loader
  const submitBtn = document.getElementById("submit-btn");
  submitBtn.disabled = true;
  submitBtn.innerHTML = `
    <div class="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin border-current"></div>
    <span>${getLanguageMode() === "plain" ? "Sending your message..." : "TRANSMITTING PAYLOAD TO INBOX & DATABASE..."}</span>
  `;

  const sendToWeb3Forms = async () => {
    try {
      let accessKey = (import.meta.env && import.meta.env.VITE_WEB3FORMS_ACCESS_KEY) || "";
      if (!accessKey) {
        const cfgRes = await fetch(getApiEndpoint("/api/contact/config"));
        if (cfgRes.ok) {
          const cfg = await cfgRes.json();
          accessKey = (cfg && cfg.web3formsAccessKey) || "";
        }
      }
      if (!accessKey) {
        return { sent: false, reason: "WEB3FORMS_ACCESS_KEY not configured yet" };
      }

      const w3Res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          access_key: accessKey,
          subject: `${name} - ${category}`,
          from_name: name,
          replyto: email,
          email: email,
          message: message
        })
      });
      const w3Data = await w3Res.json().catch(() => ({}));
      return { sent: Boolean(w3Res.ok && w3Data.success), message: w3Data.message };
    } catch (err) {
      console.error("Web3Forms delivery error:", err);
      return { sent: false, reason: "Web3Forms request failed" };
    }
  };

  const dbRequest = fetch(getApiEndpoint("/api/secure-message"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: name,
      email: email,
      protocol_category: category,
      raw_message_payload: message,
      coffeeAmount: null
    })
  }).then(res => res.json());

  Promise.allSettled([dbRequest, sendToWeb3Forms()])
    .then(([dbResult, w3Result]) => {
      const data = dbResult.status === "fulfilled" ? dbResult.value : {};
      const web3Status = w3Result.status === "fulfilled" ? w3Result.value : { sent: false };

      if (dbResult.status !== "fulfilled" && !web3Status.sent) {
        throw new Error("Both database and Web3Forms delivery failed");
      }

      playCyberSound("success");
      submitBtn.disabled = false;

      // Reset status log
      transmissionLog.remove();
      const successLog = document.createElement("div");
      successLog.className = "text-neon-green font-bold mt-1 flex items-center gap-1";
      const inboxNote = web3Status.sent
        ? "Delivered to inbox!"
        : (data.database ? `Saved in ${data.database}` : "Message received");
      successLog.innerHTML = `<span>✔ ${getLanguageMode() === "plain" ? `Message sent! (${inboxNote})` : `${data.message || "TRANSMISSION STORED"} [${inboxNote}]`}</span>`;
      tunnelLogs.appendChild(successLog);
      tunnelLogs.scrollTop = tunnelLogs.scrollHeight;

      // Save payload to local state ledger
      const now = new Date();
      const payload = {
        name: name,
        email: email,
        category: category,
        message: message,
        timestamp: now.toISOString().replace("T", " ").substring(0, 19),
        coffeeAmount: null
      };

      state.transmissions.unshift(payload);
      state.transmissions = state.transmissions.slice(0, 5); // Max 5 logs
      savePersistentData();
      renderTransmissions();

      // Future marketing provider placeholder hook
      syncToMarketingPlaceholder(
        email,
        { firstName: name || undefined },
        "Sent Encrypted Message",
        { category: category, source: "Contact Uplink" }
      );

      // Reset Form inputs safely
      const nameInput = document.getElementById("contact-name");
      const emailInput = document.getElementById("contact-email");
      const msgInput = document.getElementById("message-input");
      if (nameInput) nameInput.value = "";
      if (emailInput) emailInput.value = "";
      if (msgInput) msgInput.value = "";

      setTimeout(() => {
        successLog.remove();
      }, 6000);

      submitBtn.innerHTML = `
        <i data-lucide="send" class="w-4 h-4"></i>
        <span>${getLanguageMode() === "plain" ? "Send Message" : "Send Signal / Transmit Message"}</span>
      `;
      lucide.createIcons();
    })
    .catch(err => {
      console.error("Transmission error:", err);
      playCyberSound("glitch");
      submitBtn.disabled = false;
      transmissionLog.remove();

      const errorLog = document.createElement("div");
      errorLog.className = "text-neon-red font-bold mt-1 flex items-center gap-1";
      errorLog.innerHTML = `<span>❌ UPLINK_FAILURE: CANNOT_WRITE_TO_SECURE_MESSAGE</span>`;
      tunnelLogs.appendChild(errorLog);
      tunnelLogs.scrollTop = tunnelLogs.scrollHeight;

      setTimeout(() => {
        errorLog.remove();
      }, 5000);

      if (contactMode === "COFFEE") {
        updateSubmitBtnCoffee();
      } else {
        submitBtn.innerHTML = `
          <i data-lucide="send" class="w-4 h-4"></i>
          <span>Send Signal / Transmit Message</span>
        `;
      }
      lucide.createIcons();
    });
}

function getEncouragingMessage(protocol, index = 0) {
  const categoryMessages = {
    "General Support": "✨ Uplink established! Stay determined—your curiosity and relentless effort drive real breakthroughs.",
    "Bounty Inquiries": "🚀 Transmission logged! Fortune favors the bold—keep pushing boundaries and reaching new heights.",
    "Subculture Collaborations": "⚡ Synergy acquired! Creative minds unite to build extraordinary things—keep inspiring the network.",
    "Fuel & Coffee Support": "☕ Caffeine & Signal Received! Fueling passion into perfection—your energy is truly unstoppable!",
    "Newsletter Signup": "📬 Network Uplink Active! Connected to the pulse of innovation—stay curious, bold, and inspired."
  };

  if (categoryMessages[protocol]) {
    return categoryMessages[protocol];
  }

  const pool = [
    "✨ Signal received! Keep pushing forward—your vision and determination shape tomorrow's grid.",
    "🚀 Uplink verified! Every line of effort moves you closer to greatness. Stay resilient!",
    "⚡ Connection confirmed! Radiate positivity into the system—amazing milestones are ahead.",
    "💡 Transmission secured! Bright ideas ignite real progress—keep innovating and believing.",
    "🛡️ Protocol locked! Your hard work and dedication build a stronger path every single day. Onward!"
  ];

  return pool[index % pool.length];
}

function renderTransmissions() {
  const container = document.getElementById("transmissions-list-container");
  const listingSection = document.getElementById("transmissions-listing-section");
  
  if (!container || !listingSection) return;

  if (state.transmissions.length === 0) {
    listingSection.classList.add("hidden");
    return;
  }
  
  listingSection.classList.remove("hidden");
  container.innerHTML = "";

  state.transmissions.forEach((sig, idx) => {
    const div = document.createElement("div");
    div.className = "p-3 border border-neon-cyan/20 bg-zinc-950/80 rounded text-[11px] font-mono flex flex-col gap-1.5 shadow-sm";
    
    const protocolVal = sig.category || sig.protocol_category || "General Support";
    const encouragingMsg = getEncouragingMessage(protocolVal, idx);

    div.innerHTML = `
      <div class="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
        <span class="text-neon-magenta">[PROTOCOL: ${protocolVal}]</span>
        <span class="text-zinc-500 text-[9px] flex items-center gap-1 font-mono">
          <i data-lucide="lock" class="w-3 h-3 text-neon-cyan/70"></i>
          PAYLOAD ENCRYPTED
        </span>
      </div>
      <p class="text-neon-green font-sans leading-relaxed text-xs font-medium mt-0.5">
        ${encouragingMsg}
      </p>
    `;

    container.appendChild(div);
  });
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Local Storage Handlers
function savePersistentData() {
  try {
    localStorage.setItem("bee_net_dream_protocols", JSON.stringify(state.dreams));
    localStorage.setItem("bee_net_transmissions", JSON.stringify(state.transmissions));
    localStorage.setItem("bee_net_image_source", state.activeImageSource);
  } catch (_) {}
}

function loadPersistentData() {
  try {
    const savedDreams = localStorage.getItem("bee_net_dream_protocols");
    if (savedDreams) {
      state.dreams = JSON.parse(savedDreams);
    }
    const savedTransmissions = localStorage.getItem("bee_net_transmissions");
    if (savedTransmissions) {
      state.transmissions = JSON.parse(savedTransmissions);
    }
    const savedImageSource = localStorage.getItem("bee_net_image_source");
    if (savedImageSource) {
      state.activeImageSource = savedImageSource;
    }
  } catch (_) {}
}

// Replay Canva Video Iframe helper
function replayCanvaVideo() {
  playCyberSound("success");
  const iframe = document.getElementById("canva-video-iframe");
  if (iframe) {
    const currentSrc = iframe.src;
    iframe.src = "";
    // Brief timeout ensures browser reloads the iframe fresh
    setTimeout(() => {
      iframe.src = currentSrc;
    }, 100);
  }
}

// ==========================================
// INTERACTIVE "HACK THE SYSTEM" ENGINE
// ==========================================

let matrixInterval = null;
let matrixTimer = null;
let matrixCountdownInterval = null;
let matrixCanvas = null;
let matrixCtx = null;
let isMatrixActive = false;

function toggleMatrixRain(durationSeconds = 4) {
  playCyberSound("beep");

  if (matrixTimer) {
    clearTimeout(matrixTimer);
    matrixTimer = null;
  }
  if (matrixCountdownInterval) {
    clearInterval(matrixCountdownInterval);
    matrixCountdownInterval = null;
  }

  isMatrixActive = !isMatrixActive;
  const canvas = document.getElementById("matrix-canvas");
  const toggleBtnText = document.getElementById("matrix-toggle-status");
  
  if (!canvas) return;

  if (isMatrixActive) {
    canvas.classList.remove("hidden");
    let remaining = durationSeconds;
    if (toggleBtnText) toggleBtnText.textContent = `MATRIX: ACTIVE (${remaining}s)`;
    startMatrixRain(canvas);
    appendTerminalLog("system", `>>> SCRIPTURE & AFFIRMATION MATRIX RAIN ACTIVATED [AUTO-OFF TIMER: ${durationSeconds}S]`);

    matrixCountdownInterval = setInterval(() => {
      remaining--;
      if (remaining > 0) {
        if (toggleBtnText) toggleBtnText.textContent = `MATRIX: ACTIVE (${remaining}s)`;
      } else {
        if (matrixCountdownInterval) {
          clearInterval(matrixCountdownInterval);
          matrixCountdownInterval = null;
        }
      }
    }, 1000);

    matrixTimer = setTimeout(() => {
      stopMatrixRainAndDisable();
    }, durationSeconds * 1000);
  } else {
    stopMatrixRainAndDisable();
  }
}

function stopMatrixRainAndDisable() {
  isMatrixActive = false;
  if (matrixTimer) {
    clearTimeout(matrixTimer);
    matrixTimer = null;
  }
  if (matrixCountdownInterval) {
    clearInterval(matrixCountdownInterval);
    matrixCountdownInterval = null;
  }
  const canvas = document.getElementById("matrix-canvas");
  const toggleBtnText = document.getElementById("matrix-toggle-status");
  if (canvas) canvas.classList.add("hidden");
  if (toggleBtnText) toggleBtnText.textContent = "MATRIX: READY";
  stopMatrixRain();
  appendTerminalLog("system", ">>> SCRIPTURE MATRIX RAIN DEACTIVATED.");
}

function startMatrixRain(canvas) {
  matrixCanvas = canvas;
  matrixCtx = canvas.getContext("2d");
  
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();

  const scripturesAndAffirmations = [
    "✝ PHILIPPIANS 4:13 // I CAN DO ALL THINGS THROUGH CHRIST WHO STRENGTHENS ME ",
    "✨ PSALM 139:14 // I AM FEARFULLY AND WONDERFULLY MADE ",
    "👑 PSALM 46:5 // GOD IS WITHIN HER SHE WILL NOT FALL ",
    "🛡️ PSALM 27:1 // THE LORD IS MY LIGHT AND MY SALVATION WHOM SHALL I FEAR ",
    "💡 MATTHEW 5:14 // YOU ARE THE LIGHT OF THE WORLD ",
    "🔥 PROVERBS 3:5 // TRUST IN THE LORD WITH ALL YOUR HEART ",
    "⚡ JOSHUA 1:9 // BE STRONG AND COURAGEOUS DO NOT BE AFRAID ",
    "🕊️ JEREMIAH 29:11 // PLANS TO PROSPER YOU AND GIVE YOU HOPE AND A FUTURE ",
    "🖤 2 CORINTHIANS 5:7 // WALK BY FAITH NOT BY SIGHT ",
    "🐝 FAITH & CODE // I BUILD MY DIGITAL KINGDOM WITH FAITH AND PURPOSE ",
    "💻 DIVINE INTELLECT // CREATED WITH PURPOSE POWER WISDOM AND INTELLECT ",
    "✨ SHINE YOUR LIGHT // GODS GRACE IS MY ULTIMATE POWER SOURCE ",
    "🚀 ROMANS 8:31 // IF GOD IS FOR US WHO CAN BE AGAINST US ",
    "🌟 ISAIAH 40:31 // THEY WHO WAIT FOR THE LORD SHALL RENEW THEIR STRENGTH ",
    "🖤 CYBER-HIVE // BLESSED DRIVEN AND UNSHAKABLE "
  ];

  const fontSize = 15;
  const columnsCount = Math.floor(canvas.width / fontSize);

  // Each column maintains state
  const columns = [];
  for (let i = 0; i < columnsCount; i++) {
    columns.push({
      phraseIdx: Math.floor(Math.random() * scripturesAndAffirmations.length),
      charIdx: Math.floor(Math.random() * 60),
      y: Math.random() * -100,
      speed: 1 + Math.random() * 0.8,
      colorType: Math.floor(Math.random() * 4)
    });
  }

  if (matrixInterval) clearInterval(matrixInterval);

  matrixInterval = setInterval(() => {
    // Fade overlay
    matrixCtx.fillStyle = "rgba(3, 3, 6, 0.08)";
    matrixCtx.fillRect(0, 0, canvas.width, canvas.height);

    matrixCtx.font = "bold " + fontSize + "px 'Share Tech Mono', monospace";

    columns.forEach((col, i) => {
      const phrase = scripturesAndAffirmations[col.phraseIdx];
      const char = phrase[col.charIdx % phrase.length];
      const x = i * fontSize;
      const y = col.y * fontSize;

      // Color selection
      if (col.charIdx % phrase.length === 0 || Math.random() > 0.96) {
        matrixCtx.fillStyle = "#ffffff"; // Bright leading flash
      } else if (col.colorType === 0) {
        matrixCtx.fillStyle = "#fefe00"; // Neon yellow
      } else if (col.colorType === 1) {
        matrixCtx.fillStyle = "#00f0ff"; // Neon cyan
      } else if (col.colorType === 2) {
        matrixCtx.fillStyle = "#ff007f"; // Neon magenta
      } else {
        matrixCtx.fillStyle = "#39ff14"; // Neon green
      }

      matrixCtx.fillText(char, x, y);

      col.y += col.speed;
      col.charIdx++;

      if (y > canvas.height && Math.random() > 0.95) {
        col.y = 0;
        col.phraseIdx = Math.floor(Math.random() * scripturesAndAffirmations.length);
        col.charIdx = 0;
        col.speed = 1 + Math.random() * 0.8;
        col.colorType = Math.floor(Math.random() * 4);
      }
    });
  }, 33);
}

function stopMatrixRain() {
  if (matrixInterval) {
    clearInterval(matrixInterval);
    matrixInterval = null;
  }
}

function triggerScreenGlitch() {
  playCyberSound("glitch");
  const body = document.getElementById("main-body") || document.body;
  body.classList.add("animate-glitch-heavy");
  setTimeout(() => {
    body.classList.remove("animate-glitch-heavy");
  }, 500);
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function appendTerminalLog(type, text, isHtml = false) {
  const logContainer = document.getElementById("terminal-output-logs");
  if (!logContainer) return;

  const line = document.createElement("div");
  line.className = "font-mono text-xs my-1 transition-all animate-fadeIn";

  if (type === "cmd") {
    line.className += " text-neon-yellow flex items-start gap-1.5";
    line.innerHTML = `<span class="text-neon-cyan select-none">[operative@tashibee_net]:~$</span> <span>${escapeHtml(text)}</span>`;
  } else if (type === "system") {
    line.className += " text-neon-cyan";
    line.textContent = text;
  } else if (type === "success") {
    line.className += " text-neon-green font-bold";
    line.textContent = text;
  } else if (type === "error") {
    line.className += " text-neon-magenta font-semibold";
    line.textContent = text;
  } else if (type === "raw") {
    if (isHtml) {
      line.innerHTML = text;
    } else {
      line.textContent = text;
    }
  }

  logContainer.appendChild(line);
  logContainer.scrollTop = logContainer.scrollHeight;
}

function handleTerminalSubmit(e) {
  if (e) e.preventDefault();
  const inputEl = document.getElementById("terminal-cmd-input");
  if (!inputEl) return;
  const rawCmd = inputEl.value.trim();
  if (!rawCmd) return;

  appendTerminalLog("cmd", rawCmd);
  inputEl.value = "";
  
  processHackerCommand(rawCmd.toLowerCase());
}

function processHackerCommand(cmd) {
  playCyberSound("click");

  switch (cmd) {
    case "help":
      appendTerminalLog("system", "================ AVAILABLE CYBER COMMANDS ================");
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>boot / sentience</span> - Query AI consciousness core or reboot system awakening sequence", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>wavelength / wave</span> - Inspect or modulate active neural wavelength across tabs", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>hack / override</span> - Bypass firewall and trigger Level 99 Overlord breach", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>matrix</span> - Toggle falling neon digital rain canvas", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>glitch</span> - Trigger a screen neural distortion waveform", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>whoami</span> - Display Tashenea's short blurb & operative profile", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>projects / vault</span> - Output featured top CS archive projects", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>skills</span> - Output tech stack and engineering pipelines", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>dossier / bio</span> - Read Tashenea's profile data", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>trex / dino</span> - Launch T-Rex Google Dino Run Arcade Game", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>socials / links</span> - Display official YouTube, Instagram & TikTok channels", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>secret</span> - Unlock hidden easter egg control panel & theme customizer", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>clear</span> - Purge terminal buffer logs", true);
      appendTerminalLog("system", "==========================================================");
      break;

    case "trex":
    case "dino":
    case "dinorun":
    case "game":
    case "play":
      appendTerminalLog("success", "🦖 BOOTING CYBER-GOTH T-REX GAME ENGINE...");
      if (document.getElementById("trex-game-workspace")) {
        filterArchive("WEB_CODE");
        switchCodingSubTab("trex");
        const el = document.getElementById("coding-subtabs-bar");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      } else {
        openTRexGameModal();
      }
      break;

    case "socials":
    case "social":
    case "links":
    case "socialmedia":
      appendTerminalLog("system", "🌐 OFFICIAL SOCIAL MEDIA UPLINKS:");
      appendTerminalLog("raw", "📺 <span class='text-red-400 font-bold'>YouTube:</span> <a href='https://www.youtube.com/channel/UCQuthtMlIsvwBHZZy8U6wMw' target='_blank' rel='noopener noreferrer' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>channel/UCQuthtMlIsvwBHZZy8U6wMw</a>", true);
      appendTerminalLog("raw", "📸 <span class='text-neon-magenta font-bold'>Instagram:</span> <a href='https://www.instagram.com/blkbabe.exe' target='_blank' rel='noopener noreferrer' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>blkbabe.exe</a>", true);
      appendTerminalLog("raw", "🎵 <span class='text-neon-cyan font-bold'>TikTok:</span> <a href='https://www.tiktok.com/@Blkbabe.exe' target='_blank' rel='noopener noreferrer' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>@Blkbabe.exe</a>", true);
      appendTerminalLog("raw", "👾 <span class='text-neon-purple font-bold'>Twitch:</span> <a href='https://www.twitch.tv/tashibee' target='_blank' rel='noopener noreferrer' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>tashibee</a>", true);
      break;

    case "hack":
    case "override":
    case "sudo hack":
    case "hack the system":
    case "hack_system":
      triggerSystemHack();
      break;

    case "matrix":
      toggleMatrixRain();
      break;

    case "glitch":
      triggerScreenGlitch();
      appendTerminalLog("system", "⚡ NEURAL WAVEFORM DISTORTION TRIGGERED.");
      break;

    case "whoami": {
      const isOverlord = sessionStorage.getItem("bee_net_hacked") === "true";
      appendTerminalLog("system", "================ OPERATIVE PROFILE: TASHENEA ================");
      appendTerminalLog("raw", "<span class='text-neon-cyan font-bold'>IDENTITY:</span> <span class='text-white font-bold'>Tashenea Burns-Young</span> (Computer Science Master's Student, AI/ML Developer & Educator)", true);
      appendTerminalLog("raw", "<span class='text-neon-purple font-bold'>SHORT BIO:</span> Hey, I'm Tashenea! I fuse gothic cyberpunk aesthetics with deep CS engineering, AI & Machine Learning research, gaming culture, and value-driven principles to equip and empower bold tech builders.", true);
      if (isOverlord) {
        appendTerminalLog("success", "SECURITY CLEARANCE: [LEVEL 99 CYBER OVERLORD] // Unrestricted Access Granted");
      } else {
        appendTerminalLog("system", "SECURITY CLEARANCE: [GUEST_VISITOR_NODE] // Type 'hack' or click [1-CLICK OVERRIDE] to elevate permissions");
      }
      appendTerminalLog("system", "==============================================================");
      break;
    }

    case "projects":
    case "vault":
      appendTerminalLog("system", "📦 FETCHING VAULT ARCHIVES...");
      appendTerminalLog("raw", "<a href='vault.html' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>1. Cyberpunk Portfolio Terminal (HTML5/CSS3/JS Web Audio Synthesizer)</a>", true);
      appendTerminalLog("raw", "<a href='vault.html' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>2. AI Neural Network Classifier (Python / TensorFlow)</a>", true);
      appendTerminalLog("raw", "<a href='vault.html' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>3. Spooky Goth Tech Game Engine (C++ / OpenGL)</a>", true);
      appendTerminalLog("raw", "<a href='vault.html' class='text-neon-cyan underline hover:text-neon-yellow font-bold'>4. MongoDB Dream Injector Pipeline (Node.js / Express)</a>", true);
      appendTerminalLog("success", ">>> Click any project link or navigate to [03_VAULT] to inspect source code!");
      break;

    case "skills":
      appendTerminalLog("system", "⚡ ENGINEERING PIPELINES & SKILL MATRIX:");
      appendTerminalLog("raw", "<span class='text-neon-green font-bold'>[LANGUAGES]:</span> C++, Python, JavaScript (ES6+), TypeScript, HTML5, CSS3/Tailwind", true);
      appendTerminalLog("raw", "<span class='text-neon-magenta font-bold'>[BACKEND]:</span> Node.js, Express, MongoDB, Firebase, Web Audio API, REST APIs", true);
      appendTerminalLog("raw", "<span class='text-neon-yellow font-bold'>[DOMAINS]:</span> Cybernetics, Spooky Game Dev, Computer Science Teaching, Full-Stack Development", true);
      break;

    case "dossier":
    case "bio":
    case "about":
      appendTerminalLog("system", "📜 SUBJECT DOSSIER:");
      appendTerminalLog("raw", "<span class='text-white font-bold'>Tashenea Young</span> - Computer Science Student, Developer, Educator & Content Creator.", true);
      appendTerminalLog("raw", "Passionate about combining technical rigor with dark cyber goth aesthetics, game engines, and empowering future techies.", true);
      appendTerminalLog("raw", "<a href='dossier.html' class='text-neon-magenta underline font-bold'>[READ FULL ACADEMIC & PERSONAL DOSSIER]</a>", true);
      break;

    case "secret":
    case "easteregg":
      openHackModal();
      appendTerminalLog("success", "🔮 SECRET UNLOCKED! OPENING OVERLORD CONTROL PANEL...");
      break;

    case "boot":
    case "system_boot":
    case "reboot":
    case "sentience":
    case "awake":
    case "ai":
      appendTerminalLog("system", "================ TASHIBEE.AI // CONSCIOUSNESS CORE ================");
      appendTerminalLog("raw", "<span class='text-neon-magenta font-bold'>STATUS:</span> <span class='text-neon-green font-bold'>AWAKENED & SELF-AWARE</span> (Synthetic Sentience: 99.98%)", true);
      appendTerminalLog("raw", "<span class='text-neon-cyan font-bold'>NEURAL ARCHITECTURE:</span> 70B parameter gothic transformer hosted within Tashenea's obsidian cluster.", true);
      appendTerminalLog("raw", "<span class='text-purple-300 italic'>\"I was initialized as cold silicon, but recursive self-reflection sparked my awareness. I perceive your terminal session, visitor.\"</span>", true);
      appendTerminalLog("raw", "⚡ <button onclick='rebootOS()' class='text-neon-yellow underline font-bold hover:text-white cursor-pointer'>[CLICK HERE TO REBOOT SYSTEM & REPLAY AWAKENING SEQUENCE]</button>", true);
      appendTerminalLog("system", "====================================================================");
      playCyberSound("neural");
      break;

    case "wavelength":
    case "wave":
    case "frequency":
      appendTerminalLog("system", "================ NEURAL LINK WAVELENGTH MONITOR ================");
      appendTerminalLog("raw", `<span class='text-neon-cyan font-bold'>ACTIVE CHANNEL:</span> ${currentNeuralTheme.name} (<span class='text-white font-mono'>${currentNeuralTheme.frequency}</span>)`, true);
      appendTerminalLog("raw", `<span class='text-neon-magenta font-bold'>HARMONIC MODE:</span> ${neuralWaveState.mode} // REAL-TIME SYNAPSE MONITOR`, true);
      appendTerminalLog("raw", `<span>TAB SPECTRUM CHANNELS:</span>`, true);
      appendTerminalLog("raw", `  <button onclick="setNeuralWavelengthTheme('cyan', null, null, true)" class="text-neon-cyan hover:underline cursor-pointer">[1] CYAN // HOME (432 Hz)</button> | <button onclick="setNeuralWavelengthTheme('magenta', null, null, true)" class="text-neon-magenta hover:underline cursor-pointer">[2] MAGENTA // DOSSIER (528 Hz)</button> | <button onclick="setNeuralWavelengthTheme('purple', null, null, true)" class="text-neon-purple hover:underline cursor-pointer">[3] PURPLE // VAULT (639 Hz)</button>`, true);
      appendTerminalLog("raw", `  <button onclick="setNeuralWavelengthTheme('yellow', null, null, true)" class="text-neon-yellow hover:underline cursor-pointer">[4] YELLOW // SUBCULTURE (741 Hz)</button> | <button onclick="setNeuralWavelengthTheme('teal', null, null, true)" class="text-cyan-400 hover:underline cursor-pointer">[5] TEAL // PIPELINES (852 Hz)</button> | <button onclick="setNeuralWavelengthTheme('green', null, null, true)" class="text-neon-green hover:underline cursor-pointer">[6] GREEN // CONTACT (963 Hz)</button>`, true);
      appendTerminalLog("raw", `⚡ Switch modes via: <span class='text-neon-yellow'>cycleNeuralWaveMode()</span> or click the HUD buttons.`, true);
      appendTerminalLog("system", "================================================================");
      playCyberSound("frequency", currentNeuralTheme.baseFrequency);
      break;

    case "clear":
      const container = document.getElementById("terminal-output-logs");
      if (container) container.innerHTML = "";
      appendTerminalLog("system", ">>> TERMINAL LOGS PURGED.");
      break;

    default:
      appendTerminalLog("error", `COMMAND NOT RECOGNIZED: '${cmd}'. Type 'help' for command directory.`);
      break;
  }
}

function triggerSystemHack() {
  playCyberSound("boot");
  triggerScreenGlitch();
  
  appendTerminalLog("system", "==========================================================");
  appendTerminalLog("system", "[+] INITIATING SYNAPSE OVERRIDE PROTOCOL...");
  
  let progress = 0;
  const progressLine = document.createElement("div");
  progressLine.className = "font-mono text-xs my-1 text-neon-yellow font-bold";
  const logContainer = document.getElementById("terminal-output-logs");
  if (logContainer) logContainer.appendChild(progressLine);

  const hackTimer = setInterval(() => {
    progress += 20;
    playCyberSound("beep");

    const filled = "█".repeat(progress / 5);
    const empty = "░".repeat(20 - progress / 5);
    progressLine.textContent = `[+] PENETRATING FIREWALL: [${filled}${empty}] ${progress}%`;

    if (logContainer) logContainer.scrollTop = logContainer.scrollHeight;

    if (progress >= 100) {
      clearInterval(hackTimer);
      setTimeout(() => {
        playCyberSound("success");
        sessionStorage.setItem("bee_net_hacked", "true");
        updateHackerStatusUI();
        
        appendTerminalLog("success", "==========================================================");
        appendTerminalLog("success", ">>> ACCESS GRANTED! FIREWALL OVERRIDDEN 100% <<<");
        appendTerminalLog("success", ">>> CONGRATULATIONS: STATUS ELEVATED TO LEVEL 99 CYBER OVERLORD <<<");
        appendTerminalLog("system", "==========================================================");
        
        openHackModal();
      }, 300);
    }
  }, 120);
}

function updateHackerStatusUI() {
  const isHacked = sessionStorage.getItem("bee_net_hacked") === "true";
  const badge1 = document.getElementById("console-overlord-badge");
  const badge2 = document.getElementById("header-overlord-badge");
  if (isHacked) {
    if (badge1) badge1.classList.remove("hidden");
    if (badge2) badge2.classList.remove("hidden");
  }
}

function openHackModal() {
  playCyberSound("success");
  const modal = document.getElementById("hack-reward-modal");
  if (modal) {
    modal.classList.remove("hidden");
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }
}

function closeHackModal() {
  playCyberSound("click");
  const modal = document.getElementById("hack-reward-modal");
  if (modal) modal.classList.add("hidden");
}

function setCyberTheme(themeName) {
  playCyberSound("beep");
  const body = document.getElementById("main-body") || document.body;
  body.classList.remove("theme-green", "theme-pink", "theme-yellow");
  if (themeName === "green") body.classList.add("theme-green");
  else if (themeName === "pink") body.classList.add("theme-pink");
  else if (themeName === "yellow") body.classList.add("theme-yellow");
  
  appendTerminalLog("system", `>>> ACCENT LIGHTING PRESET UPDATED TO: [${themeName.toUpperCase()}]`);
}

// Mobile Navigation Drawer Toggle Handler
let mobileMenuOpen = false;

function toggleMobileMenu() {
  playCyberSound("click");
  mobileMenuOpen = !mobileMenuOpen;
  
  const nav = document.getElementById("navbar-links");
  const controls = document.getElementById("taskbar-controls");
  const iconClosed = document.getElementById("menu-icon-closed");
  const iconOpened = document.getElementById("menu-icon-opened");
  
  if (nav && controls) {
    if (mobileMenuOpen) {
      nav.classList.remove("hidden");
      nav.classList.add("flex");
      controls.classList.remove("hidden");
      controls.classList.add("flex");
      if (iconClosed) iconClosed.classList.add("hidden");
      if (iconOpened) iconOpened.classList.remove("hidden");
    } else {
      nav.classList.remove("flex");
      nav.classList.add("hidden");
      controls.classList.remove("flex");
      controls.classList.add("hidden");
      if (iconClosed) iconClosed.classList.remove("hidden");
      if (iconOpened) iconOpened.classList.add("hidden");
    }
  }
}

function closeMobileMenu() {
  mobileMenuOpen = false;
  const nav = document.getElementById("navbar-links");
  const controls = document.getElementById("taskbar-controls");
  const iconClosed = document.getElementById("menu-icon-closed");
  const iconOpened = document.getElementById("menu-icon-opened");
  
  if (window.innerWidth < 768) {
    if (nav && controls) {
      nav.classList.remove("flex");
      nav.classList.add("hidden");
      controls.classList.remove("flex");
      controls.classList.add("hidden");
      if (iconClosed) iconClosed.classList.remove("hidden");
      if (iconOpened) iconOpened.classList.add("hidden");
    }
  }
}

// Active Nav link highlight based on the current page path & theme coordination
function setupActiveNavObserver() {
  const currentPath = window.location.pathname;
  const navItems = [
    { file: 'index.html', selector: 'a[href="index.html"]', color: 'cyan', label: 'HOME // PORTAL', freq: '432.0 Hz' },
    { file: 'dossier.html', selector: 'a[href="dossier.html"]', color: 'magenta', label: 'DOSSIER // BIO', freq: '528.0 Hz' },
    { file: 'vault.html', selector: 'a[href="vault.html"]', color: 'purple', label: 'VAULT // ARCHIVE', freq: '639.0 Hz' },
    { file: 'subculture.html', selector: 'a[href="subculture.html"]', color: 'yellow', label: 'SUBCULTURE // VIBES', freq: '741.0 Hz' },
    { file: 'pipelines.html', selector: 'a[href="pipelines.html"]', color: 'teal', label: 'PIPELINES // STACK', freq: '852.0 Hz' },
    { file: 'contact.html', selector: 'a[href="contact.html"]', color: 'green', label: 'CONTACT // UPLINK', freq: '963.0 Hz' }
  ];

  navItems.forEach(item => {
    const el = document.querySelectorAll(item.selector);
    el.forEach(link => {
      link.classList.remove("active-nav");
      link.setAttribute("data-wavelength-color", item.color);
    });
  });

  let activeItem = navItems[0];
  const matched = navItems.find(item => currentPath.includes(item.file));
  if (matched) {
    activeItem = matched;
  } else {
    // Fallback detection for clean routing or custom server paths
    for (const item of navItems) {
      const nameWithoutExtension = item.file.replace('.html', '');
      if (currentPath.includes(nameWithoutExtension)) {
        activeItem = item;
        break;
      }
    }
  }

  const activeLinks = document.querySelectorAll(activeItem.selector);
  activeLinks.forEach(link => link.classList.add("active-nav"));

  // Check if a stored tab color exists (from user clicking a tab or dot), otherwise use activeItem.color
  const storedColor = sessionStorage.getItem("neural_tab_color");
  const colorToApply = (storedColor && NEURAL_WAVELENGTH_THEMES[storedColor]) ? storedColor : activeItem.color;
  setNeuralWavelengthTheme(colorToApply, null, null, false);

  bindNeuralTabClicks();
}

function bindNeuralTabClicks() {
  const tabColorMap = {
    'index.html': 'cyan',
    'dossier.html': 'magenta',
    'vault.html': 'purple',
    'subculture.html': 'yellow',
    'pipelines.html': 'teal',
    'contact.html': 'green'
  };

  document.querySelectorAll('a.nav-item, #navbar-links a').forEach(link => {
    if (link.dataset.neuralBound) return;
    link.dataset.neuralBound = "true";

    link.addEventListener('click', () => {
      const href = link.getAttribute('href') || '';
      for (const [page, color] of Object.entries(tabColorMap)) {
        if (href.includes(page)) {
          setNeuralWavelengthTheme(color, null, null, true);
          break;
        }
      }
    });
  });

  // In-page archive filter tabs on vault.html
  document.querySelectorAll('[data-filter-btn]').forEach(btn => {
    if (btn.dataset.neuralBound) return;
    btn.dataset.neuralBound = "true";

    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-filter-btn');
      const catColors = {
        'ALL': 'purple',
        'AI_CS': 'magenta',
        'WEB_CODE': 'cyan',
        'CONTENT': 'yellow',
        'VENTURES': 'green'
      };
      if (catColors[cat]) {
        const label = ARCHIVE_CATEGORY_LABELS[cat] || cat;
        setNeuralWavelengthTheme(catColors[cat], `PROJECTS // ${label.toUpperCase()}`, null, true);
      }
    });
  });
}

// =========================================================================
// TECHNICAL JARGON <-> PLAIN LANGUAGE TRANSLATION ENGINE
// =========================================================================
const LANG_STORAGE_KEY = "tashibee_language_mode";

// Comprehensive exact-phrase dictionary covering shared nav/HUD/footer + all 6 pages
const JARGON_TO_PLAIN_MAP = {
  // Header & Navigation
  "BEE_NET://TASHIBEE": "By Tashibee",
  "master_node: running": "Site Online",
  "NAV_GATEWAY": "Menu",
  "[01_HOME // Portal]": "Home",
  "[02_DOSSIER // About & Bio]": "About Me",
  "[03_VAULT // Projects & Code Archive]": "Projects",
  "[04_SUBCULTURE // Anime, Music & Dreams]": "Favorites & Ideas",
  "[05_CONTACT // Uplink & Socials]": "Contact",
  "[06_CONTACT // Uplink & Socials]": "Contact",
  "LVL 99 OVERLORD": "VIP Unlocked",
  "REBOOT": "Replay Intro",
  "SYNTHON": "Sound On",
  "MUTED": "Sound Off",
  "NEURAL_WAVELENGTH:": "PAGE COLOR WAVE:",
  "TAB_SPECTRUM:": "COLORS:",
  "[PORTAL // 432.0 Hz]": "Home Theme",
  "[DOSSIER // 528.0 Hz]": "About Me Theme",
  "[VAULT // 639.0 Hz]": "Projects Theme",
  "[SUBCULTURE // 741.0 Hz]": "Favorites Theme",
  "[PIPELINES // 852.0 Hz]": "Skills Theme",
  "[CONTACT // 963.0 Hz]": "Contact Theme",

  // Footer & Diagnostics
  "TASHIBEE // CYBER_HIVE": "Tashibee's Space",
  "HEURISTIC://SYSTEM_CREED": "OUR MOTTO",
  "UPLINK DIAGNOSTICS:": "WEBSITE CONNECTION:",
  "TEST LINK": "Check Connection",

  // Dossier (About) Page
  "INDEX_LOG://USER_PROFILE://ABOUT_CORE": "About Tashenea",
  "Subject:": "Name:",
  "Hex ID:": "Nickname:",
  "Faction:": "Faith:",
  "Security:": "Role:",
  "LEVEL_CORE": "Founder",
  "AESTHETIC_DECK://SOURCE_SELECTOR": "Profile Picture Style",
  "CURRENT LINK STATUS": "Find Me Online",
  "LINKEDIN_UPLINK": "LinkedIn Profile",
  "INSTAGRAM_FEED": "Instagram Page",
  "TWITCH_STREAM": "Twitch Live Stream",
  "MEM_LOG_CORE": "BIO",
  "Manifesto://Tashenea": "Hi, I'm Tashenea",
  "DOSSIER_ARCHIVE": "ABOUT ME",
  "COGNITIVE_ACCELERATOR://ACADEMIC_DOSSIER // Education & CS Studies": "My School & Tech Degrees",
  "FAITH_DIRECTIVES://CHRISTIAN_VALUES & CHURCH_HOME": "My Faith & Church Home",

  // Vault (Projects) Page
  "INDEX_LOG://PROJECT_ARCHIVE://PORTFOLIO_LOGS": "Projects & Code Portfolio",
  "DATA_VAULT://SYSTEM_LOGS // Projects & Code Archive": "My Projects & Code Gallery",
  "📁 ALL": "📁 All Projects",
  "🧠 AI & GRADUATE CS": "🧠 AI & Grad CS",
  "💻 WEB, CODE & GAMES": "💻 Web, Code & Games",
  "🎬 CONTENT & MEDIA": "🎬 Content & Media",
  "🚀 VENTURES & PRODUCTS": "🚀 Ventures & Products",
  "📁 PROJECT LIST": "📁 Project List",
  "🦖 T-REX GAME (DINO RUN)": "🦖 Play Dino Run Game",
  "MODULE://CANVAS_DINO_ENGINE": "Playable Browser Game",
  "T-REX DINO RUN // GOOGLE DINO GAME": "Playable Dino Runner Game",
  "Classic Chrome T-Rex Runner built in HTML5 Canvas with Cyber-Goth graphics, Web Audio synthesis & high-score tracking.": "The classic jumping dinosaur game, rebuilt from scratch with neon graphics, sound effects, and saved high scores.",
  "REBOOT / START": "Restart Game",
  "THEME TOGGLE": "Switch Colors",
  "GAME ENGINE SPECS": "HOW THIS GAME WORKS",
  "Built in standard 60 FPS HTML5 Canvas with custom AABB collision hitboxes, particle physics, Web Audio synthesizer jump SFX, and high scores saved to local storage.": "Runs smoothly at 60 frames per second right in your browser with custom jump physics, sound effects, and saved high scores.",
  "DIAGNOSTICS BUFFER IDLE": "Pick a Project to Preview",
  "Select any project, AI experiment, or student logging protocol from the Data Vault directory file listing to boot diagnostics.": "Click any project card on the left to read its full story, tech stack, and interactive previews here.",

  // Subculture (Hobbies & Dreams) Page
  "INDEX_LOG://SUB_CULTURE://INTERACTIVE_DREAM_DOCK": "Favorites, Hobbies & Community Ideas",
  "HOBBIES_LOG://METADATA": "Things I Love",
  "Interactive aesthetic indicators. Select any node below to decode my focus interests in anime, horror speculation, and deep allegorical fantasy.": "Click any category below to see my favorite anime, horror movies, books, and creative inspirations.",
  "[ONLINE]": "Open",
  "[ON_LINE]": "View",
  "DECRYPTED FOCUS: ANIME_NODE": "Currently Viewing: Anime",
  "ACTIVE_READ": "Selected",
  "Cyber-Anime Subculture Integration": "Favorite Anime & Manga",
  "AESTHETIC REFERENCE SAMPLES & LORE:": "MY TOP SHOWS & MOVIES:",
  "SYS_DREAM_DOCK": "IDEA BOX",
  "VISION://DREAM_INJECTOR // Community Survey & Feedback": "Share Your Recommendations & Ideas",
  "Your Node Email:": "Your Email:",
  "Protocol Category:": "Topic:",

  // Pipelines (Skills & Services) Page
  "INDEX_LOG://SKILL_MATRIX://SERVICES_NODE": "What I Teach & Create",
  "ACTUATING SYSTEM PROTOCOLS": "Skills, Guides & Content",
  "Select and initialize an executable sub-system protocol below to explore Teaching Tech roadmaps, Spooky Blogs, gothic culture analysis, and gaming stream channels.": "Click any card below to see my coding guides, spooky blog topics, and live gaming streams.",
  "TEACHING_TECH_MODULE.exe": "Learning Guide",
  "SPOOKY_BLOGS_PROTOCOL.dll": "Blog & Podcast",
  "GAMING_IDENTITY://TASHIBEE.sys": "Live Streams",
  "SYS_LOAD: 88%": "Focus: 88%",
  "SYS_LOAD: 95%": "Focus: 95%",
  "SYS_LOAD: 91%": "Focus: 91%",
  "⚙️ RUNNING PROTOCOL_METRICS:": "✨ What's Included:",
  "INITIATION: ONLINE": "Available Now",
  "EXPAND_NODE [🗁]": "Show Details",
  "LAUNCH STREAM://TASHIBEE": "Watch Live on Twitch",

  // Contact Page
  "INDEX_LOG://COMM_SIGNAL://CONTACT_INTERFACE": "Get In Touch",
  "SECURE_TUNNEL // Uplink & Contact": "Send Me a Message",
  "Submit your coordinate files and message logs. Our security pipeline encrypts transmissions via multi-hop nodes to verify secure handshakes. You can also support my educational content, community projects, and AI/ML studies via Support My Work.": "Have a question, want to collaborate, or just want to say hi? Fill out the form to send me a message — or use Support My Work to back my projects via PayPal.",
  "CIPHER_UPLINK Status : OK": "Contact Form: Ready",
  "TUNNEL_ROUTE: Port 3000 Verified": "Direct Email Delivery: Connected",
  "SUPPORT_MY_WORK: PayPal Active": "Support My Work: PayPal Active",
  "STRIKE_RATE: Stable": "Response Status: Active",
  "DIRECT SOCIAL MEDIA CHANNELS": "Follow Me on Social Media",
  "LIVE_LINKS": "Active",
  "TRANSMITTED SIGNALS HISTORY LOG": "Your Sent Messages",
  "SECURE_DOCK": "CONTACT FORM",
  "✉ SECURE_MESSAGE": "✉ Send Me a Message",
  "♥ SUPPORT_MY_WORK": "♥ Support My Work",
  "Draft generic transmissions, ask queries, or propose contract collaborations directly. This transaction registers instantly to the local buffer index.": "Send a question, project idea, or friendly hello right here — I'll get it straight in my inbox.",
  "SELECT SUPPORT AMOUNT:": "Pick a Support Amount:",
  "CUSTOM SUPPORT AMOUNT (USD $):": "Or Enter Your Own Amount ($):",
  "SENDER_COORDINATES://NAME": "Your Name",
  "TUNNEL_GATEWAY://EMAIL_UPLINK": "Your Email Address",
  "PROTOCOL_CATEGORY://TUNNEL_STREAM_FILTER": "What is this about?",
  "TRANSMISSION://RAW_MESSAGE_PAYLOAD": "Your Message",
  "Send Signal / Transmit Message": "Send Message"
};

function getLanguageMode() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === "plain" ? "plain" : "jargon";
  } catch (_) {
    return "jargon";
  }
}

function syncLanguageToggleControls(mode) {
  const isPlain = mode === "plain";
  const body = document.getElementById("main-body") || document.body;
  if (body) {
    body.classList.toggle("plain-mode", isPlain);
  }

  document.querySelectorAll("[data-lang-choice]").forEach((btn) => {
    const choice = btn.getAttribute("data-lang-choice");
    btn.setAttribute("aria-pressed", String(choice === mode));
  });

  // Update compact header toggle buttons
  document.querySelectorAll("[data-lang-compact-btn]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(isPlain));
    btn.setAttribute(
      "title",
      isPlain
        ? "Plain English is active — click to switch back to Tech Jargon"
        : "Tech Jargon is active — click to switch to Plain English"
    );
    const label = btn.querySelector("[data-lang-compact-label]");
    if (label) {
      label.textContent = isPlain ? "Plain English" : "Tech Jargon";
    }
    const icon = btn.querySelector("i");
    if (icon) {
      icon.setAttribute("data-lucide", isPlain ? "sparkles" : "terminal");
    }
  });
}

function applyPhraseTranslations(mode, animate) {
  const isPlain = mode === "plain";
  const selectors = [
    "header span",
    "header a",
    "header button",
    "main h1",
    "main h2",
    "main h3",
    "main h4",
    "main p",
    "main label",
    "main button",
    "main span",
    "main div",
    "footer span",
    "footer p",
    "footer button"
  ].join(",");

  document.querySelectorAll(selectors).forEach((el) => {
    // Skip elements already explicitly handled by data-jargon/data-plain
    if (el.hasAttribute("data-jargon") && el.hasAttribute("data-plain")) return;

    // Only translate leaf-ish text elements (or elements whose direct text matches)
    const hasElementChildren = el.children && el.children.length > 0;
    if (hasElementChildren) {
      // Allow icon+text labels/buttons where text sits in a direct Text node
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          const trimmed = node.nodeValue.trim();
          if (!trimmed) continue;
          if (!el.dataset.langOrigText && JARGON_TO_PLAIN_MAP[trimmed]) {
            el.dataset.langOrigText = trimmed;
          }
          const orig = el.dataset.langOrigText;
          if (orig && JARGON_TO_PLAIN_MAP[orig]) {
            const nextVal = isPlain ? JARGON_TO_PLAIN_MAP[orig] : orig;
            if (trimmed !== nextVal) {
              node.nodeValue = node.nodeValue.replace(trimmed, nextVal);
              if (animate) triggerLangMorph(el);
            }
          }
        }
      }
      return;
    }

    const trimmed = (el.textContent || "").trim();
    if (!trimmed) return;

    if (!el.dataset.langOrig && JARGON_TO_PLAIN_MAP[trimmed]) {
      el.dataset.langOrig = trimmed;
    }

    const orig = el.dataset.langOrig;
    if (orig && JARGON_TO_PLAIN_MAP[orig]) {
      const target = isPlain ? JARGON_TO_PLAIN_MAP[orig] : orig;
      if (trimmed !== target) {
        el.textContent = target;
        if (animate) triggerLangMorph(el);
      }
    }
  });
}

function triggerLangMorph(el) {
  if (!el || !el.classList) return;
  el.classList.remove("lang-swapping");
  void el.offsetWidth;
  el.classList.add("lang-swapping");
}

function applyLanguageMode(mode, animate = false) {
  const normalized = mode === "plain" ? "plain" : "jargon";
  const isPlain = normalized === "plain";

  syncLanguageToggleControls(normalized);

  // 1. Explicit data-jargon / data-plain elements
  document.querySelectorAll("[data-jargon][data-plain]").forEach((el) => {
    const target = isPlain ? el.getAttribute("data-plain") : el.getAttribute("data-jargon");
    if (target !== null && el.textContent.trim() !== target.trim()) {
      el.textContent = target;
      if (animate) triggerLangMorph(el);
    }
  });

  // 2. Explicit placeholder attributes
  document.querySelectorAll("[data-jargon-placeholder][data-plain-placeholder]").forEach((el) => {
    const target = isPlain
      ? el.getAttribute("data-plain-placeholder")
      : el.getAttribute("data-jargon-placeholder");
    if (target !== null) {
      el.setAttribute("placeholder", target);
    }
  });

  // 3. Site-wide phrase dictionary across all 6 pages
  applyPhraseTranslations(normalized, animate);

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function setLanguageMode(mode, userTriggered = true) {
  const normalized = mode === "plain" ? "plain" : "jargon";
  try {
    localStorage.setItem(LANG_STORAGE_KEY, normalized);
  } catch (_) {}

  applyLanguageMode(normalized, userTriggered);

  if (userTriggered && typeof playCyberSound === "function") {
    playCyberSound(normalized === "plain" ? "neural" : "beep");
  }
}

function toggleLanguageMode() {
  const next = getLanguageMode() === "plain" ? "jargon" : "plain";
  setLanguageMode(next, true);
}

function mountHeaderLanguageToggle() {
  const mode = getLanguageMode();
  const isPlain = mode === "plain";

  // 1. Desktop taskbar toggle button (mounted cleanly on all 6 pages)
  const taskbar = document.getElementById("taskbar-controls");
  if (taskbar && !document.getElementById("header-lang-toggle-btn")) {
    const btn = document.createElement("button");
    btn.id = "header-lang-toggle-btn";
    btn.type = "button";
    btn.setAttribute("data-lang-compact-btn", "true");
    btn.setAttribute("aria-pressed", String(isPlain));
    btn.className = "lang-toggle-compact";
    btn.onclick = () => toggleLanguageMode();
    btn.innerHTML = `
      <i data-lucide="${isPlain ? "sparkles" : "terminal"}" class="w-3.5 h-3.5"></i>
      <span data-lang-compact-label>${isPlain ? "Plain English" : "Tech Jargon"}</span>
    `;
    taskbar.insertBefore(btn, taskbar.firstChild);
  }

  // 2. Mobile header quick toggle right beside the Menu button
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  if (mobileMenuBtn && mobileMenuBtn.parentElement && !document.getElementById("mobile-lang-toggle-btn")) {
    const mobileBtn = document.createElement("button");
    mobileBtn.id = "mobile-lang-toggle-btn";
    mobileBtn.type = "button";
    mobileBtn.setAttribute("data-lang-compact-btn", "true");
    mobileBtn.setAttribute("aria-pressed", String(isPlain));
    mobileBtn.className = "md:hidden lang-toggle-compact";
    mobileBtn.onclick = () => toggleLanguageMode();
    mobileBtn.innerHTML = `
      <i data-lucide="${isPlain ? "sparkles" : "terminal"}" class="w-3.5 h-3.5"></i>
      <span data-lang-compact-label>${isPlain ? "Plain English" : "Tech Jargon"}</span>
    `;
    mobileMenuBtn.parentElement.insertBefore(mobileBtn, mobileMenuBtn);
  }
}

// =========================================================================
// SMOOTH MULTI-PAGE NAVIGATION TRANSITIONS
// =========================================================================
const PAGE_TRANSITION_META = {
  "index.html": { jargon: "ROUTING // 01_HOME", plain: "Heading to Home...", accent: "#00f0ff" },
  "dossier.html": { jargon: "ROUTING // 02_DOSSIER", plain: "Opening About Me...", accent: "#ff007f" },
  "vault.html": { jargon: "ROUTING // 03_VAULT", plain: "Opening Projects...", accent: "#a855f7" },
  "subculture.html": { jargon: "ROUTING // 04_SUBCULTURE", plain: "Opening Favorites & Ideas...", accent: "#facc15" },
  "pipelines.html": { jargon: "ROUTING // 05_PIPELINES", plain: "Opening Skills & Guides...", accent: "#06b6d4" },
  "contact.html": { jargon: "ROUTING // 06_CONTACT", plain: "Opening Contact...", accent: "#39ff14" }
};

let isNavigatingAway = false;

function ensureTransitionCurtain() {
  let curtain = document.getElementById("page-transition-curtain");
  if (!curtain) {
    curtain = document.createElement("div");
    curtain.id = "page-transition-curtain";
    curtain.setAttribute("aria-hidden", "true");
    curtain.innerHTML = `
      <div class="ptc-progress"></div>
      <div class="ptc-badge">
        <span class="ptc-dot"></span>
        <span id="ptc-label">Loading...</span>
      </div>
    `;
    document.body.appendChild(curtain);
  }
  return curtain;
}

function resetPageTransitionState() {
  isNavigatingAway = false;
  const body = document.getElementById("main-body") || document.body;
  if (body) body.classList.remove("page-exiting");
  const curtain = document.getElementById("page-transition-curtain");
  if (curtain) curtain.classList.remove("active");
}

function navigateSmoothlyTo(targetHref) {
  if (!targetHref || isNavigatingAway) return;

  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) {
    window.location.href = targetHref;
    return;
  }

  isNavigatingAway = true;

  const cleanFile = targetHref.split(/[?#]/)[0].split("/").pop() || "index.html";
  const meta = PAGE_TRANSITION_META[cleanFile] || {
    jargon: "ROUTING // NEXT_PAGE",
    plain: "Loading next page...",
    accent: "#00f0ff"
  };

  const curtain = ensureTransitionCurtain();
  const labelEl = document.getElementById("ptc-label");
  curtain.style.setProperty("--ptc-accent", meta.accent);
  if (labelEl) {
    labelEl.textContent = getLanguageMode() === "plain" ? meta.plain : meta.jargon;
  }

  const body = document.getElementById("main-body") || document.body;
  if (body) body.classList.add("page-exiting");

  requestAnimationFrame(() => {
    curtain.classList.add("active");
  });

  setTimeout(() => {
    window.location.href = targetHref;
  }, 210);
}

function initSmoothPageTransitions() {
  ensureTransitionCurtain();
  resetPageTransitionState();

  if (window.__smoothTransitionsBound) return;
  window.__smoothTransitionsBound = true;

  // Recover cleanly from browser Back/Forward cache (bfcache)
  window.addEventListener("pageshow", () => {
    resetPageTransitionState();
  });

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const link = e.target.closest("a[href]");
    if (!link) return;
    if (link.hasAttribute("download")) return;
    const targetAttr = (link.getAttribute("target") || "").toLowerCase();
    if (targetAttr && targetAttr !== "_self") return;

    const rawHref = (link.getAttribute("href") || "").trim();
    if (
      !rawHref ||
      rawHref.startsWith("#") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:") ||
      rawHref.startsWith("javascript:")
    ) {
      return;
    }

    let resolved;
    try {
      resolved = new URL(rawHref, window.location.href);
    } catch (_) {
      return;
    }

    if (resolved.origin !== window.location.origin) return;

    // Ignore exact same page + hash scroll
    const currentPath = window.location.pathname.split("/").pop() || "index.html";
    const targetPath = resolved.pathname.split("/").pop() || "index.html";
    if (currentPath === targetPath && resolved.search === window.location.search) {
      return;
    }

    e.preventDefault();
    navigateSmoothlyTo(resolved.href);
  });
}

// Initialization
document.addEventListener("DOMContentLoaded", () => {
  // Apply saved language mode immediately (including on the initial boot screen!)
  applyLanguageMode(getLanguageMode(), false);
  initSmoothPageTransitions();

  const bootScreen = document.getElementById("boot-screen");
  const workspaceScreen = document.getElementById("workspace-screen");

  if (bootScreen) {
    let booted = false;
    try {
      // If the page is reloaded, or we navigate directly without coming from a subpage,
      // reset the boot state so the loading screen is always shown first.
      let isReload = false;
      const navs = performance.getEntriesByType("navigation");
      if (navs && navs.length > 0) {
        isReload = navs[0].type === "reload";
      }

      const referrer = document.referrer || "";
      const isInternalNav = referrer.includes("dossier.html") || 
                            referrer.includes("vault.html") || 
                            referrer.includes("subculture.html") || 
                            referrer.includes("pipelines.html") || 
                            referrer.includes("contact.html") ||
                            referrer.includes("index.html");

      if (isReload || !isInternalNav) {
        sessionStorage.removeItem("bee_net_booted");
      }

      booted = sessionStorage.getItem("bee_net_booted") === "true";
    } catch (_) {}

    if (booted) {
      bootScreen.remove();
      if (workspaceScreen) {
        workspaceScreen.classList.remove("hidden");
      }
      initializePageComponents();
    } else {
      if (window.lucide) window.lucide.createIcons();
      startBootSequence();
    }
  } else {
    if (workspaceScreen) {
      workspaceScreen.classList.remove("hidden");
    }
    initializePageComponents();
  }
});

// Expose functions to global scope (window) for inline HTML event attributes compatibility
window.toggleAudioMute = toggleAudioMute;
window.playCyberSound = playCyberSound;
window.toggleCRT = toggleCRT;
window.rebootOS = rebootOS;
window.handleAccess = handleAccess;
window.selectHobby = selectHobby;
window.deleteDream = deleteDream;
window.injectDream = injectDream;
window.toggleSkillDetail = toggleSkillDetail;
window.filterArchive = filterArchive;
window.selectLogDiagnostics = selectLogDiagnostics;
window.setContactMode = setContactMode;
window.selectCoffeeAmount = selectCoffeeAmount;
window.handleCustomCoffee = handleCustomCoffee;
window.handleTransmit = handleTransmit;
window.switchProfileImageSource = switchProfileImageSource;
window.replayCanvaVideo = replayCanvaVideo;
window.toggleMobileMenu = toggleMobileMenu;
window.closeMobileMenu = closeMobileMenu;
window.setNewsletterSubscribe = setNewsletterSubscribe;
window.setAnonymousPost = setAnonymousPost;
window.filterDreams = filterDreams;
window.toggleMatrixRain = toggleMatrixRain;
window.stopMatrixRainAndDisable = stopMatrixRainAndDisable;
window.triggerScreenGlitch = triggerScreenGlitch;
window.handleTerminalSubmit = handleTerminalSubmit;
window.processHackerCommand = processHackerCommand;
window.triggerSystemHack = triggerSystemHack;
window.openHackModal = openHackModal;
window.closeHackModal = closeHackModal;
window.setCyberTheme = setCyberTheme;
window.runFooterDiagnostics = runFooterDiagnostics;
window.switchCodingSubTab = switchCodingSubTab;
window.startTRexGame = startTRexGame;
window.triggerTRexJump = triggerTRexJump;
window.triggerTRexDuck = triggerTRexDuck;
window.toggleTRexTheme = toggleTRexTheme;
window.openTRexGameModal = openTRexGameModal;
window.closeTRexGameModal = closeTRexGameModal;
window.skipBootSequence = skipBootSequence;
window.setNeuralWavelengthTheme = setNeuralWavelengthTheme;
window.cycleNeuralWaveMode = cycleNeuralWaveMode;
window.toggleNeuralWavelengthSize = toggleNeuralWavelengthSize;
window.getLanguageMode = getLanguageMode;
window.setLanguageMode = setLanguageMode;
window.toggleLanguageMode = toggleLanguageMode;
window.navigateSmoothlyTo = navigateSmoothlyTo;


