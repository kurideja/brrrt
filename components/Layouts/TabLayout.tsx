import { Clipboard } from '../Clips/Clipboard';
import { Notes } from '../Notes/Notes';
import { Sidebar } from '../Sidebar/Sidebar';
import { Todos } from '../Todos/Todos';
import styles from './TabLayout.styles.module.css';

export const TabLayout = () => {
  return (
    <div className={styles.tabLayout}>
      <Sidebar />
      <main className="space-y-2">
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
