import { createRoot } from 'react-dom/client';

import { Cockpit } from '@/components/Cockpit/Cockpit';
import '@/components/Cockpit/cockpit.css';

createRoot(document.getElementById('root')!).render(<Cockpit />);
