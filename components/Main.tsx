import { Provider, useAtom } from 'jotai';
import { useEffect } from 'react';

import { SidePanelLayout } from './Layouts/SidePanelLayout';
import { TabLayout } from './Layouts/TabLayout';
import { WebLayout } from './Layouts/WebLayout';
import { appConfigAtom, globalStore, providerKeyAtom, type IAppConfig } from './state';
import { TabUrlInterceptor } from './TabUrl/TabUrlInterceptor';
import { Toaster } from './ui/sonner';

interface Props {
  config: IAppConfig;
}

export const Main = (props: Props) => {
  const { config: { enableUrlDetection, context } = {} } = props;
  const [{ key }] = useAtom(providerKeyAtom, { store: globalStore });
  const [_, setConfig] = useAtom(appConfigAtom, { store: globalStore });

  useEffect(() => {
    setConfig(props.config);
  }, [props.config, setConfig]);

  return (
    <>
      <Provider key={key}>
        {enableUrlDetection && <TabUrlInterceptor />}
        {context === 'side-panel' && <SidePanelLayout />}
        {context === 'new-tab' && <TabLayout />}
        {context === 'web' && <WebLayout />}
      </Provider>
      <Toaster duration={1500} />
    </>
  );
};
