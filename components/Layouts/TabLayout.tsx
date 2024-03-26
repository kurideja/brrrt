import { Clipboard } from '../Clips/Clipboard';
import { Notes } from '../Notes/Notes';
import { Sidebar } from '../Sidebar/Sidebar';
import { Todos } from '../Todos/Todos';

export const TabLayout = () => {
  return (
    <div className="grid grid-cols-[_1fr_2fr_2fr] lg:grid-cols-[_1fr_3fr_1fr] min-h-screen gap-4 p-4">
      <aside>
        <Sidebar />
      </aside>

      <main className="flex flex-col gap-2 overflow-auto">
        <section>
          <Clipboard />
        </section>

        <article>
          <Notes />
        </article>
      </main>

      <aside>
        <Todos />
      </aside>
    </div>
  );
};
