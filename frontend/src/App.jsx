import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// --- Components ---
import Dashboard from './components/dashboard.jsx';
import WhiteboardRoom from './components/whiteboard/whiteboardRoom.jsx';
import SignupPage from "./pages/SignupPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ForgotPassword from "./pages/forgotPassword.jsx";
import EmailVerificationPage from "./pages/EmailVerificationPage.jsx";
import ResetPassword from "./pages/ResetPasswordPage.jsx";

function App() {
  const router = createBrowserRouter([
    // --- 1. Main App Routes (Clean Background) ---
    {
      path: '/',
      element: <Dashboard />,
    },
    {
      path: '/room/:roomId',
      element: <WhiteboardRoom />,
    },

    // --- 2. Authentication Routes ---
    // (These pages must have the Green Background/Shapes inside them)
    {
      path: '/login',
      element: <LoginPage />
    },
    {
      path: '/signup',
      element: <SignupPage />
    },
    {
      path: '/forgotPassword',
      element: <ForgotPassword />
    },
    {
      path: '/verify-email',
      element: <EmailVerificationPage />
    },
    {
      path: '/reset-password/:token',
      element: <ResetPassword />
    }
  ]);

  return (
    <>
      <RouterProvider router={router} />
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </>
  );
}

export default App;