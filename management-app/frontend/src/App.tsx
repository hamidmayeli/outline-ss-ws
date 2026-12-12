import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { TimeZoneProvider } from './contexts/TimeZoneContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Login } from './pages/Login';
import { Clients } from './pages/Clients';
import { Usage } from './pages/Usage';
import UpdateNotification from './components/UpdateNotification';

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <TimeZoneProvider>
        <AuthProvider>
          <BrowserRouter>
            <ConfirmProvider>
              <Layout>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route
                    path="/clients"
                    element={
                      <ProtectedRoute>
                        <Clients />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/usage"
                    element={
                      <ProtectedRoute>
                        <Usage />
                      </ProtectedRoute>
                    }
                  />
                  {/* The three separate reports now live on one page. */}
                  <Route path="/reports/*" element={<Navigate to="/usage" replace />} />
                  <Route path="/" element={<Navigate to="/clients" replace />} />
                  <Route path="*" element={<Navigate to="/clients" replace />} />
                </Routes>
              </Layout>
            </ConfirmProvider>
            <UpdateNotification />
          </BrowserRouter>
        </AuthProvider>
      </TimeZoneProvider>
    </ThemeProvider>
  );
};

export default App;
