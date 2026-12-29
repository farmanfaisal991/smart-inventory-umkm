import { BrowserRouter, Route, Routes } from "react-router";
import AuthProvider from "./context/AuthProvider";
import AppLayout from "./layouts/AppLayout";
import DashboardPage from "./pages/dashboard/DashboardPage";
import NotFoundPage from "./pages/NotFoundPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import GuestRoute from "./routes/GuestRoute";
import PermissionRoute from "./routes/PermissionRoute";
import ProtectedRoute from "./routes/ProtectedRoute";
import MenuPage from "./pages/MenuPage";
import ProfilePage from "./pages/profile/ProfilePage";
import CategoriesPage from "./pages/categories/CategoriesPage";
import ProductsPage from "./pages/products/ProductsPage";
import ProductDetailPage from "./pages/products/ProductDetailPage";
import ProductCreatePage from "./pages/products/ProductCreatePage";
import ProductEditPage from "./pages/products/ProductEditPage";
import SuppliersPage from "./pages/suppliers/SuppliersPage";
import SupplierDetailPage from "./pages/suppliers/SupplierDetailPage";
import SupplierCreatePage from "./pages/suppliers/SupplierCreatePage";
import SupplierEditPage from "./pages/suppliers/SupplierEditPage";
import StockPage from "./pages/stock/StockPage";
import StockMovementPage from "./pages/stock/StockMovementPage";
import PurchasesPage from "./pages/purchases/PurchasesPage";
import PurchaseDetailPage from "./pages/purchases/PurchaseDetailPage";
import PurchaseCreatePage from "./pages/purchases/PurchaseCreatePage";
import PurchaseEditPage from "./pages/purchases/PurchaseEditPage";
import SalesPage from "./pages/sales/SalesPage";
import SaleDetailPage from "./pages/sales/SaleDetailPage";
import SaleCreatePage from "./pages/sales/SaleCreatePage";
import MovementsPage from "./pages/movements/MovementsPage";
import OpnamesPage from "./pages/opname/OpnamesPage";
import OpnameDetailPage from "./pages/opname/OpnameDetailPage";
import OpnameCreatePage from "./pages/opname/OpnameCreatePage";
import OpnameEditPage from "./pages/opname/OpnameEditPage";
import ReportsPage from "./pages/reports/ReportsPage";
import UsersPage from "./pages/users/UsersPage";
import SettingsPage from "./pages/settings/SettingsPage";
import ActivityLogsPage from "./pages/activity/ActivityLogsPage";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/menu" element={<MenuPage />} />
              <Route path="/profile" element={<ProfilePage />} />

              <Route element={<PermissionRoute permission="categories.view" />}>
                <Route path="/categories" element={<CategoriesPage />} />
              </Route>

              <Route element={<PermissionRoute permission="products.view" />}>
                <Route path="/products" element={<ProductsPage />} />
                <Route
                  path="/products/:productId"
                  element={<ProductDetailPage />}
                />
              </Route>

              <Route element={<PermissionRoute permission="products.manage" />}>
                <Route path="/products/new" element={<ProductCreatePage />} />
                <Route
                  path="/products/:productId/edit"
                  element={<ProductEditPage />}
                />
              </Route>

              <Route
                element={<PermissionRoute permission="suppliers.manage" />}
              >
                <Route path="/suppliers" element={<SuppliersPage />} />
                <Route path="/suppliers/new" element={<SupplierCreatePage />} />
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
                element={<PermissionRoute permission="purchases.manage" />}
              >
                <Route path="/purchases" element={<PurchasesPage />} />
                <Route path="/purchases/new" element={<PurchaseCreatePage />} />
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

              <Route element={<PermissionRoute permission="business.manage" />}>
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
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
