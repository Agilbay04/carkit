import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider } from 'react-router-dom';
import '@fontsource-variable/manrope/wght.css';
import '../src/styles.css';
import App from '../src/App';

// Exercise the actual shell with a data router when developing the feature in isolation.
const router = createHashRouter([{ path: '*', element: <App /> }]);
createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
