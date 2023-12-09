import { useEffect } from 'react';

export const useTabUrl = () => {
  useEffect(() => {
    chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
      if (!tab.url) return;
      const url = new URL(tab.url);
      // TODO: detect url change and set ordering by related categories
      console.log(`[URL CHANGE] ${url}`);
    });
  }, []);
};
