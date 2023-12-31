import { tabUrlAtom } from '@/components/state';
import { useAtom } from 'jotai';
import { useEffect } from 'react';

export const useTabUrl = () => {
  const [_, setTabUrl] = useAtom(tabUrlAtom);
  useEffect(() => {
    if (typeof chrome === 'undefined') {
      return;
    }
    const handler = async (
      tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
      tab: chrome.tabs.Tab
    ) => {
      if (!tab.url) return;
      setTabUrl(tab.url);
    };

    chrome.tabs.onUpdated.addListener(handler);

    return () => chrome.tabs.onUpdated.removeListener(handler);
  }, [setTabUrl]);

  return null;
};
