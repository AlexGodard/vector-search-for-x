console.log('background is running')

chrome.runtime.onMessage.addListener((request) => {
  if (request.type === 'COUNT') {
    console.log('background has received a message from popup, and count is ', request?.count)
  }
})

chrome.webNavigation.onHistoryStateUpdated.addListener(
  (details) => {
    console.log('Navigated to: ', details.url)
    // Similar to the tabs API example, analyze the URL for query string changes.
  },
  { url: [{ urlMatches: 'http://*/*' }, { urlMatches: 'https://*/*' }] },
)

/*chrome.declarativeNetRequest.getDynamicRules().then((rules) => {
  console.log('Current rules: ', rules)
})

chrome.declarativeNetRequest.getSessionRules().then((rules) => {
  console.log('Current session rules: ', rules)
})

chrome.declarativeNetRequest.getMatchedRules().then((rules) => {
  console.log('Current matched rules: ', rules)
})

chrome.declarativeNetRequest.getEnabledRulesets().then((rules) => {
  console.log('Current enabled rulesets: ', rules)
})

chrome.declarativeNetRequest.getAvailableStaticRuleCount().then((rules) => {
  console.log('Current available static rule count: ', rules)
})

// Listen for a message from injected.js to remove the blocking rule
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.injectedScriptLoaded) {
    console.log('Removing rules')
    chrome.declarativeNetRequest.updateEnabledRulesets({
      disableRulesetIds: ['ruleset1'],
    })
  }
})

// background.js

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Check if the tab is refreshed (there are different ways to determine this)
  console.log('Tab is refreshed222', changeInfo, tab, tabId)
  if (changeInfo.status === 'loading' && tab.url && tab.url.includes('twitter.com')) {
    console.log('Tab is refreshed')
    chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: ['ruleset1'],
    })
  }
})*/
