// ===== AUTHENTICATION & ACCOUNT SYSTEM =====
const AUTH_KEY = "teamup_user";
const ACCOUNTS_KEY = "teamup_accounts";
let currentUser = null;

function loadUser() {
  const s = localStorage.getItem(AUTH_KEY);
  if (s) {
    try { currentUser = JSON.parse(s); } catch(e) { currentUser = null; }
  }
  return currentUser;
}

function saveUser(user) {
  currentUser = user;
  localStorage.setItem(AUTH_KEY, JSON.stringify(user));
}

function getAllAccounts() {
  const s = localStorage.getItem(ACCOUNTS_KEY);
  if (s) {
    try { return JSON.parse(s); } catch(e) { return []; }
  }
  return [];
}

function saveAllAccounts(accounts) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function hashPassword(pwd) {
  let hash = 0;
  for (let i = 0; i < pwd.length; i++) {
    const char = pwd.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
}


function completeLogin(account) {
  if (!account) return;
  saveUser(account);
  hideAuthModal();
  updateUserDisplay();
  updateTeamVisibility();
  updatePostList();
  const teamOverlay = document.getElementById('team-overlay');
  const completed = localStorage.getItem('teamFormCompleted') === 'true';
  if (!completed && teamOverlay) {
    setTimeout(() => { teamOverlay.style.display = 'flex'; }, 300);
  }
}

function showAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'flex';
}

function hideAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'none';
}

function normalizeProfileList(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.split(',').map((entry) => entry.trim()).filter(Boolean);
  }
  return [];
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createAccount(email, password, displayName, avatarUrl, profile = {}) {
  const accounts = getAllAccounts();
  const existingIdx = accounts.findIndex(a => a.email === email);
  if (existingIdx >= 0) return null;
  const account = {
    id: crypto.randomUUID(),
    email,
    passwordHash: hashPassword(password),
    displayName,
    avatarUrl,
    psnName: profile.psnName || null,
    xboxName: profile.xboxName || null,
    switchName: profile.switchName || null,
    discordName: profile.discordName || null,
    age: Number.isFinite(Number(profile.age)) ? Number(profile.age) : null,
    timezone: profile.timezone ? String(profile.timezone).trim() : null,
    games: normalizeProfileList(profile.games),
    micEnabled: !!profile.micEnabled,
    playWithAges: normalizeProfileList(profile.playWithAges),
    createdAt: Date.now()
  };
  accounts.push(account);
  saveAllAccounts(accounts);
  return account;
}

function verifyAccount(email, password) {
  const accounts = getAllAccounts();
  const acc = accounts.find(a => a.email === email && a.passwordHash === hashPassword(password));
  return acc || null;
}

function hideAvatarModal() {
  const modal = document.getElementById('avatar-modal');
  if (modal) modal.style.display = 'none';
}

function updateUserDisplay() {
  const accountBtn = document.getElementById('account-btn');
  const accountMenu = document.getElementById('account-menu');
  const authorField = document.getElementById('author');
  if (accountMenu) accountMenu.style.display = 'none';
  if (currentUser && accountBtn) {
    const displayName = currentUser.displayName || 'Player';
    accountBtn.textContent = displayName;
    if (authorField && !authorField.value.trim()) authorField.value = displayName;
  } else if (accountBtn) {
    accountBtn.textContent = 'Log in';
    if (authorField && !authorField.value.trim()) authorField.value = '';
  }
  syncChatComposerState();
}

function getCurrentMessageUsername() {
  return currentUser && currentUser.displayName ? currentUser.displayName.trim() : '';
}

function syncChatComposerState() {
  const canMessage = !!getCurrentMessageUsername();
  const oneVOneBtn = document.getElementById('chat-1v1');
  if (chatSendBtn) chatSendBtn.disabled = !canMessage;
  if (oneVOneBtn) oneVOneBtn.disabled = !canMessage;
  if (chatTextInput) {
    chatTextInput.disabled = !canMessage;
    chatTextInput.placeholder = canMessage ? 'Write a message...' : 'Log in to send messages';
  }
}

function getLiveWebsitePlayerCount() {
  const names = new Set();
  const addName = (value) => {
    if (!value) return;
    const trimmed = String(value).trim();
    if (trimmed) names.add(trimmed.toLowerCase());
  };

  const posts = loadPosts();
  posts.forEach((post) => addName(post.author));

  loadChats().forEach((chat) => {
    (chat.participants || []).forEach(addName);
  });

  loadRequests().forEach((request) => {
    addName(request.from);
    addName(request.to);
  });

  addName(getCurrentMessageUsername());
  return names.size;
}

// Game characters for avatar selection (images from popular games)
const GAME_CHARACTERS = {
  "Apex Legends": [
    "https://images.unsplash.com/photo-1511379938547-c1f69b13d835?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1569163139394-de4798aa62b6?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1538481143235-2d225c6e1e34?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1535323627126-e5a1db8fb433?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1506157786151-b8491531f063?w=150&h=150&fit=crop"
  ],
  "Genshin Impact": [
    "https://images.unsplash.com/photo-1542779411-d33e39e2aaaa?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1577720643272-265e434e4f3f?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1576096160099-112d472c6f1d?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1552337613-74a440642117?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1573481297535-e72ce6b8b419?w=150&h=150&fit=crop"
  ],
  "Fortnite": [
    "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1537903904737-13fc5b3e4db3?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1572986773206-416f06e38d76?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1618825212175-5e325c86fef4?w=150&h=150&fit=crop"
  ],
  "Roblox": [
    "https://images.unsplash.com/photo-1531492746076-161ca9bcad58?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1573208135351-84eaf86d621a?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1516912481808-846ec9b29ffd?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1566492031773-3928b67a621c?w=150&h=150&fit=crop"
  ],
  "Overwatch 2": [
    "https://images.unsplash.com/photo-1514432324607-2e467f4af445?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1535405557558-afc4877a26fc?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1539571696357-5a69c006ae30?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1535323627126-e5a1db8fb433?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=150&h=150&fit=crop"
  ],
  "Marvel Rivals": [
    "https://images.unsplash.com/photo-1578926078328-123alangalan?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1524661135-423995f22d0b?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1543722530-d2c3201371e7?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1537903904737-13fc5b3e4db3?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=150&h=150&fit=crop"
  ],
  "Rocket League": [
    "https://images.unsplash.com/photo-1506157786151-b8491531f063?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1511379938547-c1f69b13d835?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1569163139394-de4798aa62b6?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1538481143235-2d225c6e1e34?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1535323627126-e5a1db8fb433?w=150&h=150&fit=crop"
  ],
  "Minecraft": [
    "https://images.unsplash.com/photo-1577720643272-265e434e4f3f?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1542779411-d33e39e2aaaa?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1576096160099-112d472c6f1d?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1552337613-74a440642117?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1573481297535-e72ce6b8b419?w=150&h=150&fit=crop"
  ],
  "Rainbow Six Siege": [
    "https://images.unsplash.com/photo-1572986773206-416f06e38d76?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1537903904737-13fc5b3e4db3?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1618825212175-5e325c86fef4?w=150&h=150&fit=crop"
  ],
  "Fall Guys": [
    "https://images.unsplash.com/photo-1531492746076-161ca9bcad58?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1573208135351-84eaf86d621a?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1516912481808-846ec9b29ffd?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1514432324607-2e467f4af445?w=150&h=150&fit=crop",
    "https://images.unsplash.com/photo-1535405557558-afc4877a26fc?w=150&h=150&fit=crop"
  ]
};

function populateAvatarGrid() {
  const grid = document.getElementById('avatar-grid');
  if (!grid) return;
  grid.innerHTML = '';
  let avatarCount = 0;
  for (const game of games) {
    const chars = GAME_CHARACTERS[game] || [];
    for (const char of chars) {
      const avatarBtn = document.createElement('button');
      avatarBtn.type = 'button';
      avatarBtn.className = 'avatar-option';
      avatarBtn.innerHTML = `<img src="${char}" alt="avatar" style="width:100%;height:100%;object-fit:cover;border-radius:8px;" />`;
      avatarBtn.addEventListener('click', () => {
        document.querySelectorAll('.avatar-option').forEach(a => a.classList.remove('selected'));
        avatarBtn.classList.add('selected');
        avatarBtn.dataset.selected = char;
      });
      grid.appendChild(avatarBtn);
      avatarCount++;
      if (avatarCount >= 16) break;
    }
    if (avatarCount >= 16) break;
  }
}

function initAuthFlow() {
  loadUser();
  hideAuthModal();
  hideAvatarModal();
  updateUserDisplay();
}

// Auth modal handlers
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const loginBtn = document.getElementById('login-btn');
const signupBtn = document.getElementById('signup-btn');
const switchSignup = document.getElementById('switch-signup');
const switchLogin = document.getElementById('switch-login');

if (switchSignup) switchSignup.addEventListener('click', () => {
  if (loginForm) loginForm.style.display = 'none';
  if (signupForm) signupForm.style.display = 'block';
});

if (switchLogin) switchLogin.addEventListener('click', () => {
  if (loginForm) loginForm.style.display = 'block';
  if (signupForm) signupForm.style.display = 'none';
});

if (loginBtn) loginBtn.addEventListener('click', () => {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const error = document.getElementById('login-error');
  if (!email || !password) {
    if (error) error.textContent = 'Email and password required.';
    return;
  }
  const acc = verifyAccount(email, password);
  if (!acc) {
    if (error) error.textContent = 'Invalid email or password.';
    return;
  }
  completeLogin(acc);
  if (error) error.textContent = '';
});

if (signupBtn) signupBtn.addEventListener('click', () => {
  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const confirm = document.getElementById('signup-confirm').value;
  const error = document.getElementById('signup-error');
  if (!email || !password || !confirm) {
    if (error) error.textContent = 'Email and password are required.';
    return;
  }
  if (password !== confirm) {
    if (error) error.textContent = 'Passwords do not match.';
    return;
  }
  if (password.length < 4) {
    if (error) error.textContent = 'Password must be at least 4 characters.';
    return;
  }
  const profile = {
    age: document.getElementById('signup-age').value ? parseInt(document.getElementById('signup-age').value, 10) : null,
    timezone: document.getElementById('signup-timezone').value.trim() || null,
    psnName: document.getElementById('signup-psn').value.trim() || null,
    xboxName: document.getElementById('signup-xbox').value.trim() || null,
    switchName: document.getElementById('signup-switch').value.trim() || null,
    discordName: document.getElementById('signup-discord').value.trim() || null,
  };
  const acc = createAccount(email, password, email.split('@')[0], '', profile);
  if (!acc) {
    if (error) error.textContent = 'Email already registered.';
    return;
  }
  saveUser(acc);
  hideAuthModal();
  updateUserDisplay();
  updateTeamVisibility();
  const teamOverlay = document.getElementById('team-overlay');
  if (teamOverlay) {
    setTimeout(() => { teamOverlay.style.display = 'flex'; }, 300);
  }
  if (error) error.textContent = '';
});

const signupSkip = document.getElementById('signup-skip');
if (signupSkip) signupSkip.addEventListener('click', () => {
  ['signup-psn', 'signup-xbox', 'signup-switch', 'signup-discord'].forEach(id => {
    const input = document.getElementById(id);
    if (input) input.value = '';
  });
  alert('Optional handles skipped. You can add them later from your profile.');
});

const accountBtn = document.getElementById('account-btn');
const accountMenu = document.getElementById('account-menu');
const changeNameBtn = document.getElementById('change-name-btn');
const logoutBtn = document.getElementById('logout-btn');

if (accountBtn) {
  accountBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (currentUser) {
      if (accountMenu) {
        accountMenu.style.display = accountMenu.style.display === 'block' ? 'none' : 'block';
      }
    } else {
      showAuthModal();
    }
  });
}

document.addEventListener('click', (event) => {
  if (accountMenu && event.target !== accountBtn && !accountMenu.contains(event.target)) {
    accountMenu.style.display = 'none';
  }
});

const closeAuthModalBtn = document.getElementById('close-auth-modal');
if (closeAuthModalBtn) closeAuthModalBtn.addEventListener('click', hideAuthModal);
const authModalElem = document.getElementById('auth-modal');
if (authModalElem) authModalElem.addEventListener('click', (event) => {
  if (event.target === authModalElem) hideAuthModal();
});

if (logoutBtn) logoutBtn.addEventListener('click', () => {
  currentUser = null;
  localStorage.removeItem(AUTH_KEY);
  hideAuthModal();
  if (document.getElementById('login-email')) document.getElementById('login-email').value = '';
  if (document.getElementById('login-password')) document.getElementById('login-password').value = '';
  if (document.getElementById('signup-email')) document.getElementById('signup-email').value = '';
  if (document.getElementById('signup-password')) document.getElementById('signup-password').value = '';
  if (document.getElementById('signup-confirm')) document.getElementById('signup-confirm').value = '';
  updateUserDisplay();
});

if (changeNameBtn) changeNameBtn.addEventListener('click', () => {
  if (currentUser) {
    showProfileModal(currentUser.displayName);
  } else {
    showAuthModal();
  }
  if (accountMenu) accountMenu.style.display = 'none';
});

const closeProfileModalBtn = document.getElementById('close-profile-modal');
if (closeProfileModalBtn) closeProfileModalBtn.addEventListener('click', hideProfileModal);
const profileModalElem = document.getElementById('profile-modal');
if (profileModalElem) profileModalElem.addEventListener('click', (event) => {
  if (event.target === profileModalElem) hideProfileModal();
});

// Avatar selection modal
const displayNameInput = document.getElementById('display-name');
const confirmAvatarBtn = document.getElementById('confirm-avatar');
if (confirmAvatarBtn) confirmAvatarBtn.addEventListener('click', () => {
  const displayName = displayNameInput.value.trim();
  const selected = document.querySelector('.avatar-option.selected');
  if (!displayName) {
    alert('Please enter a display name.');
    return;
  }
  if (!selected || !selected.dataset.selected) {
    alert('Please select an avatar.');
    return;
  }
  currentUser.displayName = displayName;
  currentUser.avatarUrl = selected.dataset.selected;
  saveUser(currentUser);
  const accounts = getAllAccounts();
  const idx = accounts.findIndex(a => a.id === currentUser.id);
  if (idx >= 0) {
    accounts[idx] = currentUser;
    saveAllAccounts(accounts);
  }
  hideAvatarModal();
  updateUserDisplay();
  updatePostList();
});

// ===== MAIN APP DATA =====
const STORAGE_KEY = "crossGameLFG_posts";
const postForm = document.getElementById("post-form");
const postList = document.getElementById("post-list");
const gameFilter = document.getElementById("game-filter");
const roleFilter = document.getElementById("role-filter");
const listingPreview = document.getElementById("listing-preview");
const clearStorageButton = document.getElementById("clear-storage");
const serverButtons = document.querySelectorAll(".server-button");
const gameSelect = document.getElementById("game");
const ageInput = document.getElementById("age");
const teamAgeFrom = document.getElementById("age-from");
const teamAgeTo = document.getElementById("age-to");
const compatibilityMessage = document.getElementById("compatibility-message");
const teamForm = document.getElementById("team-form");
const teamOverlay = document.getElementById("team-overlay");
const teamCloseButton = document.getElementById("team-close");
const teamBackButton = document.getElementById("team-back");
const requestsListElem = document.getElementById('requests-list');
const chatsListElem = document.getElementById('chats-list');
const chatWindowElem = document.getElementById('chat-window');
const chatMessagesElem = document.getElementById('chat-messages');
const chatTextInput = document.getElementById('chat-text');
const chatOneVOneBtn = document.getElementById('chat-1v1');
const chatSendBtn = document.getElementById('chat-send');
const chatGifBtn = null;

const gamemodeSelect = document.getElementById('gamemode');


// Limited game list as requested — only show these games in the UI
const games = [
  "Apex Legends",
  "Fortnite",
  "Genshin Impact",
  "Minecraft",
  "Marvel Rivals",
  "Overwatch 2",
  "Rainbow Six Siege",
  "Roblox",
  "Rocket League",
  "Valorant"
];


// Per-game ordered rank lists for the selected games
const RANKS = {
  "Apex Legends": ["Rookie","Bronze","Silver","Gold","Platinum","Diamond","Master","Apex Predator"],
  "Fortnite": ["Bronze","Silver","Gold","Platinum","Diamond","Elite","Champion","Unreal"],
  "Genshin Impact": ["No Rank","Traveler","Adventurer","Veteran","Expert"],
  "Minecraft": ["No Rank","Novice","Apprentice","Adept","Expert","Master"],
  "Marvel Rivals": ["No Rank","Bronze","Silver","Gold","Platinum","Diamond","Champion"],
  "Overwatch 2": ["No Rank","Bronze","Silver","Gold","Platinum","Diamond","Master","Grandmaster","Top 500"],
  "Rainbow Six Siege": ["No Rank","Copper","Bronze","Silver","Gold","Platinum","Diamond","Champion"],
  "Roblox": ["No Rank","Beginner","Intermediate","Advanced","Expert"],
  "Rocket League": ["No Rank","Bronze","Silver","Gold","Platinum","Diamond","Champion","Grand Champion","Supersonic Legend"],
  "Valorant": ["No Rank","Iron","Bronze","Silver","Gold","Platinum","Diamond","Ascendant","Immortal","Radiant"],
  // Default fallback
  "__default": ["No Rank", "Beginner", "Intermediate", "Advanced", "Expert", "Pro"]
};

// Helper to get ordered ranks for a game (fallback to default)
function ranksForGame(game) {
  return RANKS[game] || RANKS["__default"];
}

// Game modes for each game
const GAMEMODES = {
  "Fortnite": ["Duos", "Trios", "Squads", "Team Rumble", "Reload", "Fortnite OG", "Creative"],
  "Apex Legends": ["Duos", "Trios", "Squads", "Ranked Duos", "Ranked Trios"],
  "Valorant": ["Unranked", "Ranked", "Deathmatch", "Spike Rush", "Team Deathmatch"],
  "Rocket League": ["2v2", "3v3", "4v4", "Rumble", "Snowday", "Heatseeker", "Hoops", "Dropshot"],
  "Overwatch 2": ["Quick Play", "Competitive", "Arcade", "Deathmatch", "Elimination"],
  "Rainbow Six Siege": ["Unranked", "Ranked", "Casual", "Event"],
  "Minecraft": ["Survival", "Creative", "Adventure", "Speedrun", "SkyBlock", "PvP", "Hypixel", "2b2t", "CubeCraft", "Mineplex", "The Hive", "Lifeboat Network"],
  "Roblox": ["Obby", "Tycoon", "Roleplay", "Combat", "Parkour", "Simulator"],
  "Genshin Impact": ["Open World", "Spiral Abyss", "Domains", "Events", "Co-op"],
  "Marvel Rivals": ["Quick Match", "Ranked", "Team Deathmatch", "Team Objective"],
  "__default": ["Any", "Casual", "Competitive"]
};

function gameModesForGame(game) {
  return GAMEMODES[game] || GAMEMODES["__default"];
}

const gameAccountDatabase = {
  Valorant: {
    vipermain: { rank: "Immortal", stats: "48W / 12L", details: "Radiant climb, 1.5 KD" },
    phantomqueen: { rank: "Ascendant", stats: "34W / 18L", details: "90% headshot accuracy" },
  },
  Minecraft: {
    builderbee: { rank: "Adept Builder", stats: "30 completed maps", details: "7 community servers joined" },
    redstonepro: { rank: "Master Crafter", stats: "4,200 blocks placed", details: "Nether fortress specialist" },
  },
  Fortnite: {
    stormrider: { rank: "Champion", stats: "22 wins this month", details: "Squad power 1450" },
    titanfall: { rank: "Legend", stats: "18 solo wins", details: "Tilted Towers expert" },
  },
  Roblox: {
    rbx_gamer: { rank: "Rising Star", stats: "12 events hosted", details: "Popular obby creator" },
    pixelpal: { rank: "VIP", stats: "55 games played", details: "Top-rated roleplay host" },
  },
  "League of Legends": {
    summonersage: { rank: "Diamond", stats: "60% win rate", details: "Top lane heavy damage" },
  },
  "Apex Legends": {
    skyhunter: { rank: "Apex Predator", stats: "51W / 18L", details: "Wraith main" },
  },
  "Overwatch 2": {
    pulsefire: { rank: "Master", stats: "45% K/D", details: "Support main" },
  },
};

function normalizePlayerName(name) {
  return name.trim().toLowerCase();
}

function lookupGameAccount(name, game) {
  const gameData = gameAccountDatabase[game];
  if (!gameData) return null;
  return gameData[normalizePlayerName(name)] || null;
}

const initialPosts = [
  {
    id: crypto.randomUUID(),
    game: "Valorant",
    author: "ViperMain",
    role: "DPS",
    age: 21,
    platform: "PC",
    server: "North America East",
    rank: "Immortal",
    description: "Looking for a ranked duo or trio. Mic ready, chill voice chat, radiance climbing.",
    createdAt: Date.now() - 3600000,
  },
  {
    id: crypto.randomUUID(),
    game: "Minecraft",
    author: "BuilderBee",
    role: "Casual",
    age: 16,
    platform: "Java",
    server: "EU",
    rank: "Adept Builder",
    description: "Need 2 players for a survival co-op world. Looking for friendly builders and explorers.",
    createdAt: Date.now() - 7200000,
  },
  {
    id: crypto.randomUUID(),
    game: "Fortnite",
    author: "StormRider",
    role: "Squad",
    age: 24,
    platform: "PC",
    server: "North America West",
    rank: "Champion",
    description: "Creative mode and a few Battle Royale rounds. Open to chill teammates.",
    createdAt: Date.now() - 5400000,
  },
  {
    id: crypto.randomUUID(),
    game: "Roblox",
    author: "RBX_Gamer",
    role: "Any",
    age: 17,
    platform: "Mobile",
    server: "Asia",
    rank: "Rising Star",
    description: "Playing a Roblox adventure game, need 3 more players. Friendly and beginner-friendly.",
    createdAt: Date.now() - 3000000,
  },
];

function loadPosts() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initialPosts));
    return initialPosts;
  }
  try {
    return JSON.parse(stored) || initialPosts;
  } catch (error) {
    console.error("Could not parse posts", error);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initialPosts));
    return initialPosts;
  }
}

function savePosts(posts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}

// account persistence functions removed — account connect UI was removed
function saveAccountInfo(info) {
  /* no-op */
}

function loadAccountInfo() {
  return null;
}

function updateAccountStatus() {
  /* no-op */
}

function isAgeRestricted(postAge) {
  const min = parseInt(teamAgeFrom.value, 10);
  const max = parseInt(teamAgeTo.value, 10);
  if (Number.isNaN(min) || Number.isNaN(max)) return false;
  if (min < 18 && max >= 18) return true;
  if (max < 18) return postAge >= 18;
  if (min >= 18) return postAge < 18;
  return false;
}

function setCompatibilityMessage() {
  const min = parseInt(teamAgeFrom.value, 10);
  const max = parseInt(teamAgeTo.value, 10);
  if (Number.isNaN(min) || Number.isNaN(max)) {
    compatibilityMessage.style.display = "none";
    return;
  }
  if (min < 18 && max >= 18) {
    compatibilityMessage.textContent = "Teams cannot mix players under 18 with players 18 and older. Please adjust your age range.";
    compatibilityMessage.style.display = "block";
  } else {
    compatibilityMessage.style.display = "none";
  }
}

// Team form persistence and visibility
function saveTeamInfo(obj) {
  localStorage.setItem('teamInfo', JSON.stringify(obj));
  localStorage.setItem('teamFormCompleted', 'true');
}

function loadTeamInfo() {
  const s = localStorage.getItem('teamInfo');
  return s ? JSON.parse(s) : null;
}

function isTeamFormComplete() {
  if (!teamForm) return false;
  const fields = teamForm.querySelectorAll("input[type='text'], input[type='number'], select, textarea");
  for (const f of fields) {
    // ignore optional checkbox inputs by selector above
    if (f.tagName.toLowerCase() === 'select' || f.type === 'text' || f.type === 'number' || f.tagName.toLowerCase() === 'textarea') {
      if (!f.value || !String(f.value).trim()) return false;
    }
  }
  return true;
}

function updateTeamVisibility() {
  const completed = localStorage.getItem('teamFormCompleted') === 'true';
  if (completed) {
    if (teamOverlay) teamOverlay.style.display = 'none';
  } else {
    if (teamOverlay) teamOverlay.style.display = 'none';
  }
}

function handleTeamSubmit(event) {
  event.preventDefault();
  if (!isTeamFormComplete()) {
    alert('Please fill out all team fields before continuing.');
    return;
  }
  const info = {
    ageFrom: document.getElementById('age-from').value,
    ageTo: document.getElementById('age-to').value,
    location: document.getElementById('location').value,
    language: document.getElementById('language').value,
    microphone: document.getElementById('microphone').checked,
    timezone: document.getElementById('timezone').value,
  };
  saveTeamInfo(info);
  localStorage.setItem('teamFormCompleted', 'true');
  if (teamOverlay) teamOverlay.style.display = 'none';
  alert('Team info saved.');
}

function openTeamOverlay() {
  localStorage.setItem('teamFormCompleted', 'false');
  if (teamOverlay) teamOverlay.style.display = 'flex';
  const info = loadTeamInfo();
  if (info) {
    document.getElementById('age-from').value = info.ageFrom || '';
    document.getElementById('age-to').value = info.ageTo || '';
    document.getElementById('location').value = info.location || '';
    document.getElementById('language').value = info.language || '';
    document.getElementById('microphone').checked = !!info.microphone;
    document.getElementById('timezone').value = info.timezone || '';
  }
}

function handleTeamEdit() {
  openTeamOverlay();
}


function populateGameOptions() {
  // ensure selects are enabled and reset
  if (gameFilter) {
    gameFilter.disabled = false;
    gameFilter.innerHTML = '<option value="all">All games</option>';
    gameFilter.selectedIndex = 0;
  }
  if (gameSelect) {
    gameSelect.disabled = false;
    gameSelect.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.disabled = true;
    placeholder.selected = true;
    placeholder.textContent = 'Select a game';
    gameSelect.appendChild(placeholder);
  }

  const sortedGames = [...games].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  sortedGames.forEach((game) => {
    if (gameFilter) {
      const optionForFilter = document.createElement("option");
      optionForFilter.value = game;
      optionForFilter.textContent = game;
      gameFilter.appendChild(optionForFilter);
    }

    if (gameSelect) {
      const optionForSelect = document.createElement("option");
      optionForSelect.value = game;
      optionForSelect.textContent = game;
      gameSelect.appendChild(optionForSelect);
    }
  });

  // Initialize rank filter to 'all' (shows combined ranks)
  updateRankFilterForGame('all');
  updateGameModesForGame(gameSelect ? gameSelect.value : '');

}

// Populate the rank filter and the post-form rank select for a given game
function updateRankFilterForGame(game) {
  console.log('updateRankFilterForGame called with:', game);
  const rf = document.getElementById('rank-filter');
  const postRankSelect = document.getElementById('rank');
  console.log('postRankSelect element found:', !!postRankSelect);
  
  // build ranks list
  let ranks = [];
  if (game === 'all' || !game) {
    // show combined unique ranks across all games (in insertion order by games array)
    const seen = new Set();
    for (const g of games) {
      for (const r of ranksForGame(g)) {
        if (!seen.has(r)) {
          seen.add(r);
          ranks.push(r);
        }
      }
    }
  } else {
    ranks = ranksForGame(game).slice();
    console.log('Ranks for', game, ':', ranks);
  }

  if (rf) {
    // top-level options
    rf.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'All ranks';
    rf.appendChild(allOpt);

    const noneOpt = document.createElement('option');
    noneOpt.value = 'none';
    noneOpt.textContent = 'No rank';
    rf.appendChild(noneOpt);

    // per-game entries only
    const sep2 = document.createElement('option');
    sep2.disabled = true;
    sep2.textContent = '--- Ranks by game ---';
    rf.appendChild(sep2);

    if (game === 'all' || !game) {
      // combined: iterate games in order and list each rank with its game suffix
      for (const g of games) {
        const rs = ranksForGame(g);
        for (const r of rs) {
          const opt = document.createElement('option');
          opt.value = `${g}::${r}`;
          opt.textContent = `${r} (${g})`;
          rf.appendChild(opt);
        }
      }
    } else {
      // single game: list ranks with explicit game suffix too
      for (const r of ranks) {
        const opt = document.createElement('option');
        opt.value = `${game}::${r}`;
        opt.textContent = `${r} (${game})`;
        rf.appendChild(opt);
      }
    }
  }

  if (postRankSelect) {
    // initialize post rank select with a placeholder 'Rank' and a 'No rank' option for casual players
    postRankSelect.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.disabled = true;
    placeholder.selected = true;
    placeholder.textContent = 'Rank';
    postRankSelect.appendChild(placeholder);

    // 'No rank' option to allow casual/no-rank posts
    const noRankOpt = document.createElement('option');
    noRankOpt.value = 'none';
    noRankOpt.textContent = 'No rank (casual)';
    postRankSelect.appendChild(noRankOpt);

    // post rank select is context-sensitive: if a specific game was passed, populate with that game's plain ranks
    if (game && game !== 'all') {
      console.log('Populating rank select with', ranks.length, 'ranks for', game);
      ranks.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = r;
        postRankSelect.appendChild(opt);
      });
    }
  }
}

function updateGameModesForGame(game) {
  if (!gamemodeSelect) return;
  gamemodeSelect.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.disabled = true;
  placeholder.selected = true;
  placeholder.textContent = 'Select game mode';
  gamemodeSelect.appendChild(placeholder);
  
  const modes = gameModesForGame(game);
  modes.forEach((mode) => {
    const opt = document.createElement('option');
    opt.value = mode;
    opt.textContent = mode;
    gamemodeSelect.appendChild(opt);
  });
}

function getSelectedRegion() {
  const activeButton = document.querySelector(".server-button.active");
  return activeButton ? activeButton.dataset.region : "All regions";
}

function formatTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function createPostCard(post) {
  const card = document.createElement("article");
  card.className = "post-card";
  const gamemodeBadge = post.gamemode ? `<span class="gamemode-badge">${post.gamemode}</span>` : '';
  const gameLabel = post.game || 'Game';
  const rankLabel = post.rank || 'Unranked';
  const authorLabel = post.author || 'Guest';

  card.innerHTML = `
    <div class="post-meta-compact">
      <span class="game-pill"><strong>${gameLabel}</strong></span>
      <span class="rank-pill">${rankLabel}</span>
      <span class="author-pill">${authorLabel}</span>
      <span class="time-pill">${formatTimeAgo(post.createdAt)}</span>
    </div>
    ${gamemodeBadge}
    <p class="post-desc-compact">${post.description || ''}</p>
    <div class="post-actions-compact">
      <button class="button button-primary request-button" type="button">Chat</button>
      <button class="button button-secondary profile-button" type="button" title="View this player's profile">Profile</button>
    </div>
  `;

  const reqBtn = card.querySelector('.request-button');
  reqBtn.addEventListener('click', () => {
    const authorInput = document.getElementById('author');
    const requester = currentUser ? currentUser.displayName : (authorInput && authorInput.value.trim()) || prompt('Enter your display name to send the request:', 'Guest') || 'Guest';
    if (!confirm(`Send chat request to ${post.author} from ${requester}?`)) return;
    const requests = loadRequests();
    const r = {
      id: crypto.randomUUID(),
      postId: post.id,
      from: requester,
      to: post.author,
      status: 'pending',
      createdAt: Date.now()
    };
    requests.unshift(r);
    saveRequests(requests);
    updateRequestsUI();
    alert('Request sent. If the recipient accepts, a chat will appear in the Messages panel.');
  });

  const profileBtn = card.querySelector('.profile-button');
  profileBtn.addEventListener('click', () => {
    showProfileModal(post.author);
  });

  return card;
}

function updatePostList() {
  const posts = loadPosts();
  const selectedGame = gameFilter.value;
  const selectedRole = roleFilter.value;
  const selectedRegion = getSelectedRegion();
  const rankFilterElem = document.getElementById('rank-filter');
  const selectedRankVal = rankFilterElem ? rankFilterElem.value : 'all';

  // parse encoded rank value which may be in the form 'Game::Rank' or 'ANY::Rank'
  let selectedRankGame = null;
  let selectedRankName = null;
  if (selectedRankVal && selectedRankVal !== 'all' && selectedRankVal !== 'none') {
    const parts = selectedRankVal.split('::');
    if (parts.length === 2) {
      selectedRankGame = parts[0];
      selectedRankName = parts[1];
    } else {
      selectedRankName = selectedRankVal;
    }
  }

  const filtered = posts.filter((post) => {
    const matchesGame = selectedGame === "all" || post.game === selectedGame;
    const matchesRole = selectedRole === "all" || post.role.toLowerCase().includes(selectedRole.toLowerCase());
    const postServer = post.server || "Any";
    const matchesRegion = selectedRegion === "All regions" || postServer === selectedRegion;
    const matchesAge = !isAgeRestricted(post.age || 18);
    let matchesRank = true;
    if (selectedRankVal === 'none') {
      matchesRank = !post.rank;
    } else if (selectedRankVal && selectedRankVal !== 'all') {
      if (selectedRankGame === 'ANY') {
        matchesRank = post.rank === selectedRankName;
      } else if (selectedRankGame) {
        matchesRank = post.game === selectedRankGame && post.rank === selectedRankName;
      } else {
        matchesRank = post.rank === selectedRankName;
      }
    }
    return matchesGame && matchesRole && matchesRegion && matchesAge && matchesRank;
  });

  const livePlayersCount = getLiveWebsitePlayerCount();
  if (!postList) return;

  postList.innerHTML = "";
  if (filtered.length === 0) {
    postList.innerHTML = `
      <div class="post-card">
        <h3>No matches yet</h3>
        <p>Try another game or post your own session to get started.</p>
      </div>
    `;
  } else {
    const fragment = document.createDocumentFragment();
    filtered.forEach((post) => {
      fragment.appendChild(createPostCard(post));
    });
    postList.appendChild(fragment);
  }

  listingPreview.innerHTML = `
    <div class="people-count-box">
      <div class="people-count-label">Live players on the website</div>
      <div class="people-count-number">${livePlayersCount}</div>
    </div>
  `;
}

function findAccountByDisplayName(displayName) {
  if (!displayName) return null;
  const accounts = getAllAccounts();
  return accounts.find(acc => acc.displayName === displayName) || null;
}

function findAccountById(userId) {
  if (!userId) return null;
  const accounts = getAllAccounts();
  return accounts.find(acc => acc.id === userId) || null;
}

function renderProfileDetails(account, isEditable) {
  if (!account) {
    return `<p style="color:#cbd5e1;">No profile information is available for this player.</p>`;
  }

  const safeDisplayName = escapeHtml(account.displayName || 'Player');
  const ageValue = Number.isFinite(Number(account.age)) ? `${account.age}` : '';
  const timezoneValue = account.timezone ? escapeHtml(account.timezone) : '';
  const selectedGames = normalizeProfileList(account.games);
  const playWithAges = normalizeProfileList(account.playWithAges);
  const timezoneOptions = ['EST', 'EDT', 'CST', 'CDT', 'MST', 'MDT', 'PST', 'PDT', 'GMT', 'UTC', 'EU', 'NA', 'Asia', 'Oceania'];
  const profileSummary = [
    account.age ? `Age: ${account.age}` : null,
    account.timezone ? `Timezone: ${account.timezone}` : null,
    account.psnName ? `PSN: ${account.psnName}` : null,
    account.xboxName ? `Xbox: ${account.xboxName}` : null,
    account.switchName ? `Nintendo: ${account.switchName}` : null,
    account.discordName ? `Discord: ${account.discordName}` : null,
    account.micEnabled ? 'Mic: Available' : 'Mic: Not available',
    selectedGames.length ? `Games: ${selectedGames.join(', ')}` : null,
    playWithAges.length ? `Play with: ${playWithAges.join(', ')}` : null
  ].filter(Boolean);
  const timezoneMarkup = timezoneOptions.map((tz) => {
    const selected = account.timezone === tz ? 'selected' : '';
    return `<option value="${escapeHtml(tz)}" ${selected}>${escapeHtml(tz)}</option>`;
  }).join('');
  const ageOptionsMarkup = Array.from({ length: 51 }, (_, index) => 10 + index).map((age) => {
    const selected = ageValue === String(age) ? 'selected' : '';
    return `<option value="${age}" ${selected}>${age}</option>`;
  }).join('');
  const gamePills = selectedGames.length
    ? selectedGames.map((game) => `<span class="profile-pill">${escapeHtml(game)}</span>`).join('')
    : '<span class="profile-empty">Not added</span>';
  const playWithPills = playWithAges.length
    ? playWithAges.map((ageRange) => `<span class="profile-pill">${escapeHtml(ageRange)}</span>`).join('')
    : '<span class="profile-empty">Not added</span>';

  if (isEditable) {
    return `
      <div class="profile-editor-shell">
        <div class="profile-section-card">
          <h3>Basic info</h3>
          <div class="profile-edit-grid">
            <label class="full-width">
              Username
              <input id="profile-username" type="text" value="${escapeHtml(account.displayName || '')}" />
            </label>
            <label>
              Age
              <select id="profile-age">
                <option value="">Select age</option>
                ${ageOptionsMarkup}
              </select>
            </label>
            <label>
              Timezone
              <select id="profile-timezone">
                <option value="">Select timezone</option>
                ${timezoneMarkup}
              </select>
            </label>
            <label>
              PSN Name
              <input id="profile-psn" type="text" value="${escapeHtml(account.psnName || '')}" />
            </label>
            <label>
              Xbox Name
              <input id="profile-xbox" type="text" value="${escapeHtml(account.xboxName || '')}" />
            </label>
            <label>
              Nintendo Name
              <input id="profile-switch" type="text" value="${escapeHtml(account.switchName || '')}" />
            </label>
            <label>
              Discord
              <input id="profile-discord" type="text" value="${escapeHtml(account.discordName || '')}" />
            </label>
          </div>
        </div>
        <div class="profile-section-card">
          <h3>Gamer preferences</h3>
          <div class="profile-edit-grid">
            <div class="full-width">
              <label style="margin-bottom:0.5rem;">Games you play</label>
              <div id="profile-games" class="profile-option-grid">
                ${games.map((game) => {
                  const checked = selectedGames.includes(game) ? 'checked' : '';
                  return `<label class="profile-checkbox-pill"><input type="checkbox" value="${escapeHtml(game)}" ${checked} /> ${escapeHtml(game)}</label>`;
                }).join('')}
              </div>
            </div>
            <label>
              Mic available
              <input id="profile-mic" type="checkbox" ${account.micEnabled ? 'checked' : ''} />
            </label>
            <div class="full-width">
              <label style="margin-bottom:0.5rem;">Play with age groups</label>
              <div id="profile-age-groups" class="profile-option-grid">
                ${['10-13', '13-15', '15-17', '18-60'].map((group) => {
                  const checked = playWithAges.includes(group) ? 'checked' : '';
                  return `<label class="profile-checkbox-pill"><input type="checkbox" value="${escapeHtml(group)}" ${checked} /> ${escapeHtml(group)}</label>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
        <button id="profile-save-btn" class="button button-primary" type="button">Save Profile</button>
      </div>
    `;
  }

  return `
    <div class="profile-editor-shell">
      <div class="profile-section-card">
        <h3>Basic info</h3>
        <div class="profile-edit-grid">
          <div class="profile-row full-width">
            <span class="profile-label">Username</span>
            <span class="profile-value">${safeDisplayName}</span>
          </div>
          <div class="profile-row">
            <span class="profile-label">Age</span>
            <span class="profile-value">${ageValue ? escapeHtml(ageValue) : '<span class="profile-empty">Not added</span>'}</span>
          </div>
          <div class="profile-row">
            <span class="profile-label">Timezone</span>
            <span class="profile-value">${timezoneValue ? timezoneValue : '<span class="profile-empty">Not added</span>'}</span>
          </div>
          <div class="profile-row">
            <span class="profile-label">PSN</span>
            <span class="profile-value">${account.psnName ? escapeHtml(account.psnName) : '<span class="profile-empty">Not added</span>'}</span>
          </div>
          <div class="profile-row">
            <span class="profile-label">Xbox</span>
            <span class="profile-value">${account.xboxName ? escapeHtml(account.xboxName) : '<span class="profile-empty">Not added</span>'}</span>
          </div>
          <div class="profile-row">
            <span class="profile-label">Nintendo Name</span>
            <span class="profile-value">${account.switchName ? escapeHtml(account.switchName) : '<span class="profile-empty">Not added</span>'}</span>
          </div>
          <div class="profile-row">
            <span class="profile-label">Discord</span>
            <span class="profile-value">${account.discordName ? escapeHtml(account.discordName) : '<span class="profile-empty">Not added</span>'}</span>
          </div>
        </div>
      </div>
      <div class="profile-section-card">
        <h3>Gamer preferences</h3>
        <div class="profile-edit-grid">
          <div class="profile-row full-width">
            <span class="profile-label">Games you play</span>
            <span class="profile-value">${gamePills}</span>
          </div>
          <div class="profile-row">
            <span class="profile-label">Mic</span>
            <span class="profile-value">${account.micEnabled ? 'Mic available' : 'No mic'}</span>
          </div>
          <div class="profile-row full-width">
            <span class="profile-label">Open to playing with</span>
            <span class="profile-value">${playWithPills}</span>
          </div>
        </div>
      </div>
      <div class="profile-section-card">
        <h3>Selected details</h3>
        <div class="profile-edit-grid">
          ${profileSummary.length ? profileSummary.map((entry) => `
            <div class="profile-row full-width">
              <span class="profile-label">Preference</span>
              <span class="profile-value">${escapeHtml(entry)}</span>
            </div>
          `).join('') : `
            <div class="profile-row full-width">
              <span class="profile-value"><span class="profile-empty">No selected details yet.</span></span>
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}


function showProfileModal(displayName) {
  const profileModal = document.getElementById('profile-modal');
  const profileContent = document.getElementById('profile-content');
  if (!profileModal || !profileContent) return;

  let account = null;
  if (currentUser && currentUser.displayName === displayName) {
    account = currentUser;
  } else {
    account = findAccountByDisplayName(displayName);
  }

  const isEditable = currentUser && account && currentUser.id === account.id;
  profileContent.innerHTML = renderProfileDetails(account, isEditable);
  profileModal.style.display = 'flex';

  const profileSaveBtn = document.getElementById('profile-save-btn');
  if (profileSaveBtn) {
    profileSaveBtn.addEventListener('click', () => {
      if (!currentUser || !account) return;
      const profileUsername = document.getElementById('profile-username').value.trim();
      const profileAge = document.getElementById('profile-age').value ? parseInt(document.getElementById('profile-age').value, 10) : null;
      const profileTimezone = document.getElementById('profile-timezone').value.trim();
      const psnName = document.getElementById('profile-psn').value.trim();
      const xboxName = document.getElementById('profile-xbox').value.trim();
      const switchName = document.getElementById('profile-switch').value.trim();
      const discordName = document.getElementById('profile-discord').value.trim();
      const selectedGames = Array.from(document.querySelectorAll('#profile-games input[type="checkbox"]:checked')).map((input) => input.value.trim()).filter(Boolean);
      const micEnabled = document.getElementById('profile-mic').checked;
      const playWithAges = Array.from(document.querySelectorAll('#profile-age-groups input[type="checkbox"]:checked')).map((input) => input.value.trim()).filter(Boolean);

      currentUser.displayName = profileUsername || currentUser.displayName;
      currentUser.age = Number.isFinite(profileAge) ? profileAge : null;
      currentUser.timezone = profileTimezone || null;
      currentUser.psnName = psnName || null;
      currentUser.xboxName = xboxName || null;
      currentUser.switchName = switchName || null;
      currentUser.discordName = discordName || null;
      currentUser.games = selectedGames;
      currentUser.micEnabled = micEnabled;
      currentUser.playWithAges = playWithAges;
      saveUser(currentUser);
      const accounts = getAllAccounts();
      const idx = accounts.findIndex(a => a.id === currentUser.id);
      if (idx >= 0) {
        accounts[idx] = currentUser;
        saveAllAccounts(accounts);
      }
      updateUserDisplay();
      updatePostList();
      alert('Profile saved.');
      profileModal.style.display = 'none';
    }, { once: true });
  }
}

function hideProfileModal() {
  const profileModal = document.getElementById('profile-modal');
  if (profileModal) profileModal.style.display = 'none';
}

// Online players panel: counts per game (updates every 5s)
function loadRequests() {
  try { return JSON.parse(localStorage.getItem('teamup_requests')||'[]'); } catch(e){return []}
}
function saveRequests(reqs) { localStorage.setItem('teamup_requests', JSON.stringify(reqs)); }
function loadChats() { try { return JSON.parse(localStorage.getItem('teamup_chats')||'[]'); } catch(e){return []} }
function saveChats(chats) { localStorage.setItem('teamup_chats', JSON.stringify(chats)); }

// Game stats - estimated live concurrent players right now
const GAME_STATS = {
  "Fortnite": 4567432,
  "Apex Legends": 465812,
  "Valorant": 892134,
  "Rocket League": 134579,
  "Overwatch 2": 684321,
  "Rainbow Six Siege": 156732,
  "Minecraft": 1376543,
  "Roblox": 1987654,
  "Genshin Impact": 512379,
  "Marvel Rivals": 21897
};

const GAME_VARIATION_SETTINGS = {
  "Fortnite": { amplitude: 25000, period: 90, phase: 3 },
  "Apex Legends": { amplitude: 8000, period: 70, phase: 11 },
  "Valorant": { amplitude: 12000, period: 60, phase: 17 },
  "Rocket League": { amplitude: 4000, period: 50, phase: 23 },
  "Overwatch 2": { amplitude: 7000, period: 80, phase: 29 },
  "Rainbow Six Siege": { amplitude: 5000, period: 100, phase: 31 },
  "Minecraft": { amplitude: 25000, period: 120, phase: 37 },
  "Roblox": { amplitude: 30000, period: 110, phase: 41 },
  "Genshin Impact": { amplitude: 9000, period: 95, phase: 43 },
  "Marvel Rivals": { amplitude: 1200, period: 45, phase: 47 }
};

function formatPlayerCount(count) {
  if (count == null || typeof count !== 'number') return '0';
  return new Intl.NumberFormat('en-US').format(count);
}

function normalizeFortniteCount(count) {
  if (typeof count !== 'number') return null;
  return Math.round(count);
}

function getSimulatedPlayerCount(game) {
  const base = GAME_STATS[game] || 100000;
  const settings = GAME_VARIATION_SETTINGS[game] || { amplitude: Math.round(base * 0.03), period: 80, phase: 0 };
  const now = Date.now() / 1000;
  const offset = Math.sin((now + settings.phase) / settings.period) * settings.amplitude;
  const secondary = Math.cos((now + settings.phase * 1.3) / (settings.period * 1.2)) * (settings.amplitude * 0.4);
  return Math.max(0, Math.round(base + offset + secondary));
}

async function updateOnlinePlayersPanel() {
  const container = document.getElementById('online-players');
  if (!container) return;
  container.innerHTML = '';

  games.forEach(g => {
   const btn = document.createElement('button');
   btn.type = 'button';
   btn.className = 'button button-secondary server-button';
   btn.dataset.game = g;
   const playerCount = getSimulatedPlayerCount(g);
   btn.textContent = `${g} — ${formatPlayerCount(playerCount)} players`;
   btn.addEventListener('click', () => {
     if (gameFilter) gameFilter.value = g;
      updateRankFilterForGame(g);
      updatePostList();
      const siblings = container.querySelectorAll('.server-button');
      siblings.forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
    });
    container.appendChild(btn);
  });

  const ts = document.createElement('div');
  ts.style.marginTop = '0.75rem';
  ts.style.color = '#94a3b8';
  ts.style.fontSize = '0.85rem';
  ts.textContent = `Players worldwide right now • Updated ${new Date().toLocaleTimeString()}`;
  container.appendChild(ts);

  updateRequestsUI();
}

// start updating online players panel periodically
setInterval(updateOnlinePlayersPanel, 5000);
function initOnlinePanel() { updateOnlinePlayersPanel(); }
initOnlinePanel();

// Profanity filter setup
const BAD_WORDS = ["fuck","shit","bitch","asshole","damn","cunt","nigger","slur"];
function containsBadWord(text) {
  if (!text) return false;
  const normalized = text.toLowerCase();
  // simple word boundary check
  return BAD_WORDS.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(normalized));
}

function containsPersonalInfo(text) {
  if (!text) return false;
  const normalized = text.toLowerCase();
  const emailPattern = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
  const addressPattern = /\b\d{1,5}\s+(street|st|road|rd|avenue|ave|boulevard|blvd|lane|ln|drive|dr|court|ct|square|sq|trail|trl|parkway|pkwy|place|pl)\b/i;
  const cityPattern = /\b(city|town|village)\b/i;
  const knownCities = [
    'new york','los angeles','chicago','houston','phoenix','philadelphia','san antonio','san diego','dallas','san jose',
    'austin','jacksonville','fort worth','columbus','charlotte','san francisco','indianapolis','seattle','denver','washington',
    'boston','nashville','el paso','detroit','oklahoma city','portland','las vegas','memphis','louisville','baltimore',
    'milwaukee','albuquerque','tucson','fresno','sacramento','kansas city','mesa','atlanta','omaha','colorado springs',
    'raleigh','miami','london','paris','tokyo','sydney','berlin','madrid','barcelona'
  ];

  if (emailPattern.test(text)) return true;
  if (addressPattern.test(text)) return true;
  if (cityPattern.test(text)) return true;
  return knownCities.some((city) => normalized.includes(city));
}

function loadBlockedUsers() {
  try { return JSON.parse(localStorage.getItem('teamup_blocked_users') || '[]'); } catch (e) { return []; }
}

function saveBlockedUsers(users) {
  localStorage.setItem('teamup_blocked_users', JSON.stringify(users));
}

function isBlockedUser(name) {
  if (!name) return false;
  const normalized = name.trim().toLowerCase();
  return loadBlockedUsers().some((blocked) => blocked.toLowerCase() === normalized);
}

function blockUser(name) {
  if (!name) return;
  const blocked = loadBlockedUsers();
  const normalized = name.trim();
  if (!blocked.some((n) => n.toLowerCase() === normalized.toLowerCase())) {
    blocked.push(normalized);
    saveBlockedUsers(blocked);
  }
}

function deleteChat(chatId) {
  const chats = loadChats().filter((c) => c.id !== chatId);
  saveChats(chats);
  if (activeChatId === chatId && chatWindowElem) {
    chatWindowElem.style.display = 'none';
    activeChatId = null;
  }
  updateChatsUI();
}

function blockChatParticipant(chatId) {
  const chats = loadChats();
  const chat = chats.find((c) => c.id === chatId);
  if (!chat) return;
  const selfName = currentUser ? currentUser.displayName : (document.getElementById('author') && document.getElementById('author').value.trim()) || 'Guest';
  const blockedNames = chat.participants.filter((p) => p !== selfName);
  blockedNames.forEach(blockUser);
  deleteChat(chatId);
}

function disablePostSubmit(disabled) {
  const btn = document.querySelector('#post-form button[type="submit"]');
  if (btn) btn.disabled = !!disabled;
}
function disableAccountConnect(disabled) {
  // account connect removed — nothing to disable
  return;
}

function handleSubmit(event) {
  event.preventDefault();
  // profanity check for description and author
  const desc = document.getElementById('description').value || '';
  const authorField = document.getElementById('author').value || '';
  if (containsBadWord(desc)) {
    alert('Please remove inappropriate language from the description before posting.');
    return;
  }
  if (containsBadWord(authorField)) {
    alert('Please choose a different username. Inappropriate language is not allowed.');
    return;
  }
  const authorName = document.getElementById("author").value.trim() || (currentUser ? currentUser.displayName : "Anonymous");
  const newPost = {
    id: crypto.randomUUID(),
    game: document.getElementById("game").value,
    author: authorName,
    role: document.getElementById("role").value.trim() || "Any",
    age: parseInt(document.getElementById("age").value, 10) || null,
    platform: document.getElementById("platform").value.trim() || "Any",
    server: document.getElementById("server").value,
    gamemode: document.getElementById("gamemode").value,
    description: document.getElementById("description").value.trim(),
    createdAt: Date.now(),
    userId: currentUser ? currentUser.id : null,
  };

  const chosenRankElem = document.getElementById('rank');
  const chosenRank = chosenRankElem ? chosenRankElem.value : '';
  if (!chosenRank) {
    alert('Please select a rank for your post. Rank is required.');
    return;
  }
  if (chosenRank === 'none') {
    // user chose to post without a rank
    newPost.rank = null;
  } else {
    newPost.rank = chosenRank;
  }

  const posts = loadPosts();
  posts.unshift(newPost);
  savePosts(posts);
  postForm.reset();
  // after creating post, refresh rank filter lists to include new game's ranks
  updateRankFilterForGame(gameFilter.value);
  updatePostList();
}

function handleClearStorage() {
  if (!confirm("Clear all saved LFG posts? This cannot be undone.")) return;
  localStorage.removeItem(STORAGE_KEY);
  updatePostList();
}

postForm.addEventListener("submit", handleSubmit);
// when the game filter changes, update the rank-filter (game-specific) and refresh posts
gameFilter.addEventListener("change", () => {
  const selectedGame = gameFilter.value;
  if (selectedGame === 'all') {
    updateRankFilterForGame('all');
    updateGameModesForGame('');
  } else {
    if (gameSelect) gameSelect.value = selectedGame;
    updateRankFilterForGame(selectedGame);
    updateGameModesForGame(selectedGame);
  }
  updatePostList();
});
roleFilter.addEventListener("change", updatePostList);
// when the post form game selection changes, populate the post rank select for that specific game
if (gameSelect) {
  gameSelect.addEventListener('change', (e) => {
    console.log('Game selected:', e.target.value);
    updateRankFilterForGame(e.target.value);
    updateGameModesForGame(e.target.value);
  });
}
// account connect removed — no listener here
teamAgeFrom.addEventListener("input", () => {
  setCompatibilityMessage();
  updatePostList();
});
teamAgeTo.addEventListener("input", () => {
  setCompatibilityMessage();
  updatePostList();
});
// Team form: open/close overlay for profile editing
if (teamForm) teamForm.addEventListener("submit", handleTeamSubmit);
if (teamBackButton) teamBackButton.addEventListener("click", () => {
  localStorage.setItem('teamFormCompleted', 'false');
  if (teamOverlay) teamOverlay.style.display = 'none';
});
if (teamCloseButton) teamCloseButton.addEventListener("click", () => {
  if (teamOverlay) teamOverlay.style.display = 'none';
});
clearStorageButton.addEventListener("click", handleClearStorage);
serverButtons.forEach((button) => {
  button.addEventListener("click", () => {
    serverButtons.forEach((btn) => btn.classList.remove("active"));
    button.classList.add("active");
    updatePostList();
  });
});

// Input validation for profanity — description and usernames
const descriptionInput = document.getElementById('description');
const descriptionError = document.getElementById('description-error');
const authorInput = document.getElementById('author');
const usernameError = document.getElementById('username-error');
// account inputs removed
const accountNameInput = null;
const accountUsernameError = null;

function updateDescriptionValidation() {
  const text = descriptionInput ? descriptionInput.value : '';
  const bad = containsBadWord(text);
  if (descriptionError) descriptionError.style.display = bad ? 'block' : 'none';
  disablePostSubmit(bad);
}
function updateUsernameValidation() {
  const text = authorInput ? authorInput.value : '';
  const bad = containsBadWord(text);
  if (usernameError) usernameError.style.display = bad ? 'block' : 'none';
  // disable post submit if author invalid
  const descBad = descriptionInput && containsBadWord(descriptionInput.value);
  disablePostSubmit(bad || descBad);
}
if (descriptionInput) descriptionInput.addEventListener('input', updateDescriptionValidation);
if (authorInput) authorInput.addEventListener('input', updateUsernameValidation);

let activeChatId = null;


function updateRequestsUI() {
  if (!requestsListElem) return;
  const reqs = loadRequests().filter((r) => !isBlockedUser(r.from));
  requestsListElem.innerHTML = '';
  reqs.forEach(r => {
    const item = document.createElement('div');
    item.className = 'request-item';
    const meta = document.createElement('div');
    meta.className = 'request-meta';
    meta.innerHTML = `<strong>${r.from}</strong> wants to chat with <em>${r.to}</em><br/><small>${new Date(r.createdAt).toLocaleTimeString()}</small>`;
    const actions = document.createElement('div');
    actions.className = 'request-actions';
    if (r.status === 'pending') {
      const accept = document.createElement('button');
      accept.className = 'button button-primary';
      accept.textContent = 'Accept';
      accept.addEventListener('click', () => handleAcceptRequest(r.id));
      const decline = document.createElement('button');
      decline.className = 'button button-secondary';
      decline.textContent = 'Decline';
      decline.addEventListener('click', () => handleDeclineRequest(r.id));
      const block = document.createElement('button');
      block.className = 'button button-secondary';
      block.textContent = 'Block';
      block.addEventListener('click', () => {
        if (confirm(`Block ${r.from} from sending you requests?`)) {
          blockUser(r.from);
          const remaining = loadRequests().filter((x) => x.from !== r.from);
          saveRequests(remaining);
          updateRequestsUI();
          alert(`${r.from} is blocked.`);
        }
      });
      actions.appendChild(accept);
      actions.appendChild(decline);
      actions.appendChild(block);
    } else {
      const status = document.createElement('div');
      status.textContent = `Status: ${r.status}`;
      actions.appendChild(status);
    }
    item.appendChild(meta);
    item.appendChild(actions);
    requestsListElem.appendChild(item);
  });
}

function handleAcceptRequest(requestId) {
  const reqs = loadRequests();
  const r = reqs.find(x=>x.id===requestId);
  if (!r) return;
  if (isBlockedUser(r.from)) {
    alert(`${r.from} is blocked and cannot start a chat.`);
    const remaining = reqs.filter((x) => x.id !== requestId);
    saveRequests(remaining);
    updateRequestsUI();
    return;
  }
  r.status = 'accepted';
  saveRequests(reqs);
  // create chat
  const chats = loadChats();
  const chat = { id: crypto.randomUUID(), participants: [r.from, r.to], messages: [], createdAt: Date.now() };
  chats.unshift(chat);
  saveChats(chats);
  updateRequestsUI();
  updateChatsUI();
  openChat(chat.id);
}

function handleDeclineRequest(requestId) {
  const reqs = loadRequests();
  const r = reqs.find(x=>x.id===requestId);
  if (!r) return;
  r.status = 'declined';
  saveRequests(reqs);
  updateRequestsUI();
  alert('Request declined.');
}

function updateChatsUI() {
  if (!chatsListElem) return;
  const chats = loadChats().filter((c) => {
    const selfName = currentUser ? currentUser.displayName : (document.getElementById('author') && document.getElementById('author').value.trim()) || 'Guest';
    return !c.participants.some((p) => p !== selfName && isBlockedUser(p));
  });
  chatsListElem.innerHTML = '';
  chats.forEach(c => {
    const item = document.createElement('div');
    item.className = 'chat-item';
    const selfName = currentUser ? currentUser.displayName : (document.getElementById('author') && document.getElementById('author').value.trim()) || 'Guest';
    const others = c.participants.filter((p) => p !== selfName);
    const otherNames = others.length ? others.join(' & ') : c.participants.join(' & ');
    const body = document.createElement('div');
    body.innerHTML = `<div>${otherNames}<br/><small>${new Date(c.createdAt).toLocaleString()}</small></div>`;
    const actionGroup = document.createElement('div');
    actionGroup.className = 'chat-item-actions';
    const openButton = document.createElement('button');
    openButton.className = 'button button-primary';
    openButton.textContent = 'Open';
    openButton.addEventListener('click', (e) => { e.stopPropagation(); openChat(c.id); });
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'button button-secondary';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', (e) => { e.stopPropagation(); if (confirm('Delete this chat?')) deleteChat(c.id); });
    const blockBtn = document.createElement('button');
    blockBtn.className = 'button button-secondary';
    blockBtn.textContent = 'Block';
    blockBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(`Block ${otherNames} from contacting you?`)) {
        const blocked = others.length ? others : c.participants;
        blocked.forEach(blockUser);
        deleteChat(c.id);
        alert(`${otherNames} is blocked.`);
      }
    });
    actionGroup.appendChild(openButton);
    actionGroup.appendChild(deleteBtn);
    actionGroup.appendChild(blockBtn);
    item.appendChild(body);
    item.appendChild(actionGroup);
    item.addEventListener('click', () => openChat(c.id));
    chatsListElem.appendChild(item);
  });
}

function openChat(chatId) {
  activeChatId = chatId;
  const chats = loadChats();
  const c = chats.find(x=>x.id===chatId);
  if (!c) return;
  // show window
  if (chatWindowElem) chatWindowElem.style.display = 'flex';
  if (document.getElementById('chat-requests')) document.getElementById('chat-requests').style.display = 'none';
  if (document.getElementById('chat-list')) document.getElementById('chat-list').style.display = 'none';
  syncChatComposerState();
  updateChatMessages();
}

function updateChatMessages() {
  if (!chatMessagesElem || !activeChatId) return;
  const chats = loadChats();
  const c = chats.find(x=>x.id===activeChatId);
  if (!c) return;
  chatMessagesElem.innerHTML = '';
  c.messages.forEach(m => {
    const mEl = document.createElement('div');
    const activeAuthor = currentUser ? currentUser.displayName : (document.getElementById('author') && document.getElementById('author').value.trim()) || 'Guest';
    const isMe = m.from === activeAuthor;
    mEl.className = 'message ' + (isMe ? 'me' : 'them');
    if (m.text) mEl.innerHTML = `<div>${m.text}</div>`;
    if (m.gifUrl) mEl.innerHTML += `<img class="gif" src="${m.gifUrl}" alt="gif" />`;
    if (m.flagged) mEl.innerHTML += `<div class="flagged">Message flagged for inappropriate content</div>`;
    chatMessagesElem.appendChild(mEl);
  });
  // scroll to bottom
  chatMessagesElem.scrollTop = chatMessagesElem.scrollHeight;
}

function fillOneVOneMessage() {
  const username = getCurrentMessageUsername();
  if (!username) {
    alert('Log in with an account to use 1v1 messages.');
    return;
  }
  sendChatMessage(`1v1 me my user is ${username}`);
}

if (chatOneVOneBtn) chatOneVOneBtn.addEventListener('click', fillOneVOneMessage);

function sendChatMessage(rawText) {
  const username = getCurrentMessageUsername();
  if (!username) {
    alert('You need an account to send messages.');
    return false;
  }
  const text = (rawText || (chatTextInput ? chatTextInput.value : '')).trim();
  if (!activeChatId) return alert('Open a chat first');
  if (!text) return false;
  if (containsPersonalInfo(text)) {
    alert('Messages cannot include addresses, city names, or email addresses.');
    return false;
  }
  const flagged = containsBadWord(text);
  const chats = loadChats();
  const c = chats.find(x => x.id === activeChatId);
  if (!c) return false;
  const msg = { id: crypto.randomUUID(), from: username, text, timestamp: Date.now(), flagged: !!flagged };
  c.messages.push(msg);
  saveChats(chats);
  if (chatTextInput && !rawText) chatTextInput.value = '';
  updateChatMessages();
  if (flagged) alert('Your message was flagged for inappropriate language.');
  return true;
}

chatSendBtn && chatSendBtn.addEventListener('click', () => {
  sendChatMessage('');
});


// tab switching
const tabRequests = document.getElementById('tab-requests');
const tabChats = document.getElementById('tab-chats');
if (tabRequests) tabRequests.addEventListener('click', () => { document.getElementById('chat-requests').style.display='block'; document.getElementById('chat-list').style.display='none'; if (chatWindowElem) chatWindowElem.style.display='none'; tabRequests.classList.add('active'); tabChats.classList.remove('active'); });
if (tabChats) tabChats.addEventListener('click', () => { document.getElementById('chat-requests').style.display='none'; document.getElementById('chat-list').style.display='block'; if (chatWindowElem) chatWindowElem.style.display='none'; tabChats.classList.add('active'); tabRequests.classList.remove('active'); updateChatsUI(); });

updateRequestsUI();
updateChatsUI();

populateGameOptions();
updateTeamVisibility();
updatePostList();
updateOnlinePlayersPanel();

// Initialize auth and display
initAuthFlow();
