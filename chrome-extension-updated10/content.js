console.log('Solana Social Tipper loaded');

// Function to execute code in main page context (not isolated)
function executeInPageContext(func) {
  const script = document.createElement('script');
  script.textContent = `(${func.toString()})();`;
  document.documentElement.appendChild(script);
  script.remove();
}

// Function to check wallet in page context
function checkWalletInPageContext() {
  // This runs in main page context where window.solana is accessible
  const walletInfo = {
    exists: typeof window.solana !== 'undefined',
    isPhantom: window.solana ? window.solana.isPhantom : false,
    connected: false,
    publicKey: null
  };
  
  // Send wallet info back to content script
  window.postMessage({
    type: 'WALLET_INFO_RESPONSE',
    data: walletInfo
  }, '*');
}

// Configuration for different platforms
const PLATFORM_CONFIG = {
  'twitter.com': {
    profileSelectors: [
      '[data-testid="UserName"]',
      '[data-testid="UserDescription"]'
    ],
    insertLocation: '[data-testid="UserName"]',
    platform: 'twitter'
  },
  'x.com': {
    profileSelectors: [
      '[data-testid="UserName"]',
      '[data-testid="UserDescription"]'
    ],
    insertLocation: '[data-testid="UserName"]',
    platform: 'twitter'
  },
  'instagram.com': {
    profileSelectors: [
      'h2._aacl._aacs._aact._aacx._aad7._aade',
      'section._ac69'
    ],
    insertLocation: 'h2._aacl._aacs._aact._aacx._aad7._aade',
    platform: 'instagram'
  },
  'youtube.com': {
    profileSelectors: [
      'h1.dynamicTextViewModelH1',
      'yt-dynamic-text-view-model.page-header-view-model-wiz__page-header-title'
    ],
    insertLocation: 'h1.dynamicTextViewModelH1',
    platform: 'youtube'
  },
  'www.youtube.com': {
    profileSelectors: [
      'h1.dynamicTextViewModelH1',
      'yt-dynamic-text-view-model.page-header-view-model-wiz__page-header-title'
    ],
    insertLocation: 'h1.dynamicTextViewModelH1',
    platform: 'youtube'
  },
  'www.tiktok.com': {
    profileSelectors: [
      '[data-e2e="user-title"]',
      '[data-e2e="user-subtitle"]'
    ],
    insertLocation: '[data-e2e="user-title"]',
    platform: 'tiktok'
  }
};

let currentPlatform = null;
let tipButtonsAdded = new Set();

// Initialize based on current domain
function initializePlatform() {
  const hostname = window.location.hostname;
  currentPlatform = PLATFORM_CONFIG[hostname];
  
  if (currentPlatform) {
    console.log(`Initialized for platform: ${currentPlatform.platform}`);
    observeForProfiles();
  }
}

// Extract profile information from the page
function extractProfileData() {
  const hostname = window.location.hostname;
  const url = window.location.href;
  
  let username = '';
  let displayName = '';
  
  if (hostname.includes('twitter.com') || hostname.includes('x.com')) {
    const pathMatch = url.match(/\/([^\/]+)$/);
    username = pathMatch ? pathMatch[1] : '';
    
    const nameElement = document.querySelector('[data-testid="UserName"] span');
    displayName = nameElement ? nameElement.textContent : username;
    
  } else if (hostname.includes('instagram.com')) {
    const pathMatch = url.match(/\/([^\/]+)\/?$/);
    username = pathMatch ? pathMatch[1] : '';
    displayName = username;
    
  } else if (hostname.includes('youtube.com')) {
    const channelMatch = url.match(/\/@([^\/]+)/);
    username = channelMatch ? channelMatch[1] : '';
    
    const nameElement = document.querySelector('h1.dynamicTextViewModelH1');
    if (nameElement) {
      displayName = nameElement.textContent.replace(', Verified', '').trim();
    } else {
      displayName = username;
    }
    
  } else if (hostname.includes('tiktok.com')) {
    const pathMatch = url.match(/\/@([^\/]+)/);
    username = pathMatch ? pathMatch[1] : '';
    
    const nameElement = document.querySelector('[data-e2e="user-title"]');
    displayName = nameElement ? nameElement.textContent : username;
  }
  
  return {
    username,
    displayName,
    platform: currentPlatform?.platform || 'unknown',
    url
  };
}

// Create the tip button element
function createTipButton(profileData) {
  const tipButton = document.createElement('button');
  tipButton.className = 'solana-tip-btn';
  tipButton.innerHTML = `
    <span class="sol-icon">◎</span>
    <span>Tip SOL</span>
  `;
  
  tipButton.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openTipModal(profileData);
  });
  
  return tipButton;
}

// Tip modal that properly accesses wallet in page context
async function openTipModal(profileData) {
  console.log('=== Opening tip modal ===');
  
  try {
    // Check wallet status by executing in main page context
    const walletInfo = await new Promise((resolve) => {
      // Listen for wallet info response
      const messageListener = (event) => {
        if (event.data.type === 'WALLET_INFO_RESPONSE') {
          window.removeEventListener('message', messageListener);
          resolve(event.data.data);
        }
      };
      window.addEventListener('message', messageListener);
      
      // Execute wallet check in page context
      executeInPageContext(checkWalletInPageContext);
    });
    
    console.log('Wallet info received:', walletInfo);
    
    if (walletInfo.exists && walletInfo.isPhantom) {
      console.log('Phantom detected via page context');
      alert(`Tip @${profileData.username} (${profileData.displayName})\n\nPhantom wallet: ✅ Detected\nReady to connect and send tip!`);
    } else {
      console.log('Phantom not found in page context');
      alert(`Phantom wallet not detected.\n\nPlease install Phantom wallet extension to tip @${profileData.username}.`);
    }
    
  } catch (error) {
    console.error('Error in tip modal:', error);
    alert(`Error: ${error.message}`);
  }
}

// Observer to detect profile pages and add tip buttons
function observeForProfiles() {
  if (!currentPlatform) return;
  
  const observer = new MutationObserver(() => {
    const insertLocation = document.querySelector(currentPlatform.insertLocation);
    
    if (insertLocation && !tipButtonsAdded.has(window.location.href)) {
      const isProfilePage = currentPlatform.profileSelectors.some(selector => 
        document.querySelector(selector)
      );
      
      if (isProfilePage) {
        const profileData = extractProfileData();
        if (profileData.username || profileData.displayName) {
          addTipButton(insertLocation, profileData);
          tipButtonsAdded.add(window.location.href);
        }
      }
    }
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
  
  setTimeout(() => {
    const insertLocation = document.querySelector(currentPlatform.insertLocation);
    if (insertLocation && !tipButtonsAdded.has(window.location.href)) {
      const profileData = extractProfileData();
      if (profileData.username || profileData.displayName) {
        addTipButton(insertLocation, profileData);
        tipButtonsAdded.add(window.location.href);
      }
    }
  }, 3000);
}

// Add tip button to the page
function addTipButton(insertLocation, profileData) {
  if (document.querySelector('.solana-tip-btn')) {
    return;
  }
  
  const tipButton = createTipButton(profileData);
  
  if (currentPlatform.platform === 'youtube') {
    insertLocation.insertAdjacentElement('afterend', tipButton);
  } else if (currentPlatform.platform === 'twitter') {
    insertLocation.parentNode.appendChild(tipButton);
  } else {
    insertLocation.insertAdjacentElement('afterend', tipButton);
  }
  
  console.log(`Added tip button for ${profileData.displayName} (@${profileData.username})`);
}

// Handle navigation changes
let lastUrl = location.href;
new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    tipButtonsAdded.clear();
    setTimeout(observeForProfiles, 2000);
  }
}).observe(document, {subtree: true, childList: true});

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializePlatform);
} else {
  initializePlatform();
}