import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import FullPageLoader from "./components/ui/FullPageLoader";
import AuthProvider from "./context/AuthProvider";
import AppLayout from "./layouts/AppLayout";
import LoginPage from "./pages/auth/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import GuestRoute from "./routes/GuestRoute";
import PermissionRoute from "./routes/PermissionRoute";
import ProtectedRoute from "./routes/ProtectedRoute";

// Kode tiap halaman dipisah dan baru diunduh saat halaman itu pertama dibuka, sehingga
// pemuatan awal lebih ringan. Halaman masuk tetap ikut file utama karena paling sering dibuka.
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));
const DashboardPage = lazy(() => import("./pages/dashboard/DashboardPage"));
const MenuPage = lazy(() => import("./pages/MenuPage"));
const ProfilePage = lazy(() => import("./pages/profile/ProfilePage"));
const CategoriesPage = lazy(() => import("./pages/categories/CategoriesPage"));
const ProductsPage = lazy(() => import("./pages/products/ProductsPage"));
const ProductDetailPage = lazy(() => import("./pages/products/ProductDetailPage"));
const ProductCreatePage = lazy(() => import("./pages/products/ProductCreatePage"));
const ProductEditPage = lazy(() => import("./pages/products/ProductEditPage"));
const ProductImportPage = lazy(() => import("./pages/products/ProductImportPage"));
const SuppliersPage = lazy(() => import("./pages/suppliers/SuppliersPage"));
const SupplierDetailPage = lazy(() => import("./pages/suppliers/SupplierDetailPage"));
const SupplierCreatePage = lazy(() => import("./pages/suppliers/SupplierCreatePage"));
const SupplierEditPage = lazy(() => import("./pages/suppliers/SupplierEditPage"));
const StockPage = lazy(() => import("./pages/stock/StockPage"));
const StockMovementPage = lazy(() => import("./pages/stock/StockMovementPage"));
const PurchasesPage = lazy(() => import("./pages/purchases/PurchasesPage"));
const PurchaseDetailPage = lazy(() => import("./pages/purchases/PurchaseDetailPage"));
const PurchaseCreatePage = lazy(() => import("./pages/purchases/PurchaseCreatePage"));
const PurchaseEditPage = lazy(() => import("./pages/purchases/PurchaseEditPage"));
const SalesPage = lazy(() => import("./pages/sales/SalesPage"));
const SaleDetailPage = lazy(() => import("./pages/sales/SaleDetailPage"));
const SaleCreatePage = lazy(() => import("./pages/sales/SaleCreatePage"));
const SaleReceiptPage = lazy(() => import("./pages/sales/SaleReceiptPage"));
const CustomersPage = lazy(() => import("./pages/customers/CustomersPage"));
const CustomerDetailPage = lazy(() => import("./pages/customers/CustomerDetailPage"));
const CustomerCreatePage = lazy(() => import("./pages/customers/CustomerCreatePage"));
const CustomerEditPage = lazy(() => import("./pages/customers/CustomerEditPage"));
const MovementsPage = lazy(() => import("./pages/movements/MovementsPage"));
const OpnamesPage = lazy(() => import("./pages/opname/OpnamesPage"));
const OpnameDetailPage = lazy(() => import("./pages/opname/OpnameDetailPage"));
const OpnameCreatePage = lazy(() => import("./pages/opname/OpnameCreatePage"));
const OpnameEditPage = lazy(() => import("./pages/opname/OpnameEditPage"));
const ReportsPage = lazy(() => import("./pages/reports/ReportsPage"));
const ReportPrintPage = lazy(() => import("./pages/reports/ReportPrintPage"));
const UsersPage = lazy(() => import("./pages/users/UsersPage"));
const SettingsPage = lazy(() => import("./pages/settings/SettingsPage"));
const ActivityLogsPage = lazy(() => import("./pages/activity/ActivityLogsPage"));

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        {/* Untuk halaman di luar AppLayout; AppLayout punya Suspense sendiri. */}
        <Suspense fallback={<FullPageLoader label="Memuat halaman..." />}>
          <Routes>
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            {/* Dibuka dari tautan email, jadi tetap bisa diakses walaupun sedang login. */}
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route element={<ProtectedRoute />}>
              {/* Halaman cetak tanpa sidebar dan bar atas. */}
              <Route element={<PermissionRoute permission="sales.record" />}>
                <Route
                  path="/sales/:saleId/print"
                  element={<SaleReceiptPage />}
                />
              </Route>

              <Route element={<PermissionRoute permission="reports.view" />}>
                <Route
                  path="/reports/:type/print"
                  element={<ReportPrintPage />}
                />
              </Route>

              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/menu" element={<MenuPage />} />
                <Route path="/profile" element={<ProfilePage />} />

                <Route
                  element={<PermissionRoute permission="categories.view" />}
                >
                  <Route path="/categories" element={<CategoriesPage />} />
                </Route>

                <Route element={<PermissionRoute permission="products.view" />}>
                  <Route path="/products" element={<ProductsPage />} />
                  <Route
                    path="/products/:productId"
                    element={<ProductDetailPage />}
                  />
                </Route>

                <Route
                  element={<PermissionRoute permission="products.manage" />}
                >
                  <Route path="/products/new" element={<ProductCreatePage />} />
                  <Route
                    path="/products/import"
                    element={<ProductImportPage />}
                  />
                  <Route
                    path="/products/:productId/edit"
                    element={<ProductEditPage />}
                  />
                </Route>

                <Route
                  element={<PermissionRoute permission="suppliers.manage" />}
                >
                  <Route path="/suppliers" element={<SuppliersPage />} />
                  <Route
                    path="/suppliers/new"
                    element={<SupplierCreatePage />}
                  />
                  <Route
                    path="/suppliers/:supplierId"
                    element={<SupplierDetailPage />}
                  />
                  <Route
                    path="/suppliers/:supplierId/edit"
                    element={<SupplierEditPage />}
                  />
                </Route>

                <Route element={<PermissionRoute permission="stock.record" />}>
                  <Route path="/stock" element={<StockPage />} />
                  <Route
                    path="/stock/in"
                    element={<StockMovementPage key="in" type="in" />}
                  />
                  <Route
                    path="/stock/out"
                    element={<StockMovementPage key="out" type="out" />}
                  />
                  <Route path="/movements" element={<MovementsPage />} />
                </Route>

                <Route element={<PermissionRoute permission="opname.manage" />}>
                  <Route path="/opname" element={<OpnamesPage />} />
                  <Route path="/opname/new" element={<OpnameCreatePage />} />
                  <Route
                    path="/opname/:opnameId"
                    element={<OpnameDetailPage />}
                  />
                  <Route
                    path="/opname/:opnameId/edit"
                    element={<OpnameEditPage />}
                  />
                </Route>

                <Route element={<PermissionRoute permission="sales.record" />}>
                  <Route path="/sales" element={<SalesPage />} />
                  <Route path="/sales/new" element={<SaleCreatePage />} />
                  <Route path="/sales/:saleId" element={<SaleDetailPage />} />
                </Route>

                <Route
                  element={<PermissionRoute permission="customers.view" />}
                >
                  <Route path="/customers" element={<CustomersPage />} />
                  <Route
                    path="/customers/:customerId"
                    element={<CustomerDetailPage />}
                  />
                </Route>

                <Route
                  element={<PermissionRoute permission="customers.manage" />}
                >
                  <Route
                    path="/customers/new"
                    element={<CustomerCreatePage />}
                  />
                  <Route
                    path="/customers/:customerId/edit"
                    element={<CustomerEditPage />}
                  />
                </Route>

                <Route
                  element={<PermissionRoute permission="purchases.manage" />}
                >
                  <Route path="/purchases" element={<PurchasesPage />} />
                  <Route
                    path="/purchases/new"
                    element={<PurchaseCreatePage />}
                  />
                  <Route
                    path="/purchases/:purchaseId"
                    element={<PurchaseDetailPage />}
                  />
                  <Route
                    path="/purchases/:purchaseId/edit"
                    element={<PurchaseEditPage />}
                  />
                </Route>

                {/* Laporan pembelian juga memerlukan reports.purchases (dicek di ReportsPage). */}
                <Route element={<PermissionRoute permission="reports.view" />}>
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/reports/:type" element={<ReportsPage />} />
                </Route>

                <Route element={<PermissionRoute permission="users.manage" />}>
                  <Route path="/users" element={<UsersPage />} />
                </Route>

                <Route
                  element={<PermissionRoute permission="business.manage" />}
                >
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>

                <Route
                  element={<PermissionRoute permission="activity_logs.view" />}
                >
                  <Route path="/activity" element={<ActivityLogsPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
