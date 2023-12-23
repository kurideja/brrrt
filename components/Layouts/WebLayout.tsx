import { Clipboard } from '../Clips/Clipboard';
import { Notes } from '../Notes/Notes';
import { Sidebar } from '../Sidebar/Sidebar';
import { Todos } from '../Todos/Todos';

export const WebLayout = () => {
  return (
    <div className="flex w-full gap-4 p-4 flex-col container">
      <div className="flex w-full gap-4">
        <Sidebar />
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
    </div>
  );
};
