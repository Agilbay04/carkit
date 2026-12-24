import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider } from 'react-router-dom';
import '@fontsource-variable/manrope/wght.css';
import '../src/styles.css';
import '../src/workspace.css';
import App from '../src/App';
import { LanguageProvider } from '../src/language';

// Exercise CV through the real shell, including its sole global ID/EN control.
const router = createHashRouter([{ path: '*', element: <App /> }]);
createRoot(document.getElementById('root')!).render(<StrictMode><LanguageProvider><RouterProvider router={router} /></LanguageProvider></StrictMode>);
