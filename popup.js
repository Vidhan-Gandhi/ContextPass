document.getElementById("extract-btn").addEventListener("click", function() {
  const statusEl = document.getElementById("status");
  statusEl.innerText = "Processing...";
  statusEl.style.color = "orange";

  try {
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      const tab = tabs[0];
      
      if (!tab || !tab.url.includes("claude.ai")) {
        statusEl.innerText = "Please open a Claude chat first!";
        statusEl.style.color = "red";
        return;
      }

      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractClaudeChat
      }, function(results) {
        if (chrome.runtime.lastError) {
          statusEl.innerText = "Error: " + chrome.runtime.lastError.message;
          statusEl.style.color = "red";
          return;
        }

        if (!results || !results[0]) {
          statusEl.innerText = "Failed to read chat.";
          statusEl.style.color = "red";
          return;
        }
        
        const rawChatLog = results[0].result;
        
        const handoffPrompt = "[CONTEXT TRANSFER WORKFLOW]\n" +
          "The user was interacting with Claude and hit a usage limit. You (Gemini) are taking over. Below is the text history.\n\n" +
          "YOUR INSTRUCTIONS:\n" +
          "1. Analyze the history to understand the main goal of the project.\n" +
          "2. Identify the current state of the codebase/architecture.\n" +
          "3. Determine the exact point of interruption.\n" +
          "4. Acknowledge this context with a concise summary, and offer the next logical step.\n\n" +
          "--- START OF CLAUDE CONVERSATION LOG ---\n" +
          rawChatLog + "\n" +
          "--- END OF CLAUDE CONVERSATION LOG ---\n\n" +
          "Please pick up exactly where we left off. What is our next step?";

        // Save to Chrome Storage
        chrome.storage.local.set({ "contextPayload": handoffPrompt }, function() {
          statusEl.innerText = "Context saved! Opening Gemini...";
          statusEl.style.color = "green";
          
          setTimeout(function() {
            chrome.tabs.create({ url: "https://gemini.google.com/app" });
          }, 500);
        });
      });
    });
  } catch (err) {
    statusEl.innerText = "Crash: " + err.message;
    statusEl.style.color = "red";
  }
});

// The smart scraper: Ignores sidebar AND labels User vs Claude
function extractClaudeChat() {
  // Only look inside the main chat area to avoid grabbing sidebar history
  const mainArea = document.querySelector('main') || document.body;
  
  // Claude wraps messages in specific data-testids and classes. 
  // We search for both User and Assistant message containers.
  const messageBlocks = mainArea.querySelectorAll('[data-testid="user-message"], [data-testid="assistant-message"], .font-claude-message');
  
  let log = "";
  
  if (messageBlocks.length > 0) {
    for (let i = 0; i < messageBlocks.length; i++) {
      const block = messageBlocks[i];
      
      // Double check to ensure we aren't in a navigation menu
      if (block.closest('nav') || block.closest('aside') || block.closest('header')) {
        continue;
      }
      
      const text = block.innerText.trim();
      if (text.length < 5) continue;
      
      // Determine if it's the User speaking based on Claude's UI clues
      const isUser = block.getAttribute('data-testid') === 'user-message' || 
                     text.startsWith('You\n') || 
                     text.startsWith('You');
                     
      if (isUser) {
        log += "\n\n=== USER ===\n" + text + "\n";
      } else {
        log += "\n\n=== CLAUDE ===\n" + text + "\n";
      }
    }
  } else {
    // ULTIMATE FALLBACK: If Claude completely changes their website code tomorrow, 
    // it will just grab the paragraphs in the main window so you don't lose data.
    const textElements = mainArea.querySelectorAll("p, pre, code, li");
    for (let i = 0; i < textElements.length; i++) {
      const el = textElements[i];
      if (el.closest('nav') || el.closest('aside') || el.closest('header')) continue;
      
      const text = el.innerText.trim();
      if (text.length > 15) { 
        log += text + "\n\n";
      }
    }
  }
  
  return log.trim() ? log : "Error: Could not isolate chat text.";
}