import { Notes } from '@/components/Notes/Notes';
import { Provider, useAtom } from 'jotai';

import { Clipboard } from './Clips/Clipboard';
import { Eject } from './Eject/Eject';
import { LabelDialog } from './Labels/LabelDialog';
import { globalStore, providerKeyAtom } from './state';
import { TabUrlInterceptor } from './TabUrl/TabUrlInterceptor';
import { Todos } from './Todos/Todos';
import { Toaster } from './ui/toaster';

interface Props {
  config?: {
    enableUrlDetection?: boolean;
  };
}

export const Main = (props: Props) => {
  const [{ key }] = useAtom(providerKeyAtom, { store: globalStore });
  return (
    <>
      <div className="flex w-full gap-4 p-4 flex-col container">
        <Provider key={key}>
          {props?.config?.enableUrlDetection && <TabUrlInterceptor />}
          <div className="flex w-full gap-4">
            <Eject />

            <LabelDialog />
            <main className="flex-1 flex flex-col gap-4">
              <section>
                <Clipboard />
              </section>

              <article>
                <Notes />
              </article>
            </main>

            <aside className="w-1/3">
              <Todos />
            </aside>
          </div>
        </Provider>
        <Toaster />
      </div>
    </>
  );
};
