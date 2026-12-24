import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider } from 'react-router-dom';
import '@fontsource-variable/manrope/wght.css';
import './styles.css';
import './workspace.css';
import App from './App';
import { LanguageProvider } from './language';

const router = createHashRouter([{ path: '*', element: <App /> }]);
createRoot(document.getElementById('root')!).render(<StrictMode><LanguageProvider><RouterProvider router={router} /></LanguageProvider></StrictMode>);
