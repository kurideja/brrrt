import { tabUrlAtom } from '@/components/state';
import { useAtom } from 'jotai';
import { useEffect } from 'react';

import { getCurrentTab } from './utils';

export const useTabUrl = () => {
  const [_, setTabUrl] = useAtom(tabUrlAtom);
  useEffect(() => {
    if (typeof chrome === 'undefined') {
      return;
    }
    const onUpdated = async (
      tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
      tab: chrome.tabs.Tab
    ) => {
      if (!tab.url) return;
      setTabUrl(tab.url);
    };

    const onActivated = async () => {
      const { url } = await getCurrentTab();
      setTabUrl(url || '');
    };

    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onActivated.addListener(onActivated);

    return () => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onActivated.removeListener(onActivated);
    };
  }, [setTabUrl]);

  useEffect(() => {
    const setInitialUrl = async () => {
      const { url } = await getCurrentTab();
      setTabUrl(url || '');
    };

    setInitialUrl();
  }, [setTabUrl]);

  return null;
};
