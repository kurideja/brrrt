import { Notes } from '@/components/Notes/Notes';
import { Provider, useAtomValue } from 'jotai';

import '@/globals.css';

import { Eject } from './Eject/Eject';
import { providerKeyAtom } from './state';
import { Todos } from './Todos/Todos';
import { Transponders } from './Transponders/Transponders';
import { Toaster } from './ui/toaster';

export const Main = () => {
  const providerKey = useAtomValue(providerKeyAtom);

  return (
    <div className="flex w-full gap-4 p-4 flex-col">
      <header>
        <Eject />
      </header>

      <Provider key={providerKey}>
        <div className="flex w-full gap-4">
          <main className="flex-1 flex flex-col gap-4">
            <section>
              <Transponders />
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
  );
};
