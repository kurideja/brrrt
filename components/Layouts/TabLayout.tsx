import { Clipboard } from '../Clips/Clipboard';
import { Notes } from '../Notes/Notes';
import { Sidebar } from '../Sidebar/Sidebar';
import { Todos } from '../Todos/Todos';

export const TabLayout = () => {
  return (
    <div className="flex flex-row gap-4 p-4">
      <aside className="flex-[15] flex-shrink-0 min-w-max">
        <Sidebar />
      </aside>

      <main className="flex-[55] space-y-2">
        <section>
          <Clipboard />
        </section>

        <article>
          <Notes />
        </article>
      </main>

      <aside className="flex-[30]">
        <Todos />
      </aside>
    </div>
  );
};
