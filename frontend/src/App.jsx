import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/common/ProtectedRoute';
import ReadingListModal from './components/ReadingListModal';
import PageLoader from './components/common/PageLoader';

// Eager load Home for instant first contentful paint
import Home from './pages/Home';

// Code-split heavy routes for lightning-fast bundles
const ShowBook = lazy(() => import('./pages/ShowBook'));
const Login = lazy(() => import('./pages/login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const CreateBook = lazy(() => import('./pages/CreateBooks'));
const EditBook = lazy(() => import('./pages/EditBook'));
const DeleteBook = lazy(() => import('./pages/DeleteBook'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Community = lazy(() => import('./pages/Community'));
const ParlourDetail = lazy(() => import('./pages/ParlourDetail'));
const Reader = lazy(() => import('./pages/Reader'));
const Wrapped = lazy(() => import('./pages/Wrapped'));
const ReaderProfile = lazy(() => import('./pages/ReaderProfile'));
const ReadingLists = lazy(() => import('./pages/ReadingLists'));
const Pricing = lazy(() => import('./pages/Pricing'));
const BillingSuccess = lazy(() => import('./pages/BillingSuccess'));

const App = () => {
  const location = useLocation();

  return (
    <div className="relative min-h-screen paper-canvas selection:bg-[#7B1826] selection:text-[#FAF7F2] transition-colors duration-300">
      {/* Global Scroll-Driven Reading Progress Hairline */}
      <div
        aria-hidden="true"
        className="scroll-progress-bar fixed top-0 left-0 right-0 h-[2.5px] z-[60] bg-gradient-to-r from-[#812638] via-[#B18A51] to-[#812638] pointer-events-none"
      />
      <div className="relative z-10 flex flex-col min-h-screen">
        <ReadingListModal />
        
        <Suspense fallback={<PageLoader />}>
          <div key={location.pathname} className="animate-page-enter flex-1 flex flex-col">
            <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/books/details/:id" element={<ShowBook />} />
            <Route path="/community" element={<Community />} />
            <Route path="/community/parlour/:id" element={<ParlourDetail />} />
            <Route path="/parlour/:id" element={<ParlourDetail />} />
            <Route
              path="/read/:bookId"
              element={
                <ProtectedRoute>
                  <Reader />
                </ProtectedRoute>
              }
            />
            <Route
              path="/wrapped"
              element={
                <ProtectedRoute>
                  <Wrapped />
                </ProtectedRoute>
              }
            />
            <Route path="/reader/:handle" element={<ReaderProfile />} />
            <Route path="/lists" element={<ReadingLists />} />
            <Route path="/lists/:id" element={<ReadingLists />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/billing/success" element={<BillingSuccess />} />
            <Route path="/billing/cancel" element={<BillingSuccess canceled={true} />} />

            {/* Create Book Route */}
            <Route
              path="/books/create"
              element={
                <ProtectedRoute>
                  <CreateBook />
                </ProtectedRoute>
              }
            />
            <Route
              path="/books/edit/:id"
              element={
                <ProtectedRoute adminOnly={true}>
                  <EditBook />
                </ProtectedRoute>
              }
            />
            <Route
              path="/books/delete/:id"
              element={
                <ProtectedRoute adminOnly={true}>
                  <DeleteBook />
                </ProtectedRoute>
              }
            />

            {/* Grand Curator Admin Dashboard */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly={true}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* 404 Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </div>
        </Suspense>
      </div>
    </div>
  );
};

export default App;
