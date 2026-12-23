import { createBrowserRouter } from 'react-router';
import { HomePage } from '@/pages/home/home-page';
import { LoginPage } from '@/pages/login/login-page';
import { NotFoundPage } from '@/pages/not-found/not-found-page';
import { RegisterPage } from '@/pages/register/register-page';
import { WorkspacePage } from '@/pages/workspace/workspace-page';
import { paths } from '@/shared/config/paths';
import { RequireAuth, RequireGuest } from './route-guards';

export const router = createBrowserRouter([
  {
    element: <RequireGuest />,
    children: [
      { path: paths.login, element: <LoginPage /> },
      { path: paths.register, element: <RegisterPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      { path: paths.home, element: <HomePage /> },
      { path: paths.workspace, element: <WorkspacePage /> },
      { path: paths.conversation, element: <WorkspacePage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
