import { createRoot } from 'react-dom/client';

import { Notebook } from '@/components/Notebook/Notebook';
import '@/components/Notebook/notebook.css';

createRoot(document.getElementById('root')!).render(<Notebook />);
