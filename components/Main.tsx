import { Notes } from '@/components/Notes/Notes';
import { Provider, useAtom } from 'jotai';

import { Clipboard } from './Clips/Clipboard';
import { Eject } from './Eject/Eject';
import { useTabUrl } from './Main.hooks';
import { globalStore, providerKeyAtom } from './state';
import { Todos } from './Todos/Todos';
import { Toaster } from './ui/toaster';

export const Main = () => {
  const [{ key }] = useAtom(providerKeyAtom, { store: globalStore });
  useTabUrl();
  return (
    <>
      <div className="flex w-full gap-4 p-4 flex-col container">
        <Provider key={key}>
          <div className="flex w-full gap-4">
            <Eject />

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
