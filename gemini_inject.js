// Check if there is a payload waiting for us
chrome.storage.local.get(["contextPayload"], function(result) {
  if (result.contextPayload) {
    const promptText = result.contextPayload;
    
    // Delete it from storage so it doesn't keep pasting if you refresh the page later
    chrome.storage.local.remove(["contextPayload"]);

    // Gemini takes a second to load the UI, so we check every 0.5 seconds
    let attempts = 0;
    const findBoxInterval = setInterval(function() {
      attempts++;
      
      // Look for Gemini's input box
      const chatBox = document.querySelector('rich-textarea, div[contenteditable="true"], div[role="textbox"]');
      
      if (chatBox) {
        clearInterval(findBoxInterval); // Stop searching
        
        // Focus the box
        chatBox.focus();
        
        // Use standard execCommand to inject text. 
        // This is the magic trick that forces modern React/Angular web apps to recognize the text.
        document.execCommand("insertText", false, promptText);
        
        console.log("ContextPass: Successfully injected the context.");

        /* OPTIONAL: Remove the '//' on the 4 lines below if you want it to also press Send automatically!
           I left it off by default so you can review the prompt before sending. */
        
        // setTimeout(function() {
        //   const sendBtn = document.querySelector('button[aria-label="Send message"], button.send-button');
        //   if (sendBtn) sendBtn.click();
        // }, 800);

      } else if (attempts > 20) {
        clearInterval(findBoxInterval); // Give up after 10 seconds if page is broken
        console.error("ContextPass: Could not find the Gemini chat box.");
      }
    }, 500);
  }
});