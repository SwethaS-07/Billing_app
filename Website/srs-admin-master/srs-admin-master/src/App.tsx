import { lazy, Suspense } from "react";
import { Spin } from "antd";
import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "@/auth/LoginPage";
import { AdminLayout } from "@/layout/AdminLayout";

// Route-level code splitting: each screen loads on first visit.
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const CategoryList = lazy(() => import("@/pages/categories/CategoryList"));
const CategoryEdit = lazy(() => import("@/pages/categories/CategoryEdit"));
const ProductList = lazy(() => import("@/pages/products/ProductList"));
const ProductEdit = lazy(() => import("@/pages/products/ProductEdit"));
const BrandList = lazy(() => import("@/pages/brands/BrandList"));
const FaqsPage = lazy(() => import("@/pages/faqs/FaqsPage"));
const MediaLibrary = lazy(() => import("@/pages/media/MediaLibrary"));
const SettingsPage = lazy(() => import("@/pages/settings/SettingsPage"));
const UsersPage = lazy(() => import("@/pages/users/UsersPage"));

export function App() {
  return (
    <Suspense fallback={<Spin fullscreen />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="categories" element={<CategoryList />} />
          <Route path="categories/:id" element={<CategoryEdit />} />
          <Route path="products" element={<ProductList />} />
          <Route path="products/:id" element={<ProductEdit />} />
          <Route path="brands" element={<BrandList />} />
          <Route path="faqs" element={<FaqsPage />} />
          <Route path="media" element={<MediaLibrary />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
